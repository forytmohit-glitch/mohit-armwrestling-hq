-- ARMS HUB V6: allow the original challenger to delete their own challenge,
-- regardless of whether it is pending, accepted, or rejected.
-- Run this once in Supabase SQL Editor.

drop policy if exists "Challenger deletes pending challenge" on public.arm_challenges;
drop policy if exists "Challenger deletes own challenge" on public.arm_challenges;

create policy "Challenger deletes own challenge"
on public.arm_challenges
for delete
to authenticated
using (auth.uid() = challenger_id);

grant delete on public.arm_challenges to authenticated;
