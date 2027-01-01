-- Record the live grant change ruling_records_read_only_public.
-- Already applied live on Supabase rxckxwdvhjszzuqsvxdk as version 20270101190427.
-- Do not apply this file from the app. Do not apply it again on the live project.
-- Idempotent. Historical 20261114020000_ruling_records.sql stays unchanged.
-- Public select stays. Insert, update, delete, truncate, references, and trigger are revoked from anon and authenticated.
-- Existing ruling rows stay. This file does not delete, update, or truncate rows.

revoke insert, update, delete, truncate, references, trigger on table public.ruling_records from anon, authenticated;
