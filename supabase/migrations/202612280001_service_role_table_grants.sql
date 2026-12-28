-- Allow the invite-wedding-user Edge Function's service-role client
-- to perform the database operations required by the invitation workflow.
-- Keep these grants scoped to the specific tables and operations needed.

GRANT SELECT, INSERT
ON TABLE public.users
TO service_role;

GRANT SELECT, INSERT, DELETE
ON TABLE public.guest_users
TO service_role;

GRANT INSERT
ON TABLE public.guest_side_memberships
TO service_role;

GRANT INSERT
ON TABLE public.audit_logs
TO service_role;
