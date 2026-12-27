-- Guest identities are separate from administrator profiles.
-- Each guest account is linked to Supabase Auth and one wedding workspace.

create table if not exists public.guest_users (
  id uuid primary key references auth.users(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  email text not null,
  full_name text not null,
  side text not null default 'both' check (side in ('bride', 'groom', 'both')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists guest_users_email_wedding_unique
  on public.guest_users (wedding_id, lower(email));
create index if not exists guest_users_wedding_id_idx
  on public.guest_users (wedding_id);

alter table public.guest_users enable row level security;

drop policy if exists guest_users_read_self_or_wedding_admins on public.guest_users;
create policy guest_users_read_self_or_wedding_admins
  on public.guest_users for select
  to authenticated
  using (
    id = auth.uid()
    or public.is_wedding_member(wedding_id)
  );

grant select on public.guest_users to authenticated;

-- Provision guest accounts using a trusted administrator operation.
-- Do not grant browser clients permission to assign their own wedding_id.
