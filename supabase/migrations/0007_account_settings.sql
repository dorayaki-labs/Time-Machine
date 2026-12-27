-- ============================================================================
-- Migration 0007: account settings, privacy, account deletion and usernames.
--
--   1. Usernames. Discord sign-ins carry the username as `full_name`, which
--      the old triggers did not read, so every username was empty and no
--      profile page could be opened. Fixed for new sign-ins and filled in for
--      the accounts that already exist.
--   2. Settings on each profile: own display name, a short bio, what others
--      may see, and which notifications arrive. Contributions on a profile
--      page are HIDDEN until their owner turns them on.
--   3. Deleting an account. The person's data goes; their accepted work stays
--      in the archive as "Deleted account".
--
-- Run this BEFORE deploying the `account` function. The site works with and
-- without it. Safe to run more than once.
--
-- Afterwards this should list real usernames:
--   select username, display_name from public.profiles;
-- ============================================================================

-- ---- settings columns -------------------------------------------------------

alter table public.profiles
  add column if not exists bio                 text    check (bio is null or char_length(bio) <= 200),
  add column if not exists display_name_custom boolean not null default false,
  add column if not exists show_contributions  boolean not null default false,
  add column if not exists show_name_in_log    boolean not null default true,
  add column if not exists show_picture        boolean not null default true,
  add column if not exists show_join_date      boolean not null default true,
  add column if not exists notify_accepted     boolean not null default true,
  add column if not exists notify_declined     boolean not null default true,
  add column if not exists notify_deleted      boolean not null default true,
  add column if not exists deleted_at          timestamptz;

-- ---- usernames --------------------------------------------------------------

/* The Discord username in a sign-in's metadata, or null. `name` looks like
   "someone#0". Only what fits in a profile address counts. */
create or replace function public.discord_username(meta jsonb)
returns text
language sql
immutable
as $$
  select v from unnest(array[
    meta->>'user_name', meta->>'preferred_username', meta->>'username',
    meta->>'full_name', split_part(meta->>'name', '#', 1)
  ]) with ordinality as t(v, n)
  where v ~* '^[a-z0-9._-]{1,32}$'
  order by n limit 1
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_discord_id text;
  v_username   text := public.discord_username(new.raw_user_meta_data);
  cfg_owner    text;
  cfg_locked   boolean;
begin
  select coalesce(i.provider_id, i.identity_data->>'sub', i.identity_data->>'id')
  into v_discord_id
  from auth.identities i
  where i.user_id = new.id and i.provider = 'discord'
  limit 1;

  v_discord_id := coalesce(v_discord_id, new.raw_user_meta_data->>'sub',
                           new.raw_user_meta_data->>'id',
                           new.raw_user_meta_data->>'provider_id');
  if v_discord_id is null or v_discord_id = '' then
    v_discord_id := 'unknown-' || new.id::text;
  end if;

  -- Discord usernames are unique, so whoever signs in with one now owns it.
  -- An older account still holding it must not block this sign-in.
  update public.profiles set username = null
   where lower(username) = lower(v_username) and id <> new.id;

  insert into public.profiles (id, discord_id, username, display_name, avatar_url, role)
  values (new.id, v_discord_id, v_username,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', v_username, 'Member'),
          coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'),
          'member')
  on conflict (id) do nothing;

  -- Owner bootstrap, unchanged from 0001.
  select value::text into cfg_owner from public.app_config where key = 'owner_discord_id';
  select coalesce(value::boolean, false) into cfg_locked from public.app_config where key = 'owner_bootstrap_locked';
  if cfg_owner is not null and cfg_owner <> '""' and cfg_owner <> ''
     and cfg_locked = false
     and not exists (select 1 from public.profiles where role = 'owner') then
    update public.profiles set role = 'owner', updated_at = now()
    where discord_id = cfg_owner;
  end if;

  return new;
end;
$$;

-- Runs at every sign-in. A display name the person chose here is kept.
create or replace function public.sync_profile_from_metadata()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text := public.discord_username(new.raw_user_meta_data);
begin
  update public.profiles set username = null
   where lower(username) = lower(v_username) and id <> new.id;

  update public.profiles p set
    username     = coalesce(v_username, p.username),
    display_name = case when p.display_name_custom then p.display_name
                        else coalesce(new.raw_user_meta_data->>'full_name',
                                      new.raw_user_meta_data->>'name', p.display_name) end,
    avatar_url   = coalesce(new.raw_user_meta_data->>'avatar_url',
                            new.raw_user_meta_data->>'picture', p.avatar_url),
    updated_at   = now()
  where p.id = new.id and p.deleted_at is null;
  return new;
end;
$$;

-- Existing accounts. If two would end up with the same username, the one that
-- signed in last gets it.
update public.profiles p set username = found.username
from (
  select distinct on (lower(public.discord_username(u.raw_user_meta_data)))
         u.id, public.discord_username(u.raw_user_meta_data) as username
  from auth.users u
  where public.discord_username(u.raw_user_meta_data) is not null
  order by lower(public.discord_username(u.raw_user_meta_data)), u.last_sign_in_at desc nulls last
) found
where p.id = found.id and p.username is null and p.deleted_at is null
  and not exists (select 1 from public.profiles o where lower(o.username) = lower(found.username));

-- ---- what the public can see ------------------------------------------------

