# ANVIKA: remaining free Supabase security steps

The GitHub Pages website deploys automatically. The Supabase database and Edge Functions are separate and do not deploy from GitHub Pages.

## 1. Run the SQL scripts (in this order)

Open Supabase Dashboard → SQL Editor → New query for project `yffworylbqxlmweujmjs`.

Run each file's complete contents, one at a time, in this order:

1. `supabase/enquiry-rate-limit.sql`
2. `supabase/enquiry-public-insert-lockdown.sql)

The second script removes public direct INSERT access to `enquiries`. Do not run it until both Edge Functions below have been deployed, or the public enquiry form may stop saving new enquiries.

## 2. Deploy Edge Functions

From the repository root, with Supabase CLI installed and logged in:

```bash
supabase link --project-ref yffworylbqxlmweujmjs
supabase functions deploy notify-enquiry --project-ref yffworylbqxlmweujmjs
supabase functions deploy admin-password-reset --project-ref yffworylbqxlmweujmjs
```

Required Supabase Edge Function secrets:
- `RESEND_API_KEY` (for enquiry email notifications)
- `ANVIKA_ADMIN_RECOVERY_TOKEN` (at least 32 characters; use a newly generated random value)
- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are supplied automatically by Supabase Edge Functions.

Never put any of these values in GitHub files, browser code, screenshots or chat messages.

## 3. Rotate the recovery token

The previous recovery token was exposed in a chat. In Supabase Dashboard → Edge Functions → Secrets, replace `ANVIKA_ADMIN_RECOVERY_TOKEN` with a newly generated random secret (at least 32 characters), then deploy `admin-password-reset` again.

## 4. Test after all steps

- Submit one test enquiry using the public website and confirm it appears in Admin → Enquiries.
- Confirm notification email arrives.
- Try a second test enquiry with a different valid email/phone.
- Confirm admin login and password recovery still work.

## Important deployment order

Deploy `notify-enquiry` first, then run the two SQL scripts. The currently deployed public page retains the existing database insert flow until the new Edge Function is deployed; the final frontend switch to server-only submission must happen after the new function and SQL lockdown are active.

No paid service is required for the above steps. A CAPTCHA such as Cloudflare Turnstile can also be added free, but requires creating its free site/widget keys and storing the secret only in Supabase.
