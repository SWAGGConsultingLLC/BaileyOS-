-- Lock public.canon_reads so only the Steward can read it.
-- Keep every existing row. This migration does not delete, update, or truncate rows.
-- Drop the public insert and select policies. No insert, update, or delete policies remain.
-- SELECT uses the existing steward grant: auth.uid() with an active steward_grants row.
-- Not applied live by this change. The owner's assistant applies it after merge.

drop policy if exists "anyone can add a read" on public.canon_reads;
drop policy if exists "anyone can read the log" on public.canon_reads;
drop policy if exists canon_reads_steward_select on public.canon_reads;

revoke all on table public.canon_reads from public, anon, authenticated;

alter table public.canon_reads enable row level security;
alter table public.canon_reads force row level security;

create or replace function public.is_active_steward()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select exists (
    select 1
      from public.steward_grants
     where subject_id = auth.uid()
       and revoked_at is null
  );
$function$;

revoke all on function public.is_active_steward() from public, anon;
grant execute on function public.is_active_steward() to authenticated, service_role;

grant select on table public.canon_reads to authenticated;
grant select, insert, update, delete on table public.canon_reads to service_role;

create policy canon_reads_steward_select
  on public.canon_reads
  for select
  to authenticated
  using (public.is_active_steward());

comment on table public.canon_reads is
  'Historical 81 Canon chapter-open log. Steward read only. Rows are kept.';

-- Public aggregate only: book name and count. No times, chapters, or dates.
-- SECURITY DEFINER so anon can read the totals while the table stays Steward-only.
create or replace function public.canon_reads_book_totals()
returns table (book text, count bigint)
language sql
stable
security definer
set search_path to 'public'
as $function$
  with names(n, book) as (
    values
      (1, 'Genesis'),
      (2, 'Exodus'),
      (3, 'Leviticus'),
      (4, 'Numbers'),
      (5, 'Deuteronomy'),
      (6, 'Joshua'),
      (7, 'Judges'),
      (8, 'Ruth'),
      (9, 'Samuel'),
      (10, 'Kings'),
      (11, '1 Chronicles'),
      (12, '2 Chronicles'),
      (13, 'Kufale (Jubilees)'),
      (14, 'Henok (1 Enoch)'),
      (15, 'Ezra and Nehemiah'),
      (16, 'Ezra (2nd) and Ezra Sutuel'),
      (17, 'Tobit'),
      (18, 'Judith'),
      (19, 'Esther'),
      (20, '1 Meqabyan'),
      (21, 'II and III Meqabyan'),
      (22, 'Job'),
      (23, 'Psalms'),
      (24, 'Proverbs'),
      (25, 'Tegsat'),
      (26, 'Wisdom of Solomon'),
      (27, 'Ecclesiastes'),
      (28, 'Song of Solomon'),
      (29, 'Sirach'),
      (30, 'Isaiah'),
      (31, 'Jeremiah'),
      (32, 'Ezekiel'),
      (33, 'Daniel'),
      (34, 'Hosea'),
      (35, 'Amos'),
      (36, 'Micah'),
      (37, 'Joel'),
      (38, 'Obadiah'),
      (39, 'Jonah'),
      (40, 'Nahum'),
      (41, 'Habakkuk'),
      (42, 'Zephaniah'),
      (43, 'Haggai'),
      (44, 'Zechariah'),
      (45, 'Malachi'),
      (46, 'The Josippon'),
      (47, 'Matthew'),
      (48, 'Mark'),
      (49, 'Luke'),
      (50, 'John'),
      (51, 'Acts'),
      (52, 'Romans'),
      (53, '1 Corinthians'),
      (54, '2 Corinthians'),
      (55, 'Galatians'),
      (56, 'Ephesians'),
      (57, 'Philippians'),
      (58, 'Colossians'),
      (59, '1 Thessalonians'),
      (60, '2 Thessalonians'),
      (61, '1 Timothy'),
      (62, '2 Timothy'),
      (63, 'Titus'),
      (64, 'Philemon'),
      (65, 'Hebrews'),
      (66, 'James'),
      (67, '1 Peter'),
      (68, '2 Peter'),
      (69, '1 John'),
      (70, '2 John'),
      (71, '3 John'),
      (72, 'Jude'),
      (73, 'Revelation'),
      (74, 'Mashafa Kidan I'),
      (75, 'Mashafa Kidan II'),
      (76, 'Sirate Tsion'),
      (77, 'Te''ezaz'),
      (78, 'Gitzew'),
      (79, 'Abtilis'),
      (80, 'Didascalia'),
      (81, 'Qalementos')
  )
  select names.book, count(*)::bigint as count
    from public.canon_reads r
    join names on names.n = r.book
   group by names.n, names.book
   order by names.n;
$function$;

revoke all on function public.canon_reads_book_totals() from public;
grant execute on function public.canon_reads_book_totals() to anon, authenticated, service_role;

comment on function public.canon_reads_book_totals() is
  'Public earlier reading log totals by book name and count only. No times, chapters, or dates.';
