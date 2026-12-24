-- ANVIKA free rebuild: customer enquiry inbox
-- Run once in Supabase SQL Editor.
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text not null default '',
  organisation text not null default '',
  requirement text not null default '',
  created_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new','contacted','closed'))
);
alter table public.enquiries add column if not exists email text not null default '';
alter table public.enquiries enable row level security;
drop policy if exists "Anyone can submit ANVIKA enquiries" on public.enquiries;
create policy "Anyone can submit ANVIKA enquiries"
on public.enquiries for insert to anon, authenticated
with check (
  length(trim(name)) between 1 and 120
  and length(trim(phone)) between 5 and 40
  and length(email) <= 254
  and (email = '' or email ~* '^[A-Z0-9._%+\\-]+@[A-Z0-9.\\-]+\\.[A-Z]{2,} <= 180
  and length(requirement) <= 3000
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
)
  and length(organisation) <= 180
  and length(requirement) <= 3000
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
