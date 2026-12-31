-- Phase 3: secure Super Admin profile management.
-- Browser clients may invoke this RPC, but all authorization and safeguards run in PostgreSQL.

create or replace function public.manage_super_admin(
  target_user_id uuid,
  new_full_name text default null,
  set_active boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor public.users%rowtype;
  v_target public.users%rowtype;
  v_active_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_actor
  from public.users
  where id = auth.uid() and role = 'super_admin' and is_active = true
  for share;

  if not found then
    raise exception 'Active Super Admin access required';
  end if;

  select * into v_target
  from public.users
  where id = target_user_id
    and role = 'super_admin'
    and wedding_id = v_actor.wedding_id
  for update;

  if not found then
    raise exception 'Super Admin account not found in this wedding';
  end if;

  if new_full_name is not null and length(trim(new_full_name)) = 0 then
    raise exception 'Name cannot be empty';
  end if;

  if set_active = false then
    if target_user_id = auth.uid() then
      raise exception 'You cannot deactivate your own Super Admin account';
    end if;

    select count(*) into v_active_count
    from public.users
    where wedding_id = v_actor.wedding_id
      and role = 'super_admin'
      and is_active = true;

    if v_active_count <= 1 then
      raise exception 'The last active Super Admin cannot be deactivated';
    end if;
  end if;

  update public.users
  set full_name = coalesce(nullif(trim(new_full_name), ''), full_name),
      is_active = coalesce(set_active, is_active)
  where id = target_user_id;
end;
$function$;

revoke all on function public.manage_super_admin(uuid,text,boolean) from public, anon;
grant execute on function public.manage_super_admin(uuid,text,boolean) to authenticated;
