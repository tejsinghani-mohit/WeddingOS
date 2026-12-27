# WeddingOS — Supabase setup

WeddingOS uses GitHub Pages for the static Next.js frontend and Supabase for the backend services: PostgreSQL, Auth, Storage and Realtime. There is no FastAPI server or database password in the browser.

## 1. Create the Supabase project

1. Create a project at https://supabase.com/dashboard.
2. Choose a strong database password and keep it in your password manager. The frontend does not need this password.
3. In **Project Settings → API**, copy the Project URL and the publishable key.
4. In **Authentication → Providers**, enable Email.
5. Enable email sign-ups because guests and prospective side administrators create their own accounts before requesting access. Require email confirmation where practical. A newly registered account receives no wedding data or portal access until an authorised administrator approves its request.

## 2. Configure local development

From the repository root:

```bash
cp .env.example frontend/.env.local
```

Fill in the two browser-safe values:

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase Project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase publishable key.

Then run:

```bash
cd frontend
npm install
npm run dev
```

The app runs locally under `http://localhost:3000/WeddingOS/` because the GitHub Pages project path is configured as the Next.js base path.

## 3. Create the database schema

Apply the migration in `supabase/migrations/202612270001_initial_schema.sql` using either the Supabase CLI or the SQL Editor.

With Supabase CLI linked to the project:

```bash
supabase link --project-ref <PROJECT_REF>
supabase db push
```

Alternatively, paste the migration SQL into **Supabase Dashboard → SQL Editor** and run it.

The migration creates:
- `public.weddings`: wedding workspace and dates.
- `public.users`: administrator profile linked to `auth.users`.
- RLS policies allowing authenticated users to read their own profile and members of their wedding workspace.
- A membership helper function used by the wedding RLS policy.

Browser-side INSERT, UPDATE and DELETE privileges are intentionally not granted. Administrator provisioning is a trusted setup operation.

## 4. Provision the first super-admin

1. In **Authentication → Users**, invite the first administrator by email.
2. Copy the user's Auth UUID.
3. In **SQL Editor**, run the following after replacing the placeholders:

```sql
insert into public.weddings (name, location, start_date, end_date, timezone)
values (
  'Family Wedding',
  'Coimbatore, Tamil Nadu, India',
  '2027-05-23T00:00:00+05:30',
  '2027-05-24T23:59:59+05:30',
  'Asia/Kolkata'
)
returning id;
```

Copy the returned wedding UUID, then create the profile:

```sql
insert into public.users (id, email, full_name, wedding_id, role, side, is_active)
values (
  '<AUTH_USER_UUID>',
  '<ADMIN_EMAIL>',
  '<ADMIN_FULL_NAME>',
  '<WEDDING_UUID>',
  'super_admin',
  'both',
  true
);
```

Invite bride-side and groom-side administrators in Supabase Auth and insert their profiles with roles `bride_admin` / `groom_admin` and sides `bride` / `groom` respectively.

## 5. Configure GitHub Pages deployment

In the GitHub repository:

1. Open **Settings → Secrets and variables → Actions → Variables**.
2. Add these repository variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. Open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
4. Merge the deployment workflow to `main`, or run **Actions → Deploy WeddingOS to GitHub Pages → Run workflow** from `main`.

The workflow publishes the static export from `frontend/out`. The expected project URL is:

`https://<GITHUB_OWNER>.github.io/WeddingOS/`

The Next.js `basePath` is currently `/WeddingOS`. If the repository is renamed or a custom domain is introduced, update `frontend/next.config.ts` and `frontend/lib/config.ts` together.

## 6. Configure Supabase Auth URLs

In **Authentication → URL Configuration**:

- Set the Site URL to the deployed GitHub Pages URL.
- Add the deployed URL and `http://localhost:3000/WeddingOS/` to the allowed redirect URLs.

## Security notes

- Only the Supabase publishable key belongs in `NEXT_PUBLIC_*` variables. Never expose a Supabase secret key, service-role key or database password in frontend code, GitHub Pages variables, or committed files.
- RLS is enabled on both foundation tables. Do not add new tables without enabling RLS and writing explicit policies.
- The current policies are read-only for browser clients. Use narrowly scoped RLS policies or protected Supabase Edge Functions for future writes and privileged actions.
- Never trust a client-provided `wedding_id`, `role` or `side` as proof of authorization.
- Guest portal identities and per-guest data policies are not implemented yet.


