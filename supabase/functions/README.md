# WeddingOS invitation function

Deploy this function separately from the GitHub Pages frontend:

```bash
supabase functions deploy invite-wedding-user
supabase secrets set INVITE_REDIRECT_URL="https://tejsinghani-mohit.github.io/WeddingOS/"
```

The Supabase Edge Functions runtime provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Do not add the service-role key to GitHub Pages, frontend environment variables, or repository files.

The redirect URL must be listed under **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**. Also ensure the site URL and Google/email auth settings point to the deployed WeddingOS root.

The function verifies the caller's bearer token and reads their active role directly from `public.users`. It does not trust the role or side submitted by the browser. Super Admins can invite Bride/Groom Admins; side admins can invite guests only to their own side. Guest side membership and an audit event are created server-side.

After deployment, test with one invite for each role and confirm the invitation email redirect returns to the GitHub Pages app.
