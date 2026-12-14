-- Spoonful: initial schema
-- Two halves that never mix:
--   * social tables (profiles, posts, groups, messages ...) readable according to audience rules
--   * tracker_entries: private health logs, owner-only, stored encrypted by the app
-- Every table has row-level security on. anon gets nothing.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,30}$'),
  name text not null check (char_length(name) between 1 and 80),
  bio text not null default '' check (char_length(bio) <= 400),
  since text not null default '' check (char_length(since) <= 20),
  tags text[] not null default '{}',
  hue int not null default 280 check (hue between 0 and 360),
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  dm_policy text not null default 'followers' check (dm_policy in ('everyone', 'followers', 'nobody')),
  show_streak boolean not null default true,
  streak int not null default 0 check (streak >= 0),
  created_at timestamptz not null default now()
);

-- Private settings and consent records (owner only)
create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  onboarded_at timestamptz,
  consent_collect_at timestamptz,          -- consent to store health logs
  consent_share_at timestamptz,            -- separate consent to share summaries
  default_audience text not null default 'everyone' check (default_audience in ('everyone', 'followers', 'private')),
  large_text boolean not null default false,
  low_energy boolean not null default false,
  email_digest boolean not null default true,
  checkin_reminder boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger user_settings_updated before update on public.user_settings
  for each row execute function public.set_updated_at();

create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('moderator', 'admin'));
$$;

-- New auth user -> profile + settings
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base text;
  h text;
begin
  base := lower(regexp_replace(split_part(coalesce(new.email, 'member'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if char_length(base) < 3 then base := 'member'; end if;
  base := left(base, 22);
  h := base;
  while exists (select 1 from profiles where handle = h) loop
    h := base || '_' || substr(md5(random()::text), 1, 4);
  end loop;
  insert into profiles (id, handle, name, hue)
  values (new.id, h,
          coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), initcap(base)),
          (random() * 360)::int);
  insert into user_settings (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- follows & blocks
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee on public.follows (followee_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks
                 where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;

-- ---------------------------------------------------------------- groups
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name text not null,
  description text not null default '',
  guidelines text[] not null default '{}',
  org_id uuid,                                  -- reserved for clinic / organisation spaces
  member_count int not null default 0,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id);

create or replace function public.group_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update groups set member_count = member_count + 1 where id = new.group_id;
  else
    update groups set member_count = greatest(member_count - 1, 0) where id = old.group_id;
  end if;
  return null;
end $$;
create trigger group_members_count after insert or delete on public.group_members
  for each row execute function public.group_count();

-- ---------------------------------------------------------------- posts
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete set null,
  body text not null check (char_length(body) between 1 and 5000),
  audience text not null default 'everyone' check (audience in ('everyone', 'followers', 'private')),
  content_note text check (content_note is null or char_length(content_note) <= 80),
  card jsonb,                                    -- snapshot of a shared tracker summary
  hidden boolean not null default false,         -- hidden by moderators
  flagged boolean not null default false,        -- caught by automated screening
  created_at timestamptz not null default now()
);
create index posts_created on public.posts (created_at desc);
create index posts_author on public.posts (author_id, created_at desc);
create index posts_group on public.posts (group_id, created_at desc);

create or replace function public.can_see_post(p public.posts) returns boolean
language sql stable security definer set search_path = public as $$
  select
    p.author_id = auth.uid()
    or (
      not p.hidden
      and not is_blocked_between(auth.uid(), p.author_id)
      and (
        p.audience = 'everyone'
        or (p.audience = 'followers'
            and exists (select 1 from follows where follower_id = auth.uid() and followee_id = p.author_id))
      )
    )
    or is_moderator();
$$;

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index comments_post on public.comments (post_id, created_at);

create table public.reactions (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('hug', 'metoo', 'spoon')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, kind)
);

-- ---------------------------------------------------------------- messages
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_conv on public.messages (conversation_id, created_at);

create or replace function public.is_conversation_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_members where conversation_id = c and user_id = auth.uid());
$$;

