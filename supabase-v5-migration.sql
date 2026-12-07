-- ARMS HUB V5 migration. Run once in Supabase SQL Editor.
-- Adds match-linked videos and owner-only edit/delete permissions.
alter table public.match_videos
  add column if not exists match_id uuid references public.arm_matches(id) on delete set null;

-- Training: users can edit and delete only their own logs.
drop policy if exists "Users update own training logs" on public.training_logs;
create policy "Users update own training logs" on public.training_logs
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Recovery: users can edit and delete only their own logs.
drop policy if exists "Users update own recovery logs" on public.recovery_logs;
create policy "Users update own recovery logs" on public.recovery_logs
for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Matches: only the account that recorded a result can edit or delete it.
drop policy if exists "Recorder updates own matches" on public.arm_matches;
create policy "Recorder updates own matches" on public.arm_matches
for update to authenticated using (auth.uid() = recorded_by) with check (auth.uid() = recorded_by);
drop policy if exists "Recorder deletes own matches" on public.arm_matches;
create policy "Recorder deletes own matches" on public.arm_matches
for delete to authenticated using (auth.uid() = recorded_by);

-- Challenges: challenger may edit/cancel only while pending; challenged athlete
-- may still use the existing accepted/rejected response policy.
drop policy if exists "Challenger edits pending challenge" on public.arm_challenges;
create policy "Challenger edits pending challenge" on public.arm_challenges
for update to authenticated using (auth.uid() = challenger_id and status = 'pending')
with check (auth.uid() = challenger_id and status = 'pending');
drop policy if exists "Challenger deletes pending challenge" on public.arm_challenges;
create policy "Challenger deletes pending challenge" on public.arm_challenges
for delete to authenticated using (auth.uid() = challenger_id and status = 'pending');

-- Video uploader may edit only their own caption/metadata.
drop policy if exists "Uploader updates own match videos" on public.match_videos;
create policy "Uploader updates own match videos" on public.match_videos
for update to authenticated using (auth.uid() = uploader_id) with check (auth.uid() = uploader_id);

-- Ensure authenticated users can issue updates/deletes governed by RLS.
grant update, delete on public.training_logs, public.recovery_logs, public.arm_challenges, public.arm_matches to authenticated;
grant update on public.match_videos to authenticated;
