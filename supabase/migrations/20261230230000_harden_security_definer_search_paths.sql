-- Pin every application-owned SECURITY DEFINER function to an empty search_path.
-- All application tables and auth helpers referenced by these functions are schema-qualified.
ALTER FUNCTION public.current_wedding_admin(uuid) SET search_path = '';
ALTER FUNCTION public.get_wedding_registration_info() SET search_path = '';
ALTER FUNCTION public.is_wedding_member(uuid) SET search_path = '';
ALTER FUNCTION public.request_admin_access(uuid, text, text) SET search_path = '';
ALTER FUNCTION public.request_guest_access(uuid, text, text) SET search_path = '';
ALTER FUNCTION public.review_admin_access_request(uuid, text, text) SET search_path = '';
ALTER FUNCTION public.review_guest_access_request(uuid, text, text) SET search_path = '';