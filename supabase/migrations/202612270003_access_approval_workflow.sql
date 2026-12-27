-- WeddingOS access-request and approval workflow.
-- All role assignment and approval writes happen through SECURITY DEFINER RPCs.
-- Browser clients never receive direct INSERT/UPDATE/DELETE privileges on these tables.

create table if not exists public.admin_access_requests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  requested_role text not null check (requested_role in ('bride_admin', 'groom_admin')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  requested_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  constraint admin_access_requests_review_state check (
    (status = 'pending' and reviewed_at is null)
    or (status <> 'pending' and reviewed_at is not null)
  )
);

create unique index if not exists admin_access_requests_one_pending_per_role
  on public.admin_access_requests (wedding_id, auth_user_id, requested_role)
  where status = 'pending';
create index if not exists admin_access_requests_queue_idx
  on public.admin_access_requests (wedding_id, status, requested_at desc);

create table if not exists public.guest_access_requests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  requested_side text not null check (requested_side in ('bride', 'groom', 'both')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  requested_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  constraint guest_access_requests_review_state check (
    (status = 'pending' and reviewed_at is null)
    or (status <> 'pending' and reviewed_at is not null)
  )
);

create unique index if not exists guest_access_requests_one_pending
  on public.guest_access_requests (wedding_id, auth_user_id)
  where status = 'pending';
create index if not exists guest_access_requests_queue_idx
  on public.guest_access_requests (wedding_id, status, requested_at desc);

-- A guest can be independently approved for one or both family sides.
create table if not exists public.guest_side_memberships (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  guest_user_id uuid not null references public.guest_users(id) on delete cascade,
  side text not null check (side in ('bride', 'groom')),
  is_active boolean not null default true,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz not null default now(),
  unique (wedding_id, guest_user_id, side)
);

create index if not exists guest_side_memberships_wedding_side_idx
  on public.guest_side_memberships (wedding_id, side, is_active);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_wedding_created_idx
  on public.audit_logs (wedding_id, created_at desc);

alter table public.admin_access_requests enable row level security;
alter table public.guest_access_requests enable row level security;
alter table public.guest_side_memberships enable row level security;
alter table public.audit_logs enable row level security;

-- Requesters can read their own requests. Administrators can read requests in their wedding.
drop policy if exists admin_access_requests_read on public.admin_access_requests;
create policy admin_access_requests_read on public.admin_access_requests
  for select to authenticated
  using (auth_user_id = auth.uid() or public.is_wedding_member(wedding_id));

drop policy if exists guest_access_requests_read on public.guest_access_requests;
create policy guest_access_requests_read on public.guest_access_requests
  for select to authenticated
  using (auth_user_id = auth.uid() or public.is_wedding_member(wedding_id));

drop policy if exists guest_side_memberships_read on public.guest_side_memberships;
create policy guest_side_memberships_read on public.guest_side_memberships
  for select to authenticated
  using (
    guest_user_id = auth.uid()
    or public.is_wedding_member(wedding_id)
  );

drop policy if exists audit_logs_read_admins on public.audit_logs;
create policy audit_logs_read_admins on public.audit_logs
  for select to authenticated
  using (public.is_wedding_member(wedding_id));

grant select on public.admin_access_requests, public.guest_access_requests,
  public.guest_side_memberships, public.audit_logs to authenticated;

