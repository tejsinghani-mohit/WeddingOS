-- Publicly expose only the wedding workspace identifier and display name needed
-- by the signed-in access-request form. No guest list or private wedding data is exposed.
create or replace function public.get_wedding_registration_info()
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select w.id, w.name
  from public.weddings w
  order by w.created_at asc
  limit 1;
$$;

revoke all on function public.get_wedding_registration_info() from public;
grant execute on function public.get_wedding_registration_info() to anon, authenticated;
