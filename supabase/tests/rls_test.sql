-- Three people: A and B pair up, C is a stranger. Each block fails loudly if a rule is broken.
\set ON_ERROR_STOP on
insert into auth.users values
  ('aaaaaaaa-0000-0000-0000-000000000001'), ('bbbbbbbb-0000-0000-0000-000000000002'), ('cccccccc-0000-0000-0000-000000000003');
create table public.t_ctx (code text, couple uuid, place uuid);
insert into public.t_ctx default values;
grant all on public.t_ctx to authenticated;
alter table public.t_ctx disable row level security;

create function public.t_fails(sql text, expected text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if sqlerrm like '%' || expected || '%' then return; end if;
    raise exception 'expected "%" but got "%" for: %', expected, sqlerrm, sql;
  end;
  raise exception 'expected failure "%" but it succeeded: %', expected, sql;
end $$;
grant execute on function public.t_fails(text, text) to authenticated, anon;

set role authenticated;

-- A starts a couple
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
update t_ctx set code = create_couple();
update t_ctx set couple = my_couple_id();
select t_fails('select create_couple()', 'already_paired');
do $$ begin assert (select count(*) from couples) = 1, 'A sees own couple'; end $$;

-- C cannot see anything, cannot guess, cannot write into A's couple
set request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000003';
do $$ begin
  assert (select count(*) from couples) = 0, 'stranger sees no couples';
  assert (select count(*) from couple_members) = 0, 'stranger sees no members';
end $$;
select t_fails('select join_couple(''NOPE'')', 'invalid_code');
select t_fails(format('insert into places (couple_id, category, name) values (%L, ''food'', ''x'')', (select couple from t_ctx)), 'row-level security');
select t_fails(format('insert into couple_members values (%L, auth.uid())', (select couple from t_ctx)), 'permission denied');

-- B joins with the code (lower case and padded on purpose)
set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002';
select join_couple('  ' || lower((select code from t_ctx)) || ' ');
select t_fails(format('select join_couple(%L)', (select code from t_ctx)), 'already_paired');

-- C cannot join a full couple
set request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000003';
select t_fails(format('select join_couple(%L)', (select code from t_ctx)), 'couple_full');

-- A adds a place and a photo; B sees and edits them; C sees nothing
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
with p as (insert into places (couple_id, category, name, lat, lng) values ((select couple from t_ctx), 'trip', 'place', 31.4, 35.3) returning id)
update t_ctx set place = (select id from p);
insert into place_photos (place_id, couple_id, storage_path) select place, couple, couple || '/' || place || '/1.jpg' from t_ctx;
insert into profiles (id, display_name) values (auth.uid(), 'A');
select t_fails('insert into places (couple_id, category, name, lat) values ((select couple from t_ctx), ''trip'', ''half'', 1)', 'check constraint');
select t_fails('insert into places (couple_id, category, name, maps_url) values ((select couple from t_ctx), ''trip'', ''bad'', ''javascript:alert(1)'')', 'check constraint');

set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002';
update places set done = true, rating = 5 where id = (select place from t_ctx);
do $$ begin
  assert (select count(*) from places where done and rating = 5) = 1, 'partner edits the place';
  assert (select count(*) from place_photos) = 1, 'partner sees the photo';
  assert (select count(*) from profiles) = 1, 'partner sees the other profile';
  assert (select count(*) from couple_members) = 2, 'both members listed';
end $$;
select t_fails('insert into profiles (id) values (''aaaaaaaa-0000-0000-0000-000000000001'')', 'row-level security');

set request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000003';
update places set name = 'hacked';
delete from place_photos;
do $$ begin
  assert (select count(*) from places) = 0, 'stranger sees no places';
  assert (select count(*) from place_photos) = 0, 'stranger sees no photos';
  assert (select count(*) from profiles) = 0, 'stranger sees no profiles';
end $$;
-- C in a couple of their own still cannot attach a photo to A and B's place
select create_couple();
select t_fails(format('insert into place_photos (place_id, couple_id, storage_path) values (%L, my_couple_id(), ''x'')', (select place from t_ctx)), 'row-level security');

-- signed out: nothing
reset role; set role anon; set request.jwt.claim.sub = '';
do $$ begin assert (select count(*) from places) = 0, 'anon sees no places'; end $$;
select t_fails('select create_couple()', 'permission denied');

reset role;
do $$ begin
  assert (select name from places limit 1) = 'place', 'stranger update changed nothing';
  assert (select count(*) from place_photos) = 1, 'stranger delete removed nothing';
  assert (select count(*) from couple_members) = 3, 'A, B and C-alone';
end $$;
select 'RLS tests passed' as result;
