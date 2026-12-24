-- ANVIKA website visitor analytics
-- Run once in Supabase Dashboard -> SQL Editor -> New query.
create table if not exists public.site_visits (
  id bigint generated always as identity primary key,
  visited_at timestamptz not null default now(),
  page_path text
);

alter table public.site_visits enable row level security;

drop policy if exists "Public can record website visits" on public.site_visits;
create policy "Public can record website visits"
on public.site_visits for insert
to anon, authenticated
with check (
  page_path is null or length(page_path) <= 300
);

drop policy if exists "Signed-in admins can view website visits" on public.site_visits;
create policy "Signed-in admins can view website visits"
on public.site_visits for select
to authenticated
using (auth.uid() = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);

revoke all on public.site_visits from anon;
revoke select on public.site_visits from anon;
grant insert on public.site_visits to anon, authenticated;
grant select on public.site_visits to authenticated;
grant usage, select on sequence public.site_visits_id_seq to anon, authenticated;
