# Deploy the portfolio contact form

Deploy the database migration and function before publishing the React changes.
This is a public form. No visitor login or anonymous database privilege is needed.

1. In the Supabase dashboard, open project `klxdbvcdqjgebizhxsoz`. In SQL Editor,
   run the entire file [20261215000100_submit_contact.sql](migrations/20261215000100_submit_contact.sql).
   The existing table must already have RLS enabled and visitor access revoked.
   The migration adds a service-only RPC and grants only the server role the
   column privileges needed to count and insert. Keep the existing constraints
   and the index on created_at. Do not apply the earlier anonymous INSERT grant.

2. Run this read-only check in SQL Editor. Expect true for rls_enabled,
   false for all three visitor access columns and true for server_rpc.

   ```sql
   select relrowsecurity as rls_enabled,
     has_any_column_privilege('anon', oid, 'INSERT') as anon_insert,
     has_any_column_privilege('anon', oid, 'SELECT') as anon_select,
     has_function_privilege('anon',
       'public.submit_contact_enquiry(text,text,text,text)', 'EXECUTE') as anon_rpc,
     has_function_privilege('service_role',
       'public.submit_contact_enquiry(text,text,text,text)', 'EXECUTE') as server_rpc
   from pg_class where oid = 'public.contact_queries'::regclass;
   ```

3. In Cloudflare Turnstile, check the widget matching VITE_TURNSTILE_SITE_KEY.
   Allow `saneeshpfrancis.github.io`. For local testing allow `localhost` on
   the corresponding widget, preferably using a separate staging project
   and widget. The function allows HTTPS on the portfolio domain and HTTP
   on localhost or 127.0.0.1 at ports 5173 and 4173. Paths such as /dev/
   share the production origin. Update the origin list and widget together
   if adding a custom domain. The widget action must be `contact`.

4. In Supabase, open Edge Functions → Secrets. Save the widget secret under
   `TURNSTILE_SECRET_KEY`. The hosted runtime supplies SUPABASE_URL and
   SUPABASE_SECRET_KEYS (default key) or SUPABASE_SERVICE_ROLE_KEY. Verify
   that a server key is available. Never place these secrets in Vite, a
   client bundle, GitHub Pages, or a committed file.

5. From the repository root, run these commands in PowerShell with Node 22+
   and a Supabase account authorized to deploy to this project.

   ```powershell
   npx supabase login
   npx supabase functions deploy submit-contact --project-ref klxdbvcdqjgebizhxsoz --no-verify-jwt --use-api
   ```

   Only submit-contact has JWT verification disabled in config.toml. It
   verifies Turnstile through Siteverify before any database request.
   If a remote function already exists, review it before replacing it.

6. Keep the public VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY and
   VITE_TURNSTILE_SITE_KEY in the Vite build settings. Restart the dev
   server with `npm run dev`. Publish the updated frontend through the
   existing GitHub Pages workflow after testing. Both builds use the same
   Supabase project unless configured separately.

7. Submit a clearly marked test enquiry with a real Turnstile challenge.
   In the browser Network panel, confirm POST /functions/v1/submit-contact
   returns 201. In the Supabase Table Editor, confirm one new row with
   the four fields, generated UUID, New status and timestamp. This creates
   a real record. The function stores enquiries only and sends no email.

## Checks and troubleshooting

Run `deno test supabase/functions/submit-contact/index_test.ts` for offline
handler tests. The tests mock Cloudflare and the RPC.

- 400 means invalid fields, a filled or missing honeypot, or failed token,
  hostname or action verification. Obtain a fresh token for each retry.
- 403 means the request origin was rejected. A gateway 401 can indicate
  that JWT verification was left on for this function.
- 429 means 3 stored messages per case-insensitive email in 15 minutes or
  30 total in one minute. The database serializes counts and inserts.
  Deleting recent rows affects these counts. These limits protect writes,
  not incoming requests or Siteverify usage. For request floods, configure
  upstream traffic controls separately.
- 503 means an unavailable dependency, missing configuration or storage
  error. Review Edge Function logs and the SQL privilege check. Do not log
  message contents, tokens or keys. Check for a saved row before retrying
  after an ambiguous timeout.

References: [Supabase function configuration](https://supabase.com/docs/guides/functions/function-configuration),
[server secrets](https://supabase.com/docs/guides/functions/secrets),
[deployment](https://supabase.com/docs/guides/functions/deploy) and
[Cloudflare Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
