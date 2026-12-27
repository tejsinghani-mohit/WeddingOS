-- Admin accounts are provisioned manually by the super-admin, never self-requested.
revoke all on function public.request_admin_access(uuid, text, text) from public;
revoke all on function public.request_admin_access(uuid, text, text) from anon;
revoke all on function public.request_admin_access(uuid, text, text) from authenticated;

-- Guest registration is limited to one family side per request.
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
  if requested_side not in ('bride', 'groom') then
    raise exception 'Choose either bride-side or groom-side guest access';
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

revoke all on function public.request_guest_access(uuid, text, text) from public;
grant execute on function public.request_guest_access(uuid, text, text) to authenticated;
