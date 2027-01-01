-- Record the live grant change fish_rejects_append_only.
-- Already applied live on Supabase rxckxwdvhjszzuqsvxdk as version 20270101185445.
-- Do not apply this file from the app. Do not apply it again on the live project.
-- Idempotent. Historical 20270101183000_fish_progress_server_only.sql stays unchanged.
-- service_role keeps select and insert. Update, delete, truncate, references, and trigger are revoked.
-- Existing reject rows stay. This file does not delete, update, or truncate rows.

revoke update, delete, truncate, references, trigger on table public.living_archive_game_rejects from service_role;
grant select, insert on table public.living_archive_game_rejects to service_role;
