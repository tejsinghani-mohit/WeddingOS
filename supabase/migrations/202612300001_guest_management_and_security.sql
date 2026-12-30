-- WeddingOS Phase 1: security hardening and guest roster foundation.
-- Existing guest_users remains the authenticated portal identity table.
-- wedding_guests is the organiser-managed roster and does not require a guest login.

-- Limit public discovery to signed-in users. The function returns only workspace
-- metadata and is used by the authenticated access-request screen.
revoke execute on function public.get_wedding_registration_info() from anon;
grant execute on function public.get_wedding_registration_info() to authenticated;

-- Avoid per-row auth function evaluation in existing read policies.
drop policy if exists users_read_self_or_wedding_admins on public.users;
create policy users_read_self_or_wedding_admins on public.users
  for select to authenticated
  using (
    id = (select auth.uid())
    or (wedding_id is not null and public.is_wedding_member(wedding_id))
  );

drop policy if exists admin_access_requests_read on public.admin_access_requests;
create policy admin_access_requests_read on public.admin_access_requests
  for select to authenticated
  using (
    auth_user_id = (select auth.uid())
    or exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = admin_access_requests.wedding_id
        and u.is_active = true and u.role = 'super_admin'
    )
  );

drop policy if exists guest_access_requests_read on public.guest_access_requests;
create policy guest_access_requests_read on public.guest_access_requests
  for select to authenticated
  using (
    auth_user_id = (select auth.uid())
    or exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = guest_access_requests.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and guest_access_requests.requested_side = 'bride')
          or (u.role = 'groom_admin' and guest_access_requests.requested_side = 'groom')
        )
    )
  );

drop policy if exists guest_side_memberships_read on public.guest_side_memberships;
create policy guest_side_memberships_read on public.guest_side_memberships
  for select to authenticated
  using (
    guest_user_id = (select auth.uid())
    or exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = guest_side_memberships.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and guest_side_memberships.side = 'bride')
          or (u.role = 'groom_admin' and guest_side_memberships.side = 'groom')
        )
    )
  );

drop policy if exists guest_users_read_self_or_wedding_admins on public.guest_users;
create policy guest_users_read_self_or_wedding_admins on public.guest_users
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = guest_users.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and guest_users.side in ('bride', 'both'))
          or (u.role = 'groom_admin' and guest_users.side in ('groom', 'both'))
        )
    )
  );

drop policy if exists audit_logs_read_admins on public.audit_logs;
create policy audit_logs_read_admins on public.audit_logs
  for select to authenticated
  using (
    actor_user_id = (select auth.uid())
    or exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = audit_logs.wedding_id
        and u.is_active = true and u.role = 'super_admin'
    )
  );

-- Cover foreign keys used for joins, deletes and referential checks.
create index if not exists admin_access_requests_auth_user_id_idx on public.admin_access_requests(auth_user_id);
create index if not exists admin_access_requests_reviewed_by_idx on public.admin_access_requests(reviewed_by);
create index if not exists audit_logs_actor_user_id_idx on public.audit_logs(actor_user_id);
create index if not exists guest_access_requests_auth_user_id_idx on public.guest_access_requests(auth_user_id);
create index if not exists guest_access_requests_reviewed_by_idx on public.guest_access_requests(reviewed_by);
create index if not exists guest_side_memberships_guest_user_id_idx on public.guest_side_memberships(guest_user_id);
create index if not exists guest_side_memberships_approved_by_idx on public.guest_side_memberships(approved_by);

-- Organiser-managed guest roster. A roster entry can exist before the guest
-- creates an account; linked_guest_user_id is optional.
create table if not exists public.wedding_guests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  linked_guest_user_id uuid references public.guest_users(id) on delete set null,
  full_name text not null,
  family_name text,
  email text,
  phone text,
  side text not null check (side in ('bride', 'groom', 'both')),
  relationship text,
  invitation_status text not null default 'not_sent'
    check (invitation_status in ('not_sent', 'sent', 'delivered', 'failed')),
  rsvp_status text not null default 'pending'
    check (rsvp_status in ('pending', 'accepted', 'declined')),
  plus_one_allowed boolean not null default false,
  plus_one_count integer not null default 0 check (plus_one_count >= 0),
  dietary_requirements text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wedding_guests_name_nonempty check (length(trim(full_name)) > 0),
  constraint wedding_guests_email_format check (email is null or position('@' in email) > 1),
  constraint wedding_guests_plus_one_check check (plus_one_allowed or plus_one_count = 0)
);

create index if not exists wedding_guests_wedding_side_idx on public.wedding_guests(wedding_id, side);
create index if not exists wedding_guests_wedding_family_idx on public.wedding_guests(wedding_id, family_name);
create index if not exists wedding_guests_wedding_rsvp_idx on public.wedding_guests(wedding_id, rsvp_status);
create index if not exists wedding_guests_linked_guest_user_idx on public.wedding_guests(linked_guest_user_id);
create index if not exists wedding_guests_created_by_idx on public.wedding_guests(created_by);
create unique index if not exists wedding_guests_wedding_email_unique
  on public.wedding_guests(wedding_id, lower(email))
  where email is not null;

alter table public.wedding_guests enable row level security;

create policy wedding_guests_read_admin_scope on public.wedding_guests
  for select to authenticated
  using (
    exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = wedding_guests.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and wedding_guests.side in ('bride', 'both'))
          or (u.role = 'groom_admin' and wedding_guests.side in ('groom', 'both'))
        )
    )
  );

create policy wedding_guests_insert_admin_scope on public.wedding_guests
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = wedding_guests.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and wedding_guests.side = 'bride')
          or (u.role = 'groom_admin' and wedding_guests.side = 'groom')
        )
    )
  );

create policy wedding_guests_update_admin_scope on public.wedding_guests
  for update to authenticated
  using (
    exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = wedding_guests.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and wedding_guests.side = 'bride')
          or (u.role = 'groom_admin' and wedding_guests.side = 'groom')
        )
    )
  )
  with check (
    exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = wedding_guests.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and wedding_guests.side = 'bride')
          or (u.role = 'groom_admin' and wedding_guests.side = 'groom')
        )
    )
  );

create policy wedding_guests_delete_admin_scope on public.wedding_guests
  for delete to authenticated
  using (
    exists (
      select 1 from public.users u
      where u.id = (select auth.uid())
        and u.wedding_id = wedding_guests.wedding_id
        and u.is_active = true
        and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and wedding_guests.side = 'bride')
          or (u.role = 'groom_admin' and wedding_guests.side = 'groom')
        )
    )
  );

grant select, insert, update, delete on public.wedding_guests to authenticated;

create or replace function public.set_wedding_guests_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists wedding_guests_updated_at on public.wedding_guests;
create trigger wedding_guests_updated_at
  before update on public.wedding_guests
  for each row execute function public.set_wedding_guests_updated_at();
