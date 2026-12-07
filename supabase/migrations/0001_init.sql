-- Couples, their places and memories. Every row belongs to one couple, and
-- row-level security lets only that couple's two members read or write it.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60)
);

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- unique (user_id): a person belongs to one couple at a time.
create table public.couple_members (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  category text not null check (category in ('food', 'trip', 'park', 'attraction', 'other')),
  name text not null check (char_length(name) between 1 and 80),
  area text not null default '' check (char_length(area) <= 60),
  note text not null default '' check (char_length(note) <= 300),
  lat double precision check (lat between -85 and 85),
  lng double precision check (lng between -180 and 180),
  maps_url text not null default '' check (maps_url = '' or maps_url like 'https://%'),
  done boolean not null default false,
  visited_at timestamptz,
  rating smallint not null default 0 check (rating between 0 and 5),
  memory_text text not null default '' check (char_length(memory_text) <= 4000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);
create index places_couple_idx on public.places (couple_id);

create table public.place_photos (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  storage_path text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index place_photos_place_idx on public.place_photos (place_id);

-- The caller's couple. Security definer so policies can use it without
-- re-entering the policies on couple_members.
create function public.my_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from public.couple_members where user_id = auth.uid()
$$;

alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.places enable row level security;
alter table public.place_photos enable row level security;

-- Profiles: mine and my partner's are readable; only mine is writable.
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or id in (select user_id from public.couple_members where couple_id = public.my_couple_id()));
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Couples and membership: readable by members, changed only through the functions below.
create policy couples_read on public.couples for select to authenticated using (id = public.my_couple_id());
create policy members_read on public.couple_members for select to authenticated using (couple_id = public.my_couple_id());

create policy places_all on public.places for all to authenticated
  using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());

-- A photo row must also point at a place of the same couple.
create policy photos_all on public.place_photos for all to authenticated
  using (couple_id = public.my_couple_id())
  with check (couple_id = public.my_couple_id()
              and exists (select 1 from public.places p where p.id = place_id and p.couple_id = public.my_couple_id()));

-- Start a couple: returns the invite code to hand to the partner.
create function public.create_couple() returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  code text;
  new_id uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from couple_members where user_id = me) then raise exception 'already_paired'; end if;
  loop
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    begin
      insert into couples (invite_code, created_by) values (code, me) returning id into new_id;
      exit;
    exception when unique_violation then
      -- the code collided with an existing one: draw again
    end;
  end loop;
  insert into couple_members (couple_id, user_id) values (new_id, me);
  return code;
end $$;

-- Join with an invite code. The row lock makes two simultaneous joins queue,
-- so a couple can never end up with three members.
create function public.join_couple(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  target uuid;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from couple_members where user_id = me) then raise exception 'already_paired'; end if;
  select id into target from couples where invite_code = upper(trim(code)) for update;
  if target is null then raise exception 'invalid_code'; end if;
  if (select count(*) from couple_members where couple_id = target) >= 2 then raise exception 'couple_full'; end if;
  insert into couple_members (couple_id, user_id) values (target, me);
  return target;
end $$;

revoke all on function public.my_couple_id(), public.create_couple(), public.join_couple(text) from public, anon;
grant execute on function public.my_couple_id(), public.create_couple(), public.join_couple(text) to authenticated;
revoke insert, update, delete on public.couples, public.couple_members from anon, authenticated;