-- Start (or reuse) a 1:1 conversation, enforcing the other person's DM policy and blocks
create or replace function public.start_conversation(other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  policy text;
  conv uuid;
begin
  if me is null or other is null or me = other then
    raise exception 'invalid conversation';
  end if;
  select c.conversation_id into conv
  from conversation_members c
  join conversation_members d on d.conversation_id = c.conversation_id and d.user_id = other
  where c.user_id = me
  limit 1;
  if conv is not null then return conv; end if;

  if is_blocked_between(me, other) then raise exception 'not allowed'; end if;
  select dm_policy into policy from profiles where id = other;
  if policy = 'nobody'
     or (policy = 'followers' and not exists (select 1 from follows where follower_id = other and followee_id = me)) then
    raise exception 'This member only accepts messages from people they follow';
  end if;

  insert into conversations default values returning id into conv;
  insert into conversation_members (conversation_id, user_id) values (conv, me), (conv, other);
  return conv;
end $$;

create or replace function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update conversations set last_message_at = new.created_at where id = new.conversation_id;
  update conversation_members set last_read_at = new.created_at
    where conversation_id = new.conversation_id and user_id = new.sender_id;
  return null;
end $$;
create trigger messages_touch after insert on public.messages
  for each row execute function public.touch_conversation();

-- ---------------------------------------------------------------- notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('reaction', 'comment', 'follow', 'message', 'event', 'system')),
  post_id uuid references public.posts (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  event_id uuid,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);

create or replace function public.notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target uuid;
begin
  if tg_table_name = 'reactions' then
    select author_id into target from posts where id = new.post_id;
    if target is distinct from new.user_id then
      insert into notifications (user_id, actor_id, kind, post_id) values (target, new.user_id, 'reaction', new.post_id);
    end if;
  elsif tg_table_name = 'comments' then
    select author_id into target from posts where id = new.post_id;
    if target is distinct from new.author_id then
      insert into notifications (user_id, actor_id, kind, post_id) values (target, new.author_id, 'comment', new.post_id);
    end if;
  elsif tg_table_name = 'follows' then
    insert into notifications (user_id, actor_id, kind) values (new.followee_id, new.follower_id, 'follow');
  elsif tg_table_name = 'messages' then
    insert into notifications (user_id, actor_id, kind, conversation_id)
    select user_id, new.sender_id, 'message', new.conversation_id
    from conversation_members where conversation_id = new.conversation_id and user_id <> new.sender_id;
  end if;
  return null;
end $$;
create trigger reactions_notify after insert on public.reactions for each row execute function public.notify();
create trigger comments_notify after insert on public.comments for each row execute function public.notify();
create trigger follows_notify after insert on public.follows for each row execute function public.notify();
create trigger messages_notify after insert on public.messages for each row execute function public.notify();

-- ---------------------------------------------------------------- meetups
create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '',
  format text not null default 'Video',
  starts_at timestamptz not null,
  host_id uuid references public.profiles (id) on delete set null,
  group_id uuid references public.groups (id) on delete set null,
  join_url text,
  created_at timestamptz not null default now()
);
create index events_starts on public.events (starts_at);

create table public.event_rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- ---------------------------------------------------------------- moderation
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 200),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (post_id is not null or comment_id is not null)
);

-- ---------------------------------------------------------------- private health logs
-- data_enc holds AES-256-GCM ciphertext produced by the app (key lives outside the database).
-- No social query ever touches this table; shared summaries are copied into posts.card.
create table public.tracker_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tracker text not null check (tracker ~ '^[a-z]{2,20}$'),
  period_key text not null check (char_length(period_key) <= 40),
  data_enc text not null,
  schema_version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, tracker, period_key)
);
create trigger tracker_entries_updated before update on public.tracker_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- billing (written only by the Stripe webhook with the service role)
create table public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique
);

create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null check (plan in ('free', 'plus', 'care')),
  status text not null,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

-- ================================================================ privileges
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Members can't change their own role
revoke update on public.profiles from authenticated;
grant update (handle, name, bio, since, tags, hue, dm_policy, show_streak, streak) on public.profiles to authenticated;
-- Members can't un-hide or self-flag posts
revoke update on public.posts from authenticated;
grant update (body, content_note) on public.posts to authenticated;
-- Groups, billing: read-only to members
revoke insert, update, delete on public.groups, public.billing_customers, public.subscriptions from authenticated;
revoke insert, update, delete on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.reports from authenticated;
revoke update, delete on public.messages, public.conversations from authenticated;
revoke insert on public.conversations, public.conversation_members from authenticated;
revoke update on public.conversation_members from authenticated;
grant update (last_read_at) on public.conversation_members to authenticated;

grant execute on function public.is_moderator(), public.is_blocked_between(uuid, uuid),
  public.can_see_post(public.posts), public.is_conversation_member(uuid),
  public.start_conversation(uuid) to authenticated;

