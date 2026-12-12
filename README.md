# ATLAS: Machinery Within Reach (Phase 1: foundation)
Accounts, buyer and seller sign-up, business (company) records, staff roles, audit log and database security rules.

## Set up (one step at a time)
1. Create a NEW Supabase project (not the Agromech one).
2. SQL Editor: paste `supabase/migrations/0001_foundation.sql` and run it.
3. Authentication, URL Configuration: set Site URL to your Vercel address and add `<address>/auth/callback` as a redirect URL.
4. Vercel variables: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SITE_URL.
5. Make yourself super admin after signing up: run in SQL Editor
   `insert into public.staff_roles(profile_id, role) select id, 'super_admin' from public.profiles where id = (select id from auth.users where email = 'YOUR EMAIL');`

Local: `npm install`, `npm run typecheck`, `npm run dev`.
Not built yet: staff and branch management, verification workflow, everything after Phase 1.