-- Return the caller's active administrator role and wedding context.
create or replace function public.current_wedding_admin(target_wedding_id uuid)
returns table (role text, side text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.role::text, u.side::text
  from public.users u
  where u.id = auth.uid()
    and u.wedding_id = target_wedding_id
    and u.is_active = true
  limit 1;
$$;

revoke all on function public.current_wedding_admin(uuid) from public;
grant execute on function public.current_wedding_admin(uuid) to authenticated;

-- A signed-in person requests an administrator role. Their email is read from Auth,
-- not trusted from a browser-supplied value.
create or replace function public.request_admin_access(
  target_wedding_id uuid,
  requested_role text,
  applicant_name text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_name text;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if requested_role not in ('bride_admin', 'groom_admin') then
    raise exception 'Invalid administrator role';
  end if;
  if exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.wedding_id = target_wedding_id and u.is_active
  ) then
    raise exception 'You already have active administrator access';
  end if;

  select lower(au.email), coalesce(nullif(trim(applicant_name), ''), au.raw_user_meta_data->>'full_name', au.email)
    into v_email, v_name
  from auth.users au where au.id = auth.uid();
  if v_email is null then raise exception 'A verified account email is required'; end if;

  insert into public.admin_access_requests
    (wedding_id, auth_user_id, email, full_name, requested_role)
  values (target_wedding_id, auth.uid(), v_email, coalesce(v_name, v_email), requested_role)
  returning id into v_id;

  return v_id;
end;
$$;

-- A signed-in person requests guest access for one or both family sides.
create or replace function public.request_guest_access(
  target_wedding_id uuid,
  requested_side text,
  applicant_name text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_name text;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if requested_side not in ('bride', 'groom', 'both') then
    raise exception 'Invalid guest side';
  end if;
  if exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.wedding_id = target_wedding_id and u.is_active
  ) then
    raise exception 'Administrator accounts cannot request guest access';
  end if;

  select lower(au.email), coalesce(nullif(trim(applicant_name), ''), au.raw_user_meta_data->>'full_name', au.email)
    into v_email, v_name
  from auth.users au where au.id = auth.uid();
  if v_email is null then raise exception 'A verified account email is required'; end if;

  insert into public.guest_access_requests
    (wedding_id, auth_user_id, email, full_name, requested_side)
  values (target_wedding_id, auth.uid(), v_email, coalesce(v_name, v_email), requested_side)
  returning id into v_id;

  return v_id;
end;
$$;

-- Only a super-admin for this wedding may approve or reject administrator requests.
create or replace function public.review_admin_access_request(
  request_id uuid,
  decision text,
  reviewer_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.admin_access_requests%rowtype;
  v_admin_role text;
  v_side text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if decision not in ('approved', 'rejected') then raise exception 'Invalid decision'; end if;

  select * into v_request
  from public.admin_access_requests
  where id = request_id and status = 'pending'
  for update;
  if not found then raise exception 'Pending administrator request not found'; end if;
  if v_request.auth_user_id = auth.uid() then raise exception 'You cannot approve your own request'; end if;

  select a.role, a.side into v_admin_role, v_side
  from public.current_wedding_admin(v_request.wedding_id) a;
  if v_admin_role is distinct from 'super_admin' then
    raise exception 'Only the super-admin can review administrator requests';
  end if;

  update public.admin_access_requests
  set status = decision, reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = reviewer_note
  where id = request_id;

  if decision = 'approved' then
    insert into public.users (id, email, full_name, wedding_id, role, side, is_active)
    values (
      v_request.auth_user_id, v_request.email, v_request.full_name,
      v_request.wedding_id, v_request.requested_role,
      case when v_request.requested_role = 'bride_admin' then 'bride' else 'groom' end,
      true
    )
    on conflict (id) do update
      set email = excluded.email, full_name = excluded.full_name,
          wedding_id = excluded.wedding_id, role = excluded.role,
          side = excluded.side, is_active = true;
  end if;

  insert into public.audit_logs
    (wedding_id, actor_user_id, action, entity_type, entity_id, details)
  values (
    v_request.wedding_id, auth.uid(), 'admin_access_' || decision,
    'admin_access_request', request_id,
    jsonb_build_object('applicant_id', v_request.auth_user_id, 'role', v_request.requested_role, 'note', reviewer_note)
  );
end;
$$;

-- Bride admins review bride requests; groom admins review groom requests;
-- super-admins may review either side. "both" requests require super-admin approval.
create or replace function public.review_guest_access_request(
  request_id uuid,
  decision text,
  reviewer_note text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.guest_access_requests%rowtype;
  v_admin_role text;
  v_admin_side text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if decision not in ('approved', 'rejected') then raise exception 'Invalid decision'; end if;

  select * into v_request
  from public.guest_access_requests
  where id = request_id and status = 'pending'
  for update;
  if not found then raise exception 'Pending guest request not found'; end if;
  if v_request.auth_user_id = auth.uid() then raise exception 'You cannot approve your own request'; end if;

  select a.role, a.side into v_admin_role, v_admin_side
  from public.current_wedding_admin(v_request.wedding_id) a;

  if v_admin_role is null then raise exception 'Administrator access required'; end if;
  if v_admin_role <> 'super_admin' then
    if v_request.requested_side = 'both'
      or v_admin_side is distinct from v_request.requested_side then
      raise exception 'You are not authorized to review this guest request';
    end if;
  end if;

  update public.guest_access_requests
  set status = decision, reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = reviewer_note
  where id = request_id;

  if decision = 'approved' then
    insert into public.guest_users (id, wedding_id, email, full_name, side, is_active)
    values (
      v_request.auth_user_id, v_request.wedding_id, v_request.email,
      v_request.full_name, v_request.requested_side, true
    )
    on conflict (id) do update
      set email = excluded.email, full_name = excluded.full_name,
          side = case
            when public.guest_users.side = excluded.side then excluded.side
            else 'both'
          end,
          is_active = true;

    if v_request.requested_side in ('bride', 'both') then
      insert into public.guest_side_memberships
        (wedding_id, guest_user_id, side, approved_by)
      values (v_request.wedding_id, v_request.auth_user_id, 'bride', auth.uid())
      on conflict (wedding_id, guest_user_id, side) do update
        set is_active = true, approved_by = auth.uid(), approved_at = now();
    end if;
    if v_request.requested_side in ('groom', 'both') then
      insert into public.guest_side_memberships
        (wedding_id, guest_user_id, side, approved_by)
      values (v_request.wedding_id, v_request.auth_user_id, 'groom', auth.uid())
      on conflict (wedding_id, guest_user_id, side) do update
        set is_active = true, approved_by = auth.uid(), approved_at = now();
    end if;
  end if;

  insert into public.audit_logs
    (wedding_id, actor_user_id, action, entity_type, entity_id, details)
  values (
    v_request.wedding_id, auth.uid(), 'guest_access_' || decision,
    'guest_access_request', request_id,
    jsonb_build_object('applicant_id', v_request.auth_user_id, 'requested_side', v_request.requested_side, 'note', reviewer_note)
  );
end;
$$;

revoke all on function public.request_admin_access(uuid, text, text) from public;
revoke all on function public.request_guest_access(uuid, text, text) from public;
revoke all on function public.review_admin_access_request(uuid, text, text) from public;
revoke all on function public.review_guest_access_request(uuid, text, text) from public;

grant execute on function public.request_admin_access(uuid, text, text) to authenticated;
grant execute on function public.request_guest_access(uuid, text, text) to authenticated;
grant execute on function public.review_admin_access_request(uuid, text, text) to authenticated;
grant execute on function public.review_guest_access_request(uuid, text, text) to authenticated;
