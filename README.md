# WeddingOS — Sprint 1 Foundation (Supabase edition)

WeddingOS is the wedding-management workspace for the 23–24 May 2027 wedding in Coimbatore, Tamil Nadu. Next.js and FastAPI run in your Docker environment; Supabase provides managed PostgreSQL and Auth.

## Architecture
- Frontend: Next.js 15 + TypeScript.
- API: FastAPI, SQLAlchemy 2 and Alembic.
- Database: Supabase-managed PostgreSQL.
- Authentication: Supabase Auth; FastAPI validates access JWTs using the project's JWKS endpoint.
- Deployment: Docker Compose for frontend and API. Redis and MinIO are omitted; Supabase Storage can be introduced with document/photo workflows.

## Setup
1. Create a Supabase project and follow [supabase/SETUP.md](supabase/SETUP.md).
2. Copy `.env.example` to `.env`; configure the project URL, publishable key and PostgreSQL connection string. Keep `.env` private.
3. Apply the migration:
   ```bash
   docker compose build
   docker compose run --rm api alembic upgrade head
   ```
4. Invite the initial admin in Supabase Auth and create the matching `public.users` profile using the SQL in [supabase/SETUP.md](supabase/SETUP.md).
5. Start the application:
   ```bash
   docker compose up --build -d
   ```

Open http://localhost:3000 for the admin portal and http://localhost:8000/docs for API docs.

## Included in Sprint 1
- Next.js admin dashboard shell and Supabase email/password sign-in.
- FastAPI health endpoints and authenticated current-user endpoint.
- Supabase JWKS signature, issuer, audience and expiry validation.
- PostgreSQL `weddings` and `users` foundation models and Alembic migration.
- Super-admin, bride-admin and groom-admin roles plus side-access helper.
- Initial `users` RLS policy for own-profile reads through the Supabase Data API.
- Docker Compose, environment template and GitHub Actions CI starter.

## Security boundary
FastAPI uses a server-side PostgreSQL connection. A privileged `postgres` connection bypasses PostgreSQL RLS, so API handlers must enforce wedding, role and family-side authorization on every business-data query. The current API only exposes health checks and the authenticated profile endpoint; business modules and authorization tests remain to be built. See [supabase/SETUP.md](supabase/SETUP.md).

## Not production-ready
Guest/family CRUD, event management, invitations/RSVP, guest access, room allocations, announcements, storage policies, audit logs, CSRF/rate limits, backup/restore drills and end-to-end deployment tests remain future work. Configure Supabase Auth redirect URLs and production HTTPS before inviting users to the live system.