## 7. Guest account provisioning and unified sign-in

The unified sign-in page is the root route: `/WeddingOS/`. Both Google OAuth and email/password authentication return there. WeddingOS checks `public.users` first; active administrators see the portal selector. If no administrator profile exists, it checks `public.guest_users`; active guests are redirected to `/WeddingOS/guests/`. Accounts with neither profile are denied.

Apply `supabase/migrations/202612270002_guest_auth.sql` in the Supabase SQL Editor.

To provision a guest:
1. Create or invite the person under **Authentication → Users**.
2. Copy the Auth user UUID and the wedding UUID.
3. Run this SQL with the actual values:

```sql
insert into public.guest_users (id, wedding_id, email, full_name, side, is_active)
values ('<AUTH_USER_UUID>', '<WEDDING_UUID>', '<GUEST_EMAIL>', '<GUEST_FULL_NAME>', 'both', true);
```

Use `bride`, `groom`, or `both` for `side`. Guest invitation workflows and linking profiles to individual guest records are a subsequent milestone. RLS allows guests to read only their own profile and wedding administrators to read guest profiles within their wedding.


## 8. Role-based access requests and approvals

Apply the access workflow migration after the initial schema and guest-auth migration:

1. `202612270001_initial_schema.sql`
2. `202612270002_guest_auth.sql`
3. `202612270003_access_approval_workflow.sql`
4. `202612270004_registration_discovery.sql`
5. `202612270005_scope_access_policies.sql`

The third migration creates:

- `admin_access_requests`: signed-in users request bride-admin or groom-admin access. Only an active super-admin can approve or reject these requests.
- `guest_access_requests`: signed-in users request guest access for the bride side, groom side, or both.
- `guest_side_memberships`: records independent approval for each family side. A guest approved for both sides has one guest account and two memberships.
- `audit_logs`: records who approved or rejected each request and when.
- Protected RPC functions for submitting and reviewing requests. These functions validate the caller's active role in the requested wedding; do not replace them with direct browser table writes.

### Approval rules

| Request | Who can approve |
| --- | --- |
| Bride admin access | Super-admin |
| Groom admin access | Super-admin |
| Bride-side guest access | Bride admin or super-admin |
| Groom-side guest access | Groom admin or super-admin |
| Guest access to both sides | Super-admin |

A requester cannot approve their own request. Bride and groom admins cannot approve a request for the opposite side or a request covering both sides.

### RPC functions

The frontend calls these using Supabase `rpc()`:

- `request_admin_access({ target_wedding_id, requested_role, applicant_name })`
- `request_guest_access({ target_wedding_id, requested_side, applicant_name })`
- `review_admin_access_request({ request_id, decision, reviewer_note })`
- `review_guest_access_request({ request_id, decision, reviewer_note })`

Use `approved` or `rejected` for `decision`. The database obtains the actor identity from the authenticated Supabase session; never send an actor ID or role from the browser as proof of authorization.

The frontend approval screens and end-to-end role routing are the next implementation step. Do not treat a pending request as portal access. Continue to protect every feature table with RLS.


### Registration and approval screens

The root sign-in page now supports Google sign-in, email/password sign-in, and email/password account creation. After authentication, accounts without an active administrator or guest profile are shown the access-request screen.

The screen uses `get_wedding_registration_info()` to discover the wedding workspace ID without exposing private guest or planning data. It submits requests through the protected RPC functions documented above and displays the signed-in user's request history.

The admin dashboard includes an approval queue:
- Super-admins see and review bride-admin, groom-admin, bride guest, groom guest, and both-side guest requests.
- Bride admins see and review bride-side guest requests only.
- Groom admins see and review groom-side guest requests only.
- Requests for both sides are reserved for super-admin review.

Migration `202612270005_scope_access_policies.sql` tightens row-level visibility to match these rules. Apply it after all preceding migrations. Approval buttons call the protected database functions; the database validates the caller's role again, so hiding a button is not the security boundary.

After approval:
- Approved bride/groom administrators are inserted into `public.users` and will see the admin portal on their next access check.
- Approved guests are inserted into `public.guest_users` and receive one or two `guest_side_memberships` rows according to the approved side(s). They are routed to the guest portal.
- Rejected requests remain visible to their requester with their status. A requester may submit a new request later.
