-- WeddingOS initial schema for the Supabase-only architecture.
-- Run with Supabase CLI (supabase db push) or paste into the Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.weddings (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null default 'Coimbatore, Tamil Nadu, India',
  start_date timestamptz not null default '2027-05-23 00:00:00+05:30',
  end_date timestamptz not null default '2027-05-24 23:59:59+05:30',
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  constraint weddings_valid_dates check (end_date >= start_date)
);

-- Keep this migration compatible with the earlier Sprint 1 Alembic schema
-- if that foundation was already applied to this Supabase project.
alter table public.weddings alter column id set default gen_random_uuid();

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  wedding_id uuid references public.weddings(id) on delete set null,
  role text not null check (role in ('super_admin', 'bride_admin', 'groom_admin')),
  side text check (side in ('bride', 'groom', 'both')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint users_role_side_check check (
    (role = 'super_admin' and side = 'both')
    or (role = 'bride_admin' and side = 'bride')
    or (role = 'groom_admin' and side = 'groom')
  )
);

alter table public.users
  alter column side type text using side::text;

do $
begin
  if not exists (select 1 from pg_constraint where conname = 'users_role_side_check') then
    alter table public.users add constraint users_role_side_check check (
      (role::text = 'super_admin' and side = 'both')
      or (role::text = 'bride_admin' and side = 'bride')
      or (role::text = 'groom_admin' and side = 'groom')
    );
  end if;
end;
$;

create unique index if not exists users_email_lower_unique on public.users (lower(email));
create index if not exists users_wedding_id_idx on public.users (wedding_id);

-- SECURITY DEFINER avoids recursive RLS evaluation when policies check membership.
create or replace function public.is_wedding_member(target_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    where u.id = auth.uid()
      and u.wedding_id = target_wedding_id
      and u.is_active = true
  );
$$;

revoke all on function public.is_wedding_member(uuid) from public;
grant execute on function public.is_wedding_member(uuid) to authenticated;

alter table public.weddings enable row level security;
alter table public.users enable row level security;

drop policy if exists weddings_read_for_members on public.weddings;
create policy weddings_read_for_members
  on public.weddings for select
  to authenticated
  using (public.is_wedding_member(id));

drop policy if exists users_read_self_or_wedding_admins on public.users;
create policy users_read_self_or_wedding_admins
  on public.users for select
  to authenticated
  using (
    id = auth.uid()
    or (wedding_id is not null and public.is_wedding_member(wedding_id))
  );

grant select on public.weddings, public.users to authenticated;

-- No browser-side INSERT/UPDATE/DELETE grants are provided. Provision admins
-- through the Supabase Dashboard SQL Editor or a future protected Edge Function.
