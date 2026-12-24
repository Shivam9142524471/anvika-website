-- ANVIKA Supabase setup
-- Run this entire script once in Supabase Dashboard > SQL Editor > New query.

create table if not exists public.site_settings (
  id text primary key default 'main' check (id = 'main'),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  storage_path text not null unique,
  content_type text not null,
  created_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
alter table public.gallery_photos enable row level security;

drop policy if exists "Public can read site settings" on public.site_settings;
create policy "Public can read site settings"
on public.site_settings for select to anon, authenticated using (true);

drop policy if exists "Admins can manage site settings" on public.site_settings;
drop policy if exists "ANVIKA admin can insert site settings" on public.site_settings;
drop policy if exists "ANVIKA admin can update site settings" on public.site_settings;
create policy "ANVIKA admin can insert site settings"
on public.site_settings for insert to authenticated
with check ((select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);
create policy "ANVIKA admin can update site settings"
on public.site_settings for update to authenticated
using ((select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid)
with check ((select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);

drop policy if exists "Public can read gallery photos" on public.gallery_photos;
create policy "Public can read gallery photos"
on public.gallery_photos for select to anon, authenticated using (true);

drop policy if exists "Admins can manage gallery photos" on public.gallery_photos;
drop policy if exists "ANVIKA admin can insert gallery photos" on public.gallery_photos;
drop policy if exists "ANVIKA admin can update gallery photos" on public.gallery_photos;
drop policy if exists "ANVIKA admin can delete gallery photos" on public.gallery_photos;
create policy "ANVIKA admin can insert gallery photos"
on public.gallery_photos for insert to authenticated
with check ((select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);
create policy "ANVIKA admin can update gallery photos"
on public.gallery_photos for update to authenticated
using ((select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid)
with check ((select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);
create policy "ANVIKA admin can delete gallery photos"
on public.gallery_photos for delete to authenticated
using ((select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anvika-gallery', 'anvika-gallery', true, 20971520, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 4194304, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view ANVIKA gallery images" on storage.objects;
create policy "Public can view ANVIKA gallery images"
on storage.objects for select to anon, authenticated using (bucket_id = 'anvika-gallery');

drop policy if exists "Authenticated admins can upload ANVIKA gallery images" on storage.objects;
drop policy if exists "ANVIKA admin can upload gallery images" on storage.objects;
create policy "ANVIKA admin can upload gallery images"
on storage.objects for insert to authenticated with check (
  bucket_id = 'anvika-gallery'
  and (select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Authenticated admins can update ANVIKA gallery images" on storage.objects;
drop policy if exists "ANVIKA admin can update gallery images" on storage.objects;
create policy "ANVIKA admin can update gallery images"
on storage.objects for update to authenticated
using (
  bucket_id = 'anvika-gallery'
  and (select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'anvika-gallery'
  and (select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Authenticated admins can delete ANVIKA gallery images" on storage.objects;
drop policy if exists "ANVIKA admin can delete gallery images" on storage.objects;
create policy "ANVIKA admin can delete gallery images"
on storage.objects for delete to authenticated using (
  bucket_id = 'anvika-gallery'
  and (select auth.uid()) = 'fd61a953-9d7c-4fba-8c0e-a69b8f447d1f'::uuid
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

insert into public.site_settings (id, data)
values ('main', jsonb_build_object(
  'heroEyebrow','Reliable people. Better-managed spaces.',
  'heroTitle','Your Space, Our Responsibility.',
  'heroText','Professional integrated facility management for hospitals, offices and commercial establishments. We focus on clean, organised and well-maintained environments.',
  'aboutText','ANVIKA Integrated Facility Management is a service-focused business based in Bokaro, Jharkhand. We aim to support healthcare institutions, offices and commercial establishments with dependable housekeeping, manpower and facility management services.',
  'ctaTitle','Looking for dependable facility support?',
  'ctaText','Tell us about your facility and the services you need.',
  'phone','+91 82280 15480',
  'email','Info.anvikafm@gmail.com',
  'address','Chas, Bokaro Steel City, Jharkhand – 827013, India',
  'businessName','ANVIKA',
  'metaTitle','ANVIKA | Integrated Facility Management',
  'metaDescription','Professional housekeeping, manpower and integrated facility management services in Bokaro, Jharkhand.',
  'services', jsonb_build_array(
    jsonb_build_object('title','Housekeeping & Cleaning','description','Routine cleaning and housekeeping support for hospitals, offices and commercial spaces, based on the agreed scope of work.','icon','✦'),
    jsonb_build_object('title','Manpower Supply','description','Staffing support for facility operations, housekeeping and other agreed support roles.','icon','♙'),
    jsonb_build_object('title','Integrated Facility Management','description','Coordinated day-to-day facility support to help clients maintain smooth and efficient operations.','icon','▦')
  )
))
on conflict (id) do nothing;

create or replace function public.touch_site_settings_updated_at()
returns trigger language plpgsql set search_path = pg_catalog as $
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists site_settings_updated_at on public.site_settings;
create trigger site_settings_updated_at before update on public.site_settings
for each row execute function public.touch_site_settings_updated_at();