-- Same columns as before, new ones at the end. Someone who hides their name
-- reads "Anonymous member" and has no username, so nothing links to them.
create or replace view public.public_log
with (security_invoker = false) as
  select
    c.number, c.title, c.type, c.entry_id, c.entry_series, c.status,
    c.created_at as submitted_at,
    c.reviewed_at,
    case when p.show_name_in_log then p.display_name else 'Anonymous member' end as contributor_name,
    case when p.show_name_in_log then p.username end                             as contributor_username,
    case when p.show_name_in_log and p.show_picture then p.avatar_url end        as contributor_avatar,
    case when r.show_name_in_log then r.display_name
         when r.id is not null then 'Anonymous member' end                       as reviewer_name,
    case when r.show_name_in_log and r.show_picture then r.avatar_url end        as reviewer_avatar,
    case when r.show_name_in_log then r.username end                             as reviewer_username,
    -- May this person be counted by name, as in "Most active contributors"?
    (p.show_contributions and p.show_name_in_log)                                as contributor_shares
  from public.contributions c
  join public.profiles p on p.id = c.contributor_id
  left join public.profiles r on r.id = c.reviewer_id;

grant select on public.public_log to anon, authenticated;

create or replace view public.public_edits
with (security_invoker = false) as
  select
    a.id, a.action, a.entity_type, a.entity_id, a.commit_sha, a.created_at,
    case when p.id is null then a.actor_display_name
         when p.show_name_in_log then p.display_name
         else 'Anonymous member' end                                      as editor_name,
    case when p.show_name_in_log then p.username end                      as editor_username,
    case when p.show_name_in_log and p.show_picture then p.avatar_url end as editor_avatar
  from public.audit_logs a
  left join public.profiles p on p.id = a.actor_id
  where a.action in ('archive.direct_edit', 'archive.entry_deleted', 'archive.sync_recovered');

grant select on public.public_edits to anon, authenticated;

create or replace view public.public_profiles
with (security_invoker = false) as
  select
    p.id, p.username, p.display_name,
    case when p.show_picture then p.avatar_url end   as avatar_url,
    p.role,
    case when p.show_join_date then p.created_at end as created_at,
    p.bio,
    p.show_contributions
  from public.profiles p
  where p.banned = false
    and p.deleted_at is null
    and (
      exists (select 1 from public.contributions c where c.contributor_id = p.id)
      or p.role in ('checker', 'admin', 'owner')
    );

grant select on public.public_profiles to anon, authenticated;

-- The history on a profile page: no rows at all unless its owner said yes.
create or replace view public.profile_contributions
with (security_invoker = false) as
  select
    c.contributor_id as profile_id,
    c.number, c.title, c.type, c.entry_id, c.entry_series, c.status,
    c.created_at as submitted_at,
    c.reviewed_at,
    case when r.show_name_in_log then r.display_name
         when r.id is not null then 'Anonymous member' end                as reviewer_name,
    case when r.show_name_in_log and r.show_picture then r.avatar_url end as reviewer_avatar,
    case when r.show_name_in_log then r.username end                      as reviewer_username
  from public.contributions c
  join public.profiles p on p.id = c.contributor_id
  left join public.profiles r on r.id = c.reviewer_id
  where p.show_contributions and not p.banned and p.deleted_at is null;

grant select on public.profile_contributions to anon, authenticated;

-- Counts per account were readable by anyone signed in. Only the owner panel
-- uses them, and it goes through the service role.
revoke all on public.contribution_counts from anon, authenticated;

-- ---- notification choices ---------------------------------------------------

create or replace function public.notifications_respect_choice()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  wanted boolean;
begin
  select case new.type when 'accepted' then notify_accepted
                       when 'declined' then notify_declined
                       when 'deleted'  then notify_deleted end
    into wanted from public.profiles where id = new.user_id;
  if wanted = false then return null; end if;
  return new;
end;
$$;

drop trigger if exists notifications_respect_choice on public.notifications;
create trigger notifications_respect_choice
  before insert on public.notifications
  for each row execute function public.notifications_respect_choice();

-- ---- deleting an account ----------------------------------------------------

-- Contributions and the append-only audit log point at the profile, so the row
-- stays as an empty "Deleted account" when the sign-in behind it is removed.
alter table public.profiles drop constraint if exists profiles_id_fkey;

create or replace function public.clear_deleted_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_discord_id text;
begin
  -- A banned account keeps its record, or deleting it would lift the ban.
  select discord_id into v_discord_id from public.profiles
   where id = old.id and not banned and deleted_at is null for update;
  if not found then return old; end if;

  delete from public.notifications where user_id = old.id;
  -- Delivered Discord messages keep a copy of who they were about.
  update public.notification_outbox set payload = '{}'::jsonb
   where status <> 'pending' and strpos(payload::text, v_discord_id) > 0;

  update public.profiles set
    discord_id = 'deleted-' || id::text, username = null, display_name = 'Deleted account',
    avatar_url = null, bio = null, role = 'member', display_name_custom = true,
    show_contributions = false, show_name_in_log = true, deleted_at = now()
  where id = old.id;
  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.clear_deleted_profile();

-- One transaction: either everything above happens or nothing does.
create or replace function public.delete_account(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.profiles where id = p_user and (role = 'owner' or banned)) then
    raise exception 'This account cannot be deleted from the settings.';
  end if;
  delete from auth.users where id = p_user;
end;
$$;

revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;
revoke all on function public.clear_deleted_profile() from public, anon, authenticated;
revoke all on function public.notifications_respect_choice() from public, anon, authenticated;
