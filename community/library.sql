begin;
create table bc_profiles(id uuid primary key default auth.uid() references auth.users on delete cascade, name text not null check(length(name) between 1 and 60));
create table bc_lists(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users on delete cascade, title text not null check(length(title) between 1 and 100), visibility text not null check(visibility in ('public','private')));
create table bc_tracks(id uuid primary key default gen_random_uuid(), owner uuid not null default auth.uid() references auth.users on delete cascade, title text not null check(length(title) between 1 and 120), artist text not null check(length(artist)<=120), listed boolean not null default true, description text not null default '' check(length(description)<=500), score jsonb not null check(jsonb_typeof(score)='object' and length(score::text)<64000), created timestamptz default now());
create table bc_entries(list uuid references bc_lists on delete cascade, track uuid references bc_tracks on delete cascade, added timestamptz default now(), primary key(list,track));
create table bc_feedback(track uuid references bc_tracks on delete cascade, owner uuid default auth.uid() references auth.users on delete cascade, rating int check(rating between 1 and 5), favorite boolean default false, used timestamptz, primary key(track,owner));
create table bc_reports(track uuid references bc_tracks on delete cascade, owner uuid default auth.uid() references auth.users on delete cascade, reason text not null check(length(reason) between 1 and 500), primary key(track,owner));
create table bc_verified(track uuid primary key references bc_tracks on delete cascade);
do $$
declare t text;
begin
foreach t in array array['bc_profiles','bc_lists','bc_tracks','bc_entries','bc_feedback','bc_reports','bc_verified'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from anon,authenticated,public',t);
 execute format('grant select on %I to anon,authenticated',t);
 if t <> 'bc_verified' then execute format('grant insert,delete on %I to authenticated',t); end if;
end loop;
end $$;
grant update(name,id) on bc_profiles to authenticated;
grant update(rating,favorite,used,track,owner) on bc_feedback to authenticated;
create policy browse on bc_profiles for select using(true);
create policy manage on bc_profiles for all using(id=auth.uid());
create policy manage on bc_lists for all using(owner=auth.uid());
create policy browse on bc_lists for select using(visibility='public');
create policy browse on bc_tracks for select using(listed);
create policy manage on bc_tracks for all using(owner=auth.uid());
create policy browse on bc_entries for select using(exists(select from bc_lists where id=list) and exists(select from bc_tracks where id=track));
create policy manage on bc_entries for all using(exists(select from bc_lists where id=list and owner=auth.uid())) with check(exists(select from bc_lists where id=list and owner=auth.uid()) and exists(select from bc_tracks where id=track and listed));
create policy manage on bc_feedback for all using(owner=auth.uid()) with check(owner=auth.uid() and exists(select from bc_tracks where id=track));
create policy submit on bc_reports for insert with check(owner=auth.uid() and exists(select from bc_tracks where id=track));
create policy browse on bc_verified for select using(exists(select from bc_tracks where id=track));
create function bc_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if new.used is not null and (tg_op='INSERT' or new.used is distinct from old.used) then new.used=now(); end if;
 return new;
end $$;
create trigger stamp before insert or update on bc_feedback for each row execute function bc_stamp();
create function bc_stats() returns table(track_id uuid,stars numeric,plays bigint,recent bigint) language sql stable security definer set search_path='' as $$
 select f.track,round(avg(f.rating),1), count(f.used), count(*) filter(where f.used>now()-interval '7 days')
 from public.bc_feedback f join public.bc_tracks t on t.id=f.track where t.listed group by f.track
$$;
grant update(title,artist,description,score) on bc_tracks to authenticated;
create function bc_unverify() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.bc_verified where track=new.id;
 return new;
end $$;
create trigger unverify after update on bc_tracks for each row execute function bc_unverify();
create function bc_link(link_id uuid) returns setof public.bc_tracks language sql stable security definer set search_path='' as $$
 select * from public.bc_tracks where id=link_id
$$;
create index bc_tracks_owner on bc_tracks(owner);
create index bc_lists_owner on bc_lists(owner);
create index bc_entries_track on bc_entries(track);
create index bc_feedback_owner on bc_feedback(owner);
create index bc_reports_owner on bc_reports(owner);
commit;
