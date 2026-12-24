-- ANVIKA enquiry hardening.
-- Apply only after notify-enquiry has been deployed and the public page uses it.
-- The Edge Function validates and rate-limits, then inserts with service_role.
drop policy if exists "Anyone can submit ANVIKA enquiries" on public.enquiries;
drop policy if exists "Public can submit enquiries" on public.enquiries;
revoke insert on table public.enquiries from public, anon, authenticated;
alter table public.enquiries enable row level security;
-- Keep admin-only SELECT and UPDATE policies unchanged.
