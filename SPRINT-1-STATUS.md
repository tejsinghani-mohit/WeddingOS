# Sprint 1 status — Supabase edition

## Foundation implemented
- [x] Next.js admin shell retained.
- [x] Supabase Auth email/password sign-in and sign-out in frontend.
- [x] Browser sends Supabase access token to FastAPI as a Bearer token.
- [x] FastAPI verifies JWT signatures through Supabase JWKS and checks issuer, audience and required claims.
- [x] Local password storage and custom JWT session removed.
- [x] PostgreSQL configuration switched to Supabase connection string.
- [x] `users.id` represents the corresponding Supabase Auth user UUID.
- [x] Added `wedding_id` to user profile and initial own-profile RLS policy for Supabase Data API reads.
- [x] Local PostgreSQL and MinIO containers removed from Docker Compose.
- [x] Supabase setup and admin-provisioning instructions added.

## Required before production
- [ ] Create Supabase project and configure deployment environment.
- [ ] Apply Alembic migration against the actual Supabase project.
- [ ] Invite super-admin and provision profile; then provision bride/groom admins.
- [ ] Implement and test wedding-scoped and side-scoped authorization for every business-data API endpoint.
- [ ] Add invite-only admin provisioning API.
- [ ] Add CSRF/rate limiting, audit logging and security review.
- [ ] Configure production HTTPS, Auth redirect URLs and encrypted backups.
- [ ] Run Docker build and end-to-end smoke tests in target hosting environment.

## Known limitations
- Dashboard metrics remain placeholders.
- FastAPI's privileged database connection bypasses RLS; authorization must be enforced in backend code until scoped database-role/claim propagation is added.
- Supabase Storage buckets/policies and Realtime are not wired yet.
- Guest/family/event CRUD, invitations, RSVP and accommodation workflows are not implemented yet.
