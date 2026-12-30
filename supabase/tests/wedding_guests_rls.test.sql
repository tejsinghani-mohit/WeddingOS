-- Transactional RLS regression checks for public.wedding_guests.
-- Run locally with: supabase test db
-- All fixtures are rolled back; this test must not be run against production.
begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

-- Deterministic isolated fixtures.
insert into public.weddings (id, name, location, start_date, end_date, timezone)
values
  ('f1000000-0000-4000-8000-000000000001', 'RLS test wedding A', 'Local test', '2027-05-23 00:00:00+05:30', '2027-05-24 23:59:59+05:30', 'Asia/Kolkata'),
  ('f1000000-0000-4000-8000-000000000002', 'RLS test wedding B', 'Local test', '2027-06-01 00:00:00+05:30', '2027-06-02 23:59:59+05:30', 'Asia/Kolkata');

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('f2000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'rls-bride@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('f2000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'rls-groom@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('f2000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'rls-super@example.test', '', now(), '{"provider":"email","providers":["email"]}', '{}');

insert into public.users (id, email, full_name, wedding_id, role, side, is_active)
values
  ('f2000000-0000-4000-8000-000000000001', 'rls-bride@example.test', 'RLS Bride', 'f1000000-0000-4000-8000-000000000001', 'bride_admin', 'bride', true),
  ('f2000000-0000-4000-8000-000000000002', 'rls-groom@example.test', 'RLS Groom', 'f1000000-0000-4000-8000-000000000001', 'groom_admin', 'groom', true),
  ('f2000000-0000-4000-8000-000000000003', 'rls-super@example.test', 'RLS Super', 'f1000000-0000-4000-8000-000000000001', 'super_admin', null, true);

insert into public.wedding_guests (id, wedding_id, full_name, side, created_by)
values
  ('f3000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'Bride guest', 'bride', 'f2000000-0000-4000-8000-000000000003'),
  ('f3000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000001', 'Groom guest', 'groom', 'f2000000-0000-4000-8000-000000000003'),
  ('f3000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000001', 'Shared guest', 'both', 'f2000000-0000-4000-8000-000000000003'),
  ('f3000000-0000-4000-8000-000000000004', 'f1000000-0000-4000-8000-000000000002', 'Other wedding guest', 'bride', 'f2000000-0000-4000-8000-000000000003');

-- Bride: sees bride + shared, can write only bride.
set local role authenticated;
select set_config('request.jwt.claim.sub', 'f2000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.wedding_guests), 2, 'Bride Admin sees bride and both guests in own wedding');
select lives_ok($$insert into public.wedding_guests (wedding_id, full_name, side, created_by) values ('f1000000-0000-4000-8000-000000000001', 'Bride created', 'bride', 'f2000000-0000-4000-8000-000000000001')$$, 'Bride Admin can create a bride guest');
select throws_ok($$insert into public.wedding_guests (wedding_id, full_name, side, created_by) values ('f1000000-0000-4000-8000-000000000001', 'Invalid groom insert', 'groom', 'f2000000-0000-4000-8000-000000000001')$$, '42501', null, 'Bride Admin cannot create a groom guest');
select is((with changed as (update public.wedding_guests set side = 'groom' where id = 'f3000000-0000-4000-8000-000000000001' returning 1) select count(*)::integer from changed), 0, 'Bride Admin cannot reassign a bride guest to groom');
select is((with removed as (delete from public.wedding_guests where id = 'f3000000-0000-4000-8000-000000000002' returning 1) select count(*)::integer from removed), 0, 'Bride Admin cannot delete a groom guest');
select is((select count(*)::integer from public.wedding_guests where wedding_id = 'f1000000-0000-4000-8000-000000000002'), 0, 'Bride Admin cannot read another wedding');

-- Groom: sees groom + shared, can write only groom.
select set_config('request.jwt.claim.sub', 'f2000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.wedding_guests), 2, 'Groom Admin sees groom and both guests in own wedding');
select lives_ok($$insert into public.wedding_guests (wedding_id, full_name, side, created_by) values ('f1000000-0000-4000-8000-000000000001', 'Groom created', 'groom', 'f2000000-0000-4000-8000-000000000002')$$, 'Groom Admin can create a groom guest');
select throws_ok($$insert into public.wedding_guests (wedding_id, full_name, side, created_by) values ('f1000000-0000-4000-8000-000000000001', 'Invalid bride insert', 'bride', 'f2000000-0000-4000-8000-000000000002')$$, '42501', null, 'Groom Admin cannot create a bride guest');
select is((with changed as (update public.wedding_guests set side = 'bride' where id = 'f3000000-0000-4000-8000-000000000002' returning 1) select count(*)::integer from changed), 0, 'Groom Admin cannot reassign a groom guest to bride');

-- Super Admin can see both sides and shared guests.
select set_config('request.jwt.claim.sub', 'f2000000-0000-4000-8000-000000000003', true);
select is((select count(*)::integer from public.wedding_guests where wedding_id = 'f1000000-0000-4000-8000-000000000001'), 5, 'Super Admin sees all guests in own wedding');
select lives_ok($$delete from public.wedding_guests where id = 'f3000000-0000-4000-8000-000000000003'$$, 'Super Admin can delete a shared guest');

select * from finish();
rollback;
