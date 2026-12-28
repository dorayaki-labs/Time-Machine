-- ============================================================================
-- Migration 0009: "Show my activity" (Settings > Account > Privacy).
--
-- When someone turns it on, their public page shows the activity calendar and
-- how much of the catalogue they filled in. Off for everyone until then.
--
-- What people typed never becomes public here: the view only says WHICH details
-- of an accepted record were filled in (every text is replaced by an "x").
--
-- Run this BEFORE deploying the `account` function. The site works with and
-- without it: the switch appears once this has run. Safe to run more than once.
--
-- Reversible:
--   drop view public.profile_activity;
--   drop function public.filled_record(jsonb);
--   drop function public.filled_outline(jsonb);
--   (the extra column can stay)
-- ============================================================================

alter table public.profiles add column if not exists show_activity boolean not null default false;

/* The same value with every text swapped for "x"; empty stays empty. */
create or replace function public.filled_outline(v jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
begin
  return case jsonb_typeof(v)
    when 'object' then (select coalesce(jsonb_object_agg(key, public.filled_outline(value)), '{}'::jsonb) from jsonb_each(v))
    when 'array' then (select coalesce(jsonb_agg(public.filled_outline(value)), '[]'::jsonb) from jsonb_array_elements(v))
    when 'string' then case when v = '""'::jsonb then v else '"x"'::jsonb end
    else v end;
end;
$$;

/* A record's outline: only the fields the site counts, and which record it is. */
create or replace function public.filled_record(r jsonb)
returns jsonb
language sql
immutable
set search_path = public
as $$
  select case when jsonb_typeof(r) = 'object' then
    (select coalesce(jsonb_object_agg(key, public.filled_outline(value)), '{}'::jsonb) from jsonb_each(r)
      where key in ('title', 'name', 'release', 'summary', 'description', 'image', 'screenshots', 'characters', 'gadgets',
                    'voiceActors', 'durationMinutes', 'segments', 'firstAppearance', 'howItWorks'))
    || jsonb_build_object('id', r->'id', 'type', r->'type')
  end
$$;

-- A view calls functions with the rights of whoever reads it, so visitors need
-- these. They read no tables: they only reshape the value they are given.
grant execute on function public.filled_outline(jsonb), public.filled_record(jsonb) to anon, authenticated;

create or replace view public.public_profiles
with (security_invoker = false) as
  select
    p.id, p.username, p.display_name,
    case when p.show_picture then p.avatar_url end   as avatar_url,
    p.role,
    case when p.show_join_date then p.created_at end as created_at,
    p.bio,
    p.show_contributions,
    -- Entries and days would give away an "Anonymous member" in the log.
    (p.show_activity and p.show_name_in_log)         as show_activity
  from public.profiles p
  where p.banned = false
    and p.deleted_at is null
    and (
      exists (select 1 from public.contributions c where c.contributor_id = p.id)
      or p.role in ('checker', 'admin', 'owner')
    );

grant select on public.public_profiles to anon, authenticated;

-- One row per contribution: its day for the calendar and, once accepted, what
-- it filled in. No rows at all unless its owner said yes.
create or replace view public.profile_activity
with (security_invoker = false) as
  select
    c.contributor_id as profile_id,
    c.created_at     as submitted_at,
    case when c.status = 'accepted' then c.status end                    as status,
    case when c.status = 'accepted' then c.type end                      as type,
    case when c.status = 'accepted' then c.entry_id end                  as entry_id,
    case when c.status = 'accepted' then c.proposed_patch->>'mode' end   as patch_mode,
    case when c.status = 'accepted' then jsonb_strip_nulls(jsonb_build_object(
      'record', public.filled_record(c.payload->'record'),
      'baseRecord', public.filled_record(c.payload->'baseRecord'),
      'kind', case when c.payload->>'kind' = 'screenshot' then 'screenshot' end
    )) end                                                               as payload
  from public.contributions c
  join public.profiles p on p.id = c.contributor_id
  where p.show_activity and p.show_name_in_log and not p.banned and p.deleted_at is null;

grant select on public.profile_activity to anon, authenticated;
