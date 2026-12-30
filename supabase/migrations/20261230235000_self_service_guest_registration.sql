alter table public.guest_access_requests
  add column if not exists family_name text,
  add column if not exists phone text,
  add column if not exists relationship text,
  add column if not exists origin_country text,
  add column if not exists origin_location text,
  add column if not exists dietary_requirements text,
  add column if not exists notes text;

create or replace function public.request_guest_access(
  target_wedding_id uuid,
  requested_side text,
  applicant_name text,
  applicant_family_name text,
  applicant_phone text,
  applicant_relationship text,
  applicant_country text,
  applicant_city text,
  applicant_dietary text,
  applicant_notes text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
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
  ) then raise exception 'Administrator accounts cannot request guest access'; end if;

  select lower(au.email), coalesce(nullif(trim(applicant_name), ''), au.raw_user_meta_data->>'full_name', au.email)
    into v_email, v_name
  from auth.users au where au.id = auth.uid();
  if v_email is null then raise exception 'A verified account email is required'; end if;
  if nullif(trim(applicant_family_name), '') is null then raise exception 'Last name is required'; end if;
  if nullif(trim(applicant_country), '') is null then raise exception 'Country is required'; end if;
  if nullif(trim(applicant_city), '') is null then raise exception 'City or town is required'; end if;
  if exists (select 1 from public.guest_access_requests r where r.wedding_id = target_wedding_id and r.auth_user_id = auth.uid() and r.status = 'pending') then
    raise exception 'You already have a pending guest access request';
  end if;

  insert into public.guest_access_requests
    (wedding_id, auth_user_id, email, full_name, requested_side, family_name, phone, relationship, origin_country, origin_location, dietary_requirements, notes)
  values
    (target_wedding_id, auth.uid(), v_email, coalesce(v_name, v_email), requested_side,
     nullif(trim(applicant_family_name), ''), nullif(trim(applicant_phone), ''),
     nullif(trim(applicant_relationship), ''), nullif(trim(applicant_country), ''),
     nullif(trim(applicant_city), ''), nullif(trim(applicant_dietary), ''),
     nullif(trim(applicant_notes), ''))
  returning id into v_id;
  return v_id;
end;
$function$;

revoke all on function public.request_guest_access(uuid,text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.request_guest_access(uuid,text,text,text,text,text,text,text,text,text) to authenticated;

create or replace function public.review_guest_access_request(request_id uuid, decision text, reviewer_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_request public.guest_access_requests%rowtype;
  v_admin_role text;
  v_admin_side text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if decision not in ('approved', 'rejected') then raise exception 'Invalid decision'; end if;

  select * into v_request from public.guest_access_requests
  where id = request_id and status = 'pending' for update;
  if not found then raise exception 'Pending guest request not found'; end if;
  if v_request.auth_user_id = auth.uid() then raise exception 'You cannot approve your own request'; end if;

  select a.role, a.side into v_admin_role, v_admin_side
  from public.current_wedding_admin(v_request.wedding_id) a;
  if v_admin_role is null then raise exception 'Administrator access required'; end if;
  if v_admin_role <> 'super_admin' and v_admin_side is distinct from v_request.requested_side then
    raise exception 'You are not authorized to review this guest request';
  end if;

  update public.guest_access_requests
  set status = decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = reviewer_note
  where id = request_id;

  if decision = 'approved' then
    insert into public.guest_users (id, wedding_id, email, full_name, side, is_active)
    values (v_request.auth_user_id, v_request.wedding_id, v_request.email, v_request.full_name, v_request.requested_side, true)
    on conflict (id) do update set email = excluded.email, full_name = excluded.full_name,
      side = case when public.guest_users.side = excluded.side then excluded.side else 'both' end,
      is_active = true;

    insert into public.wedding_guests
      (wedding_id, linked_guest_user_id, full_name, family_name, email, phone, side, relationship,
       dietary_requirements, notes, origin_country, origin_location, created_by)
    values
      (v_request.wedding_id, v_request.auth_user_id, v_request.full_name, v_request.family_name,
       v_request.email, v_request.phone, v_request.requested_side, v_request.relationship,
       v_request.dietary_requirements, v_request.notes, v_request.origin_country, v_request.origin_location, auth.uid())
    on conflict (wedding_id, (lower(email))) where email is not null
    do update set linked_guest_user_id = excluded.linked_guest_user_id,
      full_name = excluded.full_name, family_name = excluded.family_name, phone = excluded.phone,
      side = excluded.side, relationship = excluded.relationship,
      dietary_requirements = excluded.dietary_requirements, notes = excluded.notes,
      origin_country = excluded.origin_country, origin_location = excluded.origin_location;

    if v_request.requested_side = 'bride' then
      insert into public.guest_side_memberships (wedding_id, guest_user_id, side, approved_by)
      values (v_request.wedding_id, v_request.auth_user_id, 'bride', auth.uid())
      on conflict (wedding_id, guest_user_id, side) do update set is_active = true, approved_by = auth.uid(), approved_at = now();
    elsif v_request.requested_side = 'groom' then
      insert into public.guest_side_memberships (wedding_id, guest_user_id, side, approved_by)
      values (v_request.wedding_id, v_request.auth_user_id, 'groom', auth.uid())
      on conflict (wedding_id, guest_user_id, side) do update set is_active = true, approved_by = auth.uid(), approved_at = now();
    end if;
  end if;

  insert into public.audit_logs (wedding_id, actor_user_id, action, entity_type, entity_id, details)
  values (v_request.wedding_id, auth.uid(), 'guest_access_' || decision, 'guest_access_request', request_id,
    jsonb_build_object('applicant_id', v_request.auth_user_id, 'requested_side', v_request.requested_side, 'note', reviewer_note));
end;
$function$;

revoke all on function public.review_guest_access_request(uuid,text,text) from public, anon;
grant execute on function public.review_guest_access_request(uuid,text,text) to authenticated;