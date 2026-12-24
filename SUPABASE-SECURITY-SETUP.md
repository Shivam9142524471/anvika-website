# ANVIKA — production security status (25 December 2026)

This file records the live configuration of project `yffworylbqxlmweujmjs`. The website remains on GitHub Pages; no paid hosting or new project/branch was added.

## Completed directly in production

- `notify-enquiry` Edge Function deployed as version 3. It validates enquiry fields, rate-limits requests to 5 per IP hash per 10 minutes, and inserts records using the server-side service-role key.
- The public page now submits enquiries through that Edge Function; it no longer inserts directly into `public.enquiries`.
- Rate-limit table and RPC installed. A controlled database test returned `true` for attempts 1–5 and `false` for attempt 6.
- Public `INSERT` policy and privileges on `public.enquiries` removed. Only the Edge Function's service role can insert; the designated admin account retains read/update access.
- Gallery and site-settings write policies now restrict changes to the designated ANVIKA admin UID. Storage upload/update/delete policies also require that UID and its own folder.
- Public read access remains enabled for published gallery photos and site settings.
- Gallery audit: 12 database photo records, 12 matching Storage objects, zero missing files and zero unlisted files.
- Gallery bucket upload limit raised from 4 MiB to 20 MiB to match the admin uploader.
- The public RLS helper RPC execution was revoked; the site-settings trigger function now has a fixed search path.
- GitHub Pages workflow completed successfully for the public enquiry form update.

## Still needs attention

1. **Resend notification secret:** confirm that `RESEND_API_KEY` is set in Supabase → Edge Functions → Secrets. The enquiry will still be saved when this secret is absent, but the response will report `emailSent: false` and the email notification will not go out. Never paste the secret into chat or GitHub.
2. **Admin recovery secret:** `ANVIKA_ADMIN_RECOVERY_TOKEN` was exposed in an earlier conversation. Rotate it to a new random value of at least 32 characters in Supabase → Edge Functions → Secrets. Do not share the value.
3. **Admin recovery:** the live `admin-password-reset` function is currently version 1 with JWT verification enabled. The recovery page has been updated to send the public anon JWT as its Authorization bearer token, which matches that gateway setting; this front-end fix still needs its GitHub Pages deployment and a real recovery test. Rotate `ANVIKA_ADMIN_RECOVERY_TOKEN` before using recovery. The deployed v1 function still includes the legacy Netlify origin; the repository source has the GitHub Pages origin only.
4. **Leaked-password protection:** Supabase's Auth advisor still reports this setting as disabled. Enable it in the Supabase Dashboard under Authentication password/security settings.
5. **Final live test:** submit one genuine test enquiry from the public page, confirm it appears in Admin → Enquiries, and confirm the notification email arrives. No test enquiry was inserted during this audit, and the new version 3 Edge Function has not yet received a live test submission.

## Important security notes

- The enquiry function is deployed with JWT verification disabled because the public website is unauthenticated. It performs server-side validation, strict origin handling, and a database-backed rate limit itself. CORS/origin checks are not authentication.
- The gallery bucket is intentionally public-read so the public website can display uploaded photos. Writes are admin-only.
- The rate-limit table intentionally has RLS enabled and no client-facing policies. Only the service role can access it.
- No website can be guaranteed “100% hack-proof”; keep admin credentials private, rotate exposed secrets and review Supabase security findings regularly.

## Useful links

- Supabase project: https://supabase.com/dashboard/project/yffworylbqxlmweujmjs
- SQL Editor: https://supabase.com/dashboard/project/yffworylbqxlmweujmjs/sql/new
- GitHub Pages website: https://shivam9142524471.github.io/anvika-website/
- Admin panel: https://shivam9142524471.github.io/anvika-website/admin/
