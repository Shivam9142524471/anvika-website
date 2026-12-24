-- ANVIKA enquiry notification rate limiter
-- Run once in Supabase SQL Editor for project yffworylbqxlmweujmjs.
-- Stores only a SHA-256 hash of the source IP, never the raw IP address.

create table if not exists public.anvika_enquiry_rate_limits (
  ip_hash text primary key check (length(ip_hash) = 64),
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0)
);

alter table public.anvika_enquiry_rate_limits enable row level security;
revoke all on table public.anvika_enquiry_rate_limits from anon, authenticated, public;
grant all on table public.anvika_enquiry_rate_limits to service_role;

create or replace function public.anvika_allow_enquiry(
  p_ip_hash text,
  p_limit integer default 5,
  p_window_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_allowed boolean := false;
begin
  if p_ip_hash is null or length(p_ip_hash) <> 64
     or p_limit < 1 or p_limit > 20
     or p_window_seconds < 60 or p_window_seconds > 3600 then
    return false;
  end if;

  insert into public.anvika_enquiry_rate_limits as limits
    (ip_hash, window_started_at, request_count)
  values (p_ip_hash, v_now, 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when limits.window_started_at < v_now - make_interval(secs => p_window_seconds)
          then v_now else limits.window_started_at end,
        request_count = case
          when limits.window_started_at < v_now - make_interval(secs => p_window_seconds)
          then 1 else limits.request_count + 1 end
  returning request_count <= p_limit into v_allowed;

  return v_allowed;
end;
$$;

revoke all on function public.anvika_allow_enquiry(text, integer, integer) from public, anon, authenticated;
grant execute on function public.anvika_allow_enquiry(text, integer, integer) to service_role;

-- Optional cleanup: remove expired rate-limit rows periodically (safe to run manually).
delete from public.anvika_enquiry_rate_limits
where window_started_at < now() - interval '2 days';
