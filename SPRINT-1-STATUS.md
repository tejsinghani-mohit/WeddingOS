# Sprint 1 status — Supabase-only foundation

## Implemented in this architecture conversion

- [x] Removed the FastAPI application and Alembic backend.
- [x] Removed Docker Compose and the frontend Docker image workflow.
- [x] Configured Next.js static export for GitHub Pages at `/WeddingOS`.
- [x] Removed the dashboard's FastAPI profile request.
- [x] Load administrator profile and wedding workspace directly through Supabase.
- [x] Added an initial Supabase SQL migration for weddings, users and read-only RLS policies.
- [x] Added GitHub Actions static build CI and Pages deployment workflow.
- [x] Reduced frontend configuration to browser-safe Supabase URL and publishable key.

## Setup still required

- [ ] Create the Supabase project and apply the SQL migration.
- [ ] Invite the first administrator and provision the wedding/user records.
- [ ] Add the two Supabase values as GitHub Actions repository variables.
- [ ] Enable GitHub Pages with GitHub Actions as the source.
- [ ] Configure Supabase Auth Site URL and allowed redirect URLs.
- [ ] Run the first GitHub Pages deployment and verify sign-in against the live Supabase project.

## Remaining product work

- [ ] Guest/family management and CSV import.
- [ ] Guest portal identities and guest-scoped RLS.
- [ ] Invitations and per-member RSVP.
- [ ] Events, schedules, venues and maps.
- [ ] Accommodation, room allocations and transport.
- [ ] Announcements, WhatsApp notifications and admin-to-guest support chat.
- [ ] Vendors, bookings, budget and expenses.
- [ ] Check-in, audit logs, reporting and backup/restore drills.
- [ ] End-to-end authorization and security tests.

## Security boundary

RLS is enabled on the foundation tables. Browser access is read-only; no direct browser-side write grants are provided. Any future privileged write must be enforced with explicit RLS policies or a narrowly scoped Supabase Edge Function. Never place a Supabase secret/service-role key or database password in frontend variables.
