-- ============================================================================
-- Migration 0005: a signed-in person's site settings (top bar order, card
-- glow and the rest of the Settings page), so they follow the account.
--
-- One row per person. Everyone can only see and change their own row, and
-- guests cannot touch the table at all. Safe to run more than once.
--
-- Reversible:
--   drop table public.user_settings;
-- ============================================================================

create table if not exists public.user_settings (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- Small on purpose: this is a handful of switches and two lists.
  settings   jsonb not null check (jsonb_typeof(settings) = 'object' and length(settings::text) <= 8000),
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

revoke all on public.user_settings from anon, authenticated;
grant select, insert, update, delete on public.user_settings to authenticated;

drop policy if exists "user_settings: read own" on public.user_settings;
create policy "user_settings: read own" on public.user_settings
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "user_settings: add own" on public.user_settings;
create policy "user_settings: add own" on public.user_settings
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "user_settings: change own" on public.user_settings;
create policy "user_settings: change own" on public.user_settings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "user_settings: delete own" on public.user_settings;
create policy "user_settings: delete own" on public.user_settings
  for delete to authenticated using (user_id = auth.uid());

drop trigger if exists user_settings_touch on public.user_settings;
create trigger user_settings_touch before update on public.user_settings
  for each row execute function public.touch_updated_at();
