\set ON_ERROR_STOP on
-- Users
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','maya@example.com','{"name":"Maya"}'),
 ('00000000-0000-0000-0000-00000000000b','dev@example.com','{}'),
 ('00000000-0000-0000-0000-00000000000c','mod@example.com','{}');
update profiles set role='moderator' where id='00000000-0000-0000-0000-00000000000c';
select handle, name from profiles order by handle;

-- helper to act as a user
create or replace function pg_temp.act(u text) returns void language plpgsql as $$ begin perform set_config('request.jwt.claim.sub', u, false); execute 'set role authenticated'; end $$;

-- A: writes a health entry, posts publicly, posts to followers, posts privately
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
insert into tracker_entries (user_id, tracker, period_key, data_enc) values (auth.uid(), 'checkin', '2026-12-13', 'cipher');
insert into posts (author_id, body) values (auth.uid(), 'public post');
insert into posts (author_id, body, audience) values (auth.uid(), 'followers post', 'followers');
insert into posts (author_id, body, audience) values (auth.uid(), 'private post', 'private');
insert into group_members (group_id, user_id) select id, auth.uid() from groups where slug='pacing';
insert into posts (author_id, body, group_id) select auth.uid(), 'group post', id from groups where slug='pacing';
reset role;

-- B: cannot see A's health data, sees only public posts
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if (select count(*) from tracker_entries) <> 0 then raise exception 'FAIL: B sees A health data'; end if;
  if (select count(*) from posts) <> 2 then raise exception 'FAIL: B should see 2 posts, saw %', (select count(*) from posts); end if;
end $$;
-- B cannot post into a group they have not joined
do $$ begin
  begin insert into posts (author_id, body, group_id) select auth.uid(), 'x', id from groups where slug='pacing'; raise exception 'FAIL: non-member group post';
  exception when insufficient_privilege then null; end;
end $$;
-- B cannot raise own role or hide posts
do $$ begin
  begin update profiles set role='admin' where id=auth.uid(); raise exception 'FAIL: role escalation';
  exception when insufficient_privilege then null; end;
end $$;
-- B cannot write health data for A
do $$ begin
  begin insert into tracker_entries (user_id, tracker, period_key, data_enc) values ('00000000-0000-0000-0000-00000000000a','checkin','x','y'); raise exception 'FAIL: cross-user health write';
  exception when insufficient_privilege then null; end;
end $$;
-- B follows A -> sees followers post; reacts and comments -> A notified
insert into follows (follower_id, followee_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000a');
do $$ begin if (select count(*) from posts) <> 3 then raise exception 'FAIL: follower should see 3'; end if; end $$;
insert into reactions (post_id, user_id, kind) select id, auth.uid(), 'hug' from posts where body='public post';
insert into comments (post_id, author_id, body) select id, auth.uid(), 'sending love' from posts where body='public post';
-- B DMs A: A's policy is followers-only and A does not follow B -> refused
do $$ begin
  begin perform start_conversation('00000000-0000-0000-0000-00000000000a'); raise exception 'FAIL: dm policy';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
end $$;
-- B reports the post
insert into reports (reporter_id, post_id, reason) select auth.uid(), id, 'test' from posts where body='public post';
reset role;

-- A follows B back, then B can DM
select pg_temp.act('00000000-0000-0000-0000-00000000000a');
do $$ begin if (select count(*) from notifications) <> 3 then raise exception 'FAIL: A should have 3 notifications, has %', (select count(*) from notifications); end if; end $$;
insert into follows (follower_id, followee_id) values (auth.uid(), '00000000-0000-0000-0000-00000000000b');
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
select start_conversation('00000000-0000-0000-0000-00000000000a') is not null as conv_ok;
insert into messages (conversation_id, sender_id, body) select conversation_id, auth.uid(), 'hi' from conversation_members where user_id=auth.uid();
do $$ begin if (select count(*) from reports) <> 1 then raise exception 'FAIL: reporter sees own report'; end if; end $$;
reset role;

-- moderator sees reports, hides the post
select pg_temp.act('00000000-0000-0000-0000-00000000000c');
do $$ begin if (select count(*) from reports) <> 1 then raise exception 'FAIL: mod reports'; end if;
  if (select count(*) from tracker_entries) <> 0 then raise exception 'FAIL: mod sees health data'; end if; end $$;
select moderate_post(id, true) from posts where body='public post';
reset role;
select pg_temp.act('00000000-0000-0000-0000-00000000000b');
do $$ begin if exists (select 1 from posts where body='public post') then raise exception 'FAIL: hidden post visible'; end if; end $$;
reset role;

-- anon sees nothing
set role anon;
do $$ begin begin perform count(*) from posts; raise exception 'FAIL: anon read';
  exception when insufficient_privilege then null; end; end $$;
reset role;
select 'ALL RLS TESTS PASSED' as result;
