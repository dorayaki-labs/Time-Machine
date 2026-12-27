-- ============================================================================
-- Migration 0008: more room for people who suggest many new entries.
--
-- 25 suggestions waiting (was 5) and 50 a day (was 20). Only the original
-- values are replaced, so a limit that was changed by hand stays as it is.
-- Safe to run more than once.
--
-- Reversible:
--   update public.app_config set value = '5'::jsonb where key = 'max_pending_per_user';
--   update public.app_config set value = '20'::jsonb where key = 'max_submissions_per_day';
-- ============================================================================

update public.app_config set value = '25'::jsonb where key = 'max_pending_per_user' and value = '5'::jsonb;
update public.app_config set value = '50'::jsonb where key = 'max_submissions_per_day' and value = '20'::jsonb;
