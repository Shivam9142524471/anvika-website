-- ANVIKA enquiry hardening
-- Run after enquiry-rate-limit.sql in Supabase SQL Editor.
-- Public visitors must submit through notify-enquiry Edge Function, which validates,
-- rate-limits and inserts using the server-side service role key.
drop policy if exists "Anyone can submit ANVIKA enquiries" on public.enquiries;
drop policy if exists "Public can submit enquiries" on public.enquiries;
revoke insert on table public.enquiries from anon, authenticated;
alter table public.enquiries enable row level security;

-- Keep the admin's existing SELECT and UPDATE policies unchanged.
-- service_role (used only inside the Edge Function) bypasses RLS.
