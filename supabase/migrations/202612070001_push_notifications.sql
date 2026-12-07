-- ARMS HUB push notifications: device tokens + in-app notification inbox.
-- Apply this migration in Supabase SQL Editor.

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  platform text not null default 'android' check (platform in ('android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.push_tokens enable row level security;
drop policy if exists "Users manage their own push tokens" on public.push_tokens;
create policy "Users manage their own push tokens"
on public.push_tokens for all to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  notification_type text not null,
  title text not null,
  body text not null,
  related_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_recipient_created_idx
on public.notifications(recipient_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "Users read their notifications" on public.notifications;
create policy "Users read their notifications"
on public.notifications for select to authenticated
using (auth.uid() = recipient_id);
drop policy if exists "Users mark their notifications read" on public.notifications;
create policy "Users mark their notifications read"
on public.notifications for update to authenticated
using (auth.uid() = recipient_id)
with check (auth.uid() = recipient_id);

create or replace function public.arms_hub_challenge_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_name text;
begin
  if tg_op = 'INSERT' then
    select coalesce(display_name, 'An athlete') into actor_name
    from public.profiles where id = new.challenger_id;

    insert into public.notifications(recipient_id, actor_id, notification_type, title, body, related_id)
    values (
      new.challenged_id,
      new.challenger_id,
      'challenge_received',
      'New armwrestling challenge',
      coalesce(actor_name, 'An athlete') || ' challenged you.',
      new.id
    );
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is distinct from new.status
     and new.status in ('accepted', 'rejected') then
    select coalesce(display_name, 'The athlete') into actor_name
    from public.profiles where id = new.challenged_id;

    insert into public.notifications(recipient_id, actor_id, notification_type, title, body, related_id)
    values (
      new.challenger_id,
      new.challenged_id,
      'challenge_' || new.status,
      case when new.status = 'accepted' then 'Challenge accepted' else 'Challenge rejected' end,
      coalesce(actor_name, 'The athlete') ||
        case when new.status = 'accepted' then ' accepted your challenge.' else ' rejected your challenge.' end,
      new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists arms_hub_challenge_insert_notification on public.arm_challenges;
create trigger arms_hub_challenge_insert_notification
after insert on public.arm_challenges
for each row execute function public.arms_hub_challenge_notification();

drop trigger if exists arms_hub_challenge_status_notification on public.arm_challenges;
create trigger arms_hub_challenge_status_notification
after update of status on public.arm_challenges
for each row execute function public.arms_hub_challenge_notification();

-- Push delivery is sent by the Supabase Database Webhook on public.notifications INSERT.
-- Configure it to call /functions/v1/send-push with x-push-hook-secret.
