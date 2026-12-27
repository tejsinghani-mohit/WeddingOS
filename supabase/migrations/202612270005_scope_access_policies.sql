-- Tighten request visibility to the caller's actual administrative scope.
-- Super-admins see all requests; side admins see only their own side's guest queue.
drop policy if exists admin_access_requests_read on public.admin_access_requests;
create policy admin_access_requests_read on public.admin_access_requests
  for select to authenticated
  using (
    auth_user_id = auth.uid()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.wedding_id = admin_access_requests.wedding_id
        and u.is_active = true and u.role = 'super_admin'
    )
  );

drop policy if exists guest_access_requests_read on public.guest_access_requests;
create policy guest_access_requests_read on public.guest_access_requests
  for select to authenticated
  using (
    auth_user_id = auth.uid()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.wedding_id = guest_access_requests.wedding_id
        and u.is_active = true and (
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
    guest_user_id = auth.uid()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.wedding_id = guest_side_memberships.wedding_id
        and u.is_active = true and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and guest_side_memberships.side = 'bride')
          or (u.role = 'groom_admin' and guest_side_memberships.side = 'groom')
        )
    )
  );

drop policy if exists audit_logs_read_admins on public.audit_logs;
create policy audit_logs_read_admins on public.audit_logs
  for select to authenticated
  using (
    actor_user_id = auth.uid()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.wedding_id = audit_logs.wedding_id
        and u.is_active = true and u.role = 'super_admin'
    )
  );

drop policy if exists guest_users_read_self_or_wedding_admins on public.guest_users;
create policy guest_users_read_self_or_wedding_admins on public.guest_users
  for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.wedding_id = guest_users.wedding_id
        and u.is_active = true and (
          u.role = 'super_admin'
          or (u.role = 'bride_admin' and guest_users.side in ('bride', 'both'))
          or (u.role = 'groom_admin' and guest_users.side in ('groom', 'both'))
        )
    )
  );
