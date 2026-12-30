-- Ensure the wedding registration lookup returns no data without an
-- authenticated user context. Anonymous execution remains revoked.
CREATE OR REPLACE FUNCTION public.get_wedding_registration_info()
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT w.id, w.name
  FROM public.weddings AS w
  WHERE (SELECT auth.uid()) IS NOT NULL
  ORDER BY w.created_at ASC
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_wedding_registration_info() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_wedding_registration_info() TO authenticated;
