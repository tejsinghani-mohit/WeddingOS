# Supabase project setup

WeddingOS uses a managed Supabase project for PostgreSQL and Auth. Next.js and FastAPI remain self-hosted. Do not put a database password, secret API key or service-role key in frontend variables or commit them.

## 1. Create the project
1. Create a project at https://supabase.com/dashboard.
2. Choose a strong database password and keep it in your password manager.
3. In **Project Settings → API**, copy the Project URL and publishable key.
4. In **Connect**, choose a pooler/connection option suitable for your host. Use the connection string displayed by Supabase and URL-encode special characters in the database password.
5. In **Authentication → Providers**, enable Email. Use invitation-only access for administrator accounts; disable public sign-ups after initial provisioning.

## 2. Configure the application
Copy `.env.example` to `.env` and fill in:
- `DATABASE_URL`: Supabase PostgreSQL connection string.
- `SUPABASE_URL`: Project URL.
- `SUPABASE_JWKS_URL` and `SUPABASE_ISSUER`: project Auth JWKS endpoint and issuer.
- `NEXT_PUBLIC_SUPABASE_URL`: Project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: publishable key only.

The publishable key is intended for browser use. Never expose the database password, Supabase secret key or service-role key to the browser. Do not send secrets in chat or commit `.env`.

## 3. Apply the migration
Run the migration using the configured Supabase database connection:
```bash
docker compose build
docker compose run --rm api alembic upgrade head
```
The migration creates `weddings` and `users`. `users.id` is the UUID of the matching `auth.users.id`; Supabase Auth manages passwords and sessions.

## 4. Create the wedding and provision administrators
Invite the initial admin through **Authentication → Users → Add user**. Then open **SQL Editor** and run the following, replacing the Auth UUID, email and name with the invited user's actual values.

```sql
insert into public.weddings (id, name, location, start_date, end_date, timezone)
values (
  'b7c24a6e-3c54-4a1d-91b7-8f6d5a4c3b21',
  'Family Wedding',
  'Coimbatore, Tamil Nadu, India',
  '2027-05-23T00:00:00+05:30',
  '2027-05-24T23:59:59+05:30',
  'Asia/Kolkata'
)
on conflict (id) do nothing;

insert into public.users (id, email, full_name, wedding_id, role, family_side, is_active)
values (
  '<AUTH_USER_UUID>',
  '<ADMIN_EMAIL>',
  '<ADMIN_FULL_NAME>',
  'b7c24a6e-3c54-4a1d-91b7-8f6d5a4c3b21',
  'super_admin',
  'both',
  true
)
on conflict (id) do nothing;
```

Create bride/groom admin profiles in the same way, assigning the appropriate role and family side. Only trusted super-admins should provision administrator accounts.

## 5. Security notes
- The `users` RLS policy is a limited starter policy for Supabase Data API access; it is not a substitute for API authorization.
- FastAPI connects to PostgreSQL from the server. A privileged database role can bypass RLS, so every API handler must enforce wedding membership, role and family-side rules.
- Never accept a client-provided `wedding_id`, `role` or `family_side` as authorization proof; derive identity from a verified JWT and trusted database profile.
- Before production, add integration tests for cross-wedding and cross-side access, rate limiting, audit events, secure cookie/session strategy and backup/restore drills.
