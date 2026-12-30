-- Remove elevated table privileges from API roles on existing public tables.
REVOKE MAINTAIN ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Prevent future public tables from receiving MAINTAIN by default.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE MAINTAIN ON TABLES FROM anon, authenticated;

-- PostgreSQL grants EXECUTE on new functions to PUBLIC globally by default.
-- Remove that global default, then remove direct default grants for API roles in public.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;