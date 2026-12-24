-- ANVIKA customer enquiry validation and access rules
-- Safe to run on an existing enquiries table. Existing rows are not revalidated.
alter table public.enquiries add column if not exists email text not null default '';

alter table public.enquiries
  add constraint enquiries_name_valid check (length(trim(name)) between 2 and 120) not valid,
  add constraint enquiries_phone_valid check (phone ~ '^[6-9][0-9]{9}$') not valid,
  add constraint enquiries_email_valid check (length(email) between 3 and 254 and email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$') not valid,
  add constraint enquiries_organisation_valid check (length(trim(organisation)) between 2 and 180) not valid,
  add constraint enquiries_requirement_valid check (length(trim(requirement)) between 10 and 3000) not valid;

alter table public.enquiries enable row level security;
drop policy if exists "Anyone can submit ANVIKA enquiries" on public.enquiries;
create policy "Anyone can submit ANVIKA enquiries"
on public.enquiries for insert to anon, authenticated
with check (
  length(trim(name)) between 2 and 120
  and phone ~ '^[6-9][0-9]{9}$'
  and length(email) between 3 and 254
  and email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
  and length(trim(organisation)) between 2 and 180
  and length(trim(requirement)) between 10 and 3000
);
drop policy if exists "Only ANVIKA admin can read enquiries" on public.enquiries;
create policy "Only ANVIKA admin can read enquiries"
on public.enquiries for select to authenticated
using (auth.uid() = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);
drop policy if exists "Only ANVIKA admin can update enquiries" on public.enquiries;
create policy "Only ANVIKA admin can update enquiries"
on public.enquiries for update to authenticated
using (auth.uid() = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid)
with check (auth.uid() = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);
