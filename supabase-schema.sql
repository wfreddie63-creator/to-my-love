-- 在 Supabase SQL Editor 中完整执行。
create extension if not exists pgcrypto;

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.couple_members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(couple_id,user_id),
  unique(user_id)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null check(char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);
create table if not exists public.moods (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  mood text not null,
  note text default '',
  created_at timestamptz not null default now()
);
create table if not exists public.love_letters (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null check(char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null,
  caption text default '',
  created_at timestamptz not null default now()
);

create or replace function public.is_couple_member(cid uuid)
returns boolean language sql security definer stable set search_path=public
as $$ select exists(select 1 from public.couple_members where couple_id=cid and user_id=auth.uid()); $$;

create or replace function public.join_couple(invite text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare cid uuid;
begin
 if auth.uid() is null then raise exception '请先登录'; end if;
 select id into cid from public.couples where invite_code=upper(trim(invite));
 if cid is null then raise exception '邀请码无效'; end if;
 if exists(select 1 from public.couple_members where user_id=auth.uid()) then raise exception '你的账号已经加入一个恋爱空间'; end if;
 if (select count(*) from public.couple_members where couple_id=cid)>=2 then raise exception '这个空间已经有两位成员'; end if;
 insert into public.couple_members(couple_id,user_id) values(cid,auth.uid());
 return cid;
end; $$;
revoke all on function public.join_couple(text) from public;
grant execute on function public.join_couple(text) to authenticated;

alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.messages enable row level security;
alter table public.moods enable row level security;
alter table public.love_letters enable row level security;
alter table public.photos enable row level security;

create policy "creator creates couple" on public.couples for insert to authenticated with check(created_by=auth.uid());
create policy "members read couple" on public.couples for select to authenticated using(public.is_couple_member(id));
create policy "members read membership" on public.couple_members for select to authenticated using(public.is_couple_member(couple_id) or user_id=auth.uid());
create policy "users create own membership" on public.couple_members for insert to authenticated with check(user_id=auth.uid() and (select created_by from public.couples where id=couple_id)=auth.uid());
-- Joining is performed through the SECURITY DEFINER RPC above.
create policy "members read messages" on public.messages for select to authenticated using(public.is_couple_member(couple_id));
create policy "members send messages" on public.messages for insert to authenticated with check(public.is_couple_member(couple_id) and sender_id=auth.uid());
create policy "members read moods" on public.moods for select to authenticated using(public.is_couple_member(couple_id));
create policy "members add moods" on public.moods for insert to authenticated with check(public.is_couple_member(couple_id) and user_id=auth.uid());
create policy "members read letters" on public.love_letters for select to authenticated using(public.is_couple_member(couple_id));
create policy "members add letters" on public.love_letters for insert to authenticated with check(public.is_couple_member(couple_id) and sender_id=auth.uid());
create policy "members read photos" on public.photos for select to authenticated using(public.is_couple_member(couple_id));
create policy "members add photos" on public.photos for insert to authenticated with check(public.is_couple_member(couple_id) and user_id=auth.uid());

-- Storage: create a PRIVATE bucket named couple-photos in Dashboard, then add these policies.
create policy "couple members upload photos" on storage.objects for insert to authenticated
with check(bucket_id='couple-photos' and public.is_couple_member(((storage.foldername(name))[1])::uuid));
create policy "couple members read photos" on storage.objects for select to authenticated
using(bucket_id='couple-photos' and public.is_couple_member(((storage.foldername(name))[1])::uuid));

-- Enable Realtime for messages in Dashboard > Database > Publications, or run:
alter publication supabase_realtime add table public.messages;
