-- Landing Stone handover reads are server-only.
-- Applied live on 2026-12-29 as landing_stone_server_only_reads (version 20261229183143).
-- Why: the authenticated_read policies used using (true), so any signed-in account
-- could read every Landing Stone brief through the database API.
-- The app reads briefs only via the service role. handoverStore uses admin().
-- Authenticated SELECT is not needed. Idempotent. Historical
-- 20261219004500_landing_stone_handovers.sql stays unchanged.
-- Rollback: grant select to authenticated on both tables and recreate both
-- authenticated_read policies with using (true).

drop policy if exists landing_stone_handovers_authenticated_read on public.landing_stone_handovers;
drop policy if exists landing_stone_handover_current_authenticated_read on public.landing_stone_handover_current;
revoke select on table public.landing_stone_handovers from authenticated;
revoke select on table public.landing_stone_handover_current from authenticated;
