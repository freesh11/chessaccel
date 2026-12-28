-- Run once in the Supabase project that holds the saved progress.
-- One row per login. Nobody can read or write a row that is not their own, and visitors who are not signed in get nothing.
create table public.progress (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  rev integer not null default 1,
  data jsonb not null check (octet_length(data::text) < 2000000)
);
alter table public.progress enable row level security;
revoke all on table public.progress from anon, authenticated;
grant select, insert, update on table public.progress to authenticated;
create policy "own row: read" on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "own row: add" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own row: change" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
