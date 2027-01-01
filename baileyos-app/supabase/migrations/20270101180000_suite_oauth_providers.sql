-- NOT APPLIED. Do not run this from a pull request.
-- Lets a verified suite subject be stored for Google, X, LinkedIn, or Facebook.
-- Existing LinkedIn rows stay as they are.

alter table public.verified_suite_subjects
  drop constraint if exists verified_suite_subjects_provider_check;
alter table public.verified_suite_subjects
  add constraint verified_suite_subjects_provider_check
  check (
    provider is null
    or provider in ('linkedin_oidc', 'google', 'x', 'twitter', 'facebook')
  );

comment on table public.verified_suite_subjects is
  'Map auth user id plus the Google, X, LinkedIn, or Facebook subject verified by the map Auth server. No address. Not a steward grant.';
