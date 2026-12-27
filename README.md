# WeddingOS

WeddingOS is a wedding-management workspace for the 23–24 May 2027 wedding in Coimbatore, Tamil Nadu.

## Architecture

- **Frontend:** Next.js 15, TypeScript, Tailwind CSS; statically exported to GitHub Pages.
- **Backend:** Supabase PostgreSQL, Auth, Storage and Realtime.
- **Authorization:** PostgreSQL Row Level Security (RLS).
- **Privileged workflows:** Supabase Edge Functions when server-side secrets or trusted operations are required.
- **CI/CD:** GitHub Actions builds and deploys the static site.

There is no always-on application server, FastAPI service, Docker host or Redis dependency.

## Local development

1. Create a Supabase project and follow [supabase/SETUP.md](supabase/SETUP.md).
2. Copy `.env.example` to `frontend/.env.local` and fill in the Supabase Project URL and publishable key.
3. Run:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. Open `http://localhost:3000/WeddingOS/`.

## Deploy

Configure the two GitHub Actions repository variables and enable GitHub Pages with **GitHub Actions** as the source. See [supabase/SETUP.md](supabase/SETUP.md).

## Current foundation

- Supabase email/password authentication.
- Admin dashboard shell.
- Profile and wedding workspace loaded directly from Supabase.
- Initial wedding and administrator schema with read-only RLS policies.
- Static export configured for the repository's GitHub Pages path.
- GitHub Actions CI and Pages deployment workflows.

## Not production-ready yet

Guest/family CRUD, guest login and per-guest RLS, invitations/RSVP, event management, accommodation, notifications/WhatsApp, vendor and budget workflows, support chat, audit logs, storage policies, backup/restore drills and end-to-end testing remain to be implemented. Dashboard KPI cards are still placeholders.