-- ================================================================ row-level security
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.reports enable row level security;
alter table public.tracker_entries enable row level security;
alter table public.billing_customers enable row level security;
alter table public.subscriptions enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy settings_own on public.user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy follows_read on public.follows for select to authenticated using (true);
create policy follows_insert on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and not public.is_blocked_between(follower_id, followee_id));
create policy follows_delete on public.follows for delete to authenticated using (follower_id = auth.uid());

create policy blocks_own on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy groups_read on public.groups for select to authenticated using (true);

create policy gm_read on public.group_members for select to authenticated using (true);
create policy gm_join on public.group_members for insert to authenticated with check (user_id = auth.uid() and role = 'member');
create policy gm_leave on public.group_members for delete to authenticated using (user_id = auth.uid() or public.is_moderator());

create policy posts_read on public.posts for select to authenticated using (public.can_see_post(posts));
create policy posts_insert on public.posts for insert to authenticated with check (
  author_id = auth.uid()
  and (group_id is null or exists (select 1 from public.group_members m where m.group_id = posts.group_id and m.user_id = auth.uid()))
);
create policy posts_update on public.posts for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy posts_delete on public.posts for delete to authenticated using (author_id = auth.uid() or public.is_moderator());

create policy comments_read on public.comments for select to authenticated using (
  (not hidden or author_id = auth.uid() or public.is_moderator())
  and not public.is_blocked_between(auth.uid(), author_id)
  and exists (select 1 from public.posts p where p.id = comments.post_id)
);
create policy comments_insert on public.comments for insert to authenticated with check (
  author_id = auth.uid() and exists (select 1 from public.posts p where p.id = comments.post_id and p.audience <> 'private')
);
create policy comments_delete on public.comments for delete to authenticated using (author_id = auth.uid() or public.is_moderator());

create policy reactions_read on public.reactions for select to authenticated using (
  exists (select 1 from public.posts p where p.id = reactions.post_id)
);
create policy reactions_insert on public.reactions for insert to authenticated with check (
  user_id = auth.uid() and exists (select 1 from public.posts p where p.id = reactions.post_id)
);
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = auth.uid());

create policy conv_read on public.conversations for select to authenticated using (public.is_conversation_member(id));
create policy cm_read on public.conversation_members for select to authenticated using (public.is_conversation_member(conversation_id));
create policy cm_update on public.conversation_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy msg_read on public.messages for select to authenticated using (public.is_conversation_member(conversation_id));
create policy msg_insert on public.messages for insert to authenticated with check (
  sender_id = auth.uid()
  and public.is_conversation_member(conversation_id)
  and not exists (
    select 1 from public.conversation_members o
    where o.conversation_id = messages.conversation_id and o.user_id <> auth.uid()
      and public.is_blocked_between(auth.uid(), o.user_id)
  )
);

create policy notif_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

create policy events_read on public.events for select to authenticated using (true);
create policy events_write on public.events for all to authenticated using (public.is_moderator()) with check (public.is_moderator());
create policy rsvp_read on public.event_rsvps for select to authenticated using (true);
create policy rsvp_own_insert on public.event_rsvps for insert to authenticated with check (user_id = auth.uid());
create policy rsvp_own_delete on public.event_rsvps for delete to authenticated using (user_id = auth.uid());

create policy reports_insert on public.reports for insert to authenticated with check (reporter_id = auth.uid() and status = 'open');
create policy reports_mod_read on public.reports for select to authenticated using (public.is_moderator() or reporter_id = auth.uid());

-- Health logs: owner only, every operation
create policy tracker_own on public.tracker_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy billing_own on public.billing_customers for select to authenticated using (user_id = auth.uid());
create policy subs_own on public.subscriptions for select to authenticated using (user_id = auth.uid());

-- Moderator actions go through definer functions so members can't flip these columns
create or replace function public.moderate_post(p uuid, hide boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_moderator() then raise exception 'not allowed'; end if;
  update posts set hidden = hide where id = p;
end $$;

create or replace function public.resolve_report(r uuid, outcome text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_moderator() then raise exception 'not allowed'; end if;
  if outcome not in ('actioned', 'dismissed') then raise exception 'bad outcome'; end if;
  update reports set status = outcome, resolved_by = auth.uid() where id = r;
end $$;
grant execute on function public.moderate_post(uuid, boolean), public.resolve_report(uuid, text) to authenticated;

-- ================================================================ realtime
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages, public.notifications;
  end if;
end $$;
