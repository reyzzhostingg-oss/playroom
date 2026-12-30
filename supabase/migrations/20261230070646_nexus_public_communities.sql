create table if not exists public.nexus_communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 3 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '' check (char_length(description) <= 280),
  avatar_url text,
  is_public boolean not null default true,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.nexus_community_members (
  community_id uuid not null references public.nexus_communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','moderator','member')),
  joined_at timestamptz not null default now(),
  primary key (community_id,user_id)
);

create table if not exists public.nexus_community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.nexus_communities(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists nexus_communities_created_at_idx on public.nexus_communities(created_at desc);
create index if not exists nexus_community_members_user_idx on public.nexus_community_members(user_id,joined_at desc);
create index if not exists nexus_community_posts_feed_idx on public.nexus_community_posts(community_id,created_at desc);
create index if not exists nexus_community_posts_author_idx on public.nexus_community_posts(author_id,created_at desc);

alter table public.nexus_communities enable row level security;
alter table public.nexus_community_members enable row level security;
alter table public.nexus_community_posts enable row level security;

revoke all on public.nexus_communities from anon,authenticated;
revoke all on public.nexus_community_members from anon,authenticated;
revoke all on public.nexus_community_posts from anon,authenticated;
grant select on public.nexus_communities to authenticated;
grant select on public.nexus_community_members to authenticated;
grant select,insert,update,delete on public.nexus_community_posts to authenticated;

drop policy if exists "nexus communities public read" on public.nexus_communities;
create policy "nexus communities public read" on public.nexus_communities
for select to authenticated using (is_public = true);

drop policy if exists "nexus community members read own" on public.nexus_community_members;
create policy "nexus community members read own" on public.nexus_community_members
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "nexus community posts public read" on public.nexus_community_posts;
create policy "nexus community posts public read" on public.nexus_community_posts
for select to authenticated using (
  exists (select 1 from public.nexus_communities c where c.id = community_id and c.is_public = true)
);

drop policy if exists "nexus community posts members create" on public.nexus_community_posts;
create policy "nexus community posts members create" on public.nexus_community_posts
for insert to authenticated with check (
  author_id = (select auth.uid())
  and exists (select 1 from public.nexus_community_members m
    where m.community_id = nexus_community_posts.community_id
      and m.user_id = (select auth.uid()))
);

drop policy if exists "nexus community posts author update" on public.nexus_community_posts;
create policy "nexus community posts author update" on public.nexus_community_posts
for update to authenticated using (author_id = (select auth.uid()))
with check (
  author_id = (select auth.uid())
  and exists (select 1 from public.nexus_community_members m
    where m.community_id = nexus_community_posts.community_id
      and m.user_id = (select auth.uid()))
);

drop policy if exists "nexus community posts author or moderator delete" on public.nexus_community_posts;
create policy "nexus community posts author or moderator delete" on public.nexus_community_posts
for delete to authenticated using (
  author_id = (select auth.uid())
  or exists (select 1 from public.nexus_community_members m
    where m.community_id = nexus_community_posts.community_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner','moderator'))
);

create or replace function public.nexus_create_community(p_name text,p_slug text,p_description text default '')
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_community public.nexus_communities%rowtype;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  if char_length(btrim(coalesce(p_name,''))) not between 3 and 60 then raise exception 'INVALID_NAME'; end if;
  if coalesce(p_slug,'') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug)>70 then raise exception 'INVALID_SLUG'; end if;
  if char_length(coalesce(p_description,''))>280 then raise exception 'DESCRIPTION_TOO_LONG'; end if;
  insert into public.nexus_communities(name,slug,description,is_public,created_by)
  values(btrim(p_name),p_slug,btrim(coalesce(p_description,'')),true,v_user_id)
  returning * into v_community;
  insert into public.nexus_community_members(community_id,user_id,role)
  values(v_community.id,v_user_id,'owner');
  return jsonb_build_object('id',v_community.id,'name',v_community.name,'slug',v_community.slug,
    'description',v_community.description,'created_at',v_community.created_at);
end;
$$;

create or replace function public.nexus_join_community(p_community_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_rows integer := 0;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  if not exists(select 1 from public.nexus_communities c where c.id=p_community_id and c.is_public=true)
    then raise exception 'COMMUNITY_NOT_FOUND'; end if;
  insert into public.nexus_community_members(community_id,user_id,role)
  values(p_community_id,v_user_id,'member') on conflict(community_id,user_id) do nothing;
  get diagnostics v_rows = row_count;
  return jsonb_build_object('success',true,'joined',v_rows=1);
end;
$$;

create or replace function public.nexus_leave_community(p_community_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_rows integer := 0;
begin
  if v_user_id is null then raise exception 'UNAUTHORIZED'; end if;
  delete from public.nexus_community_members
  where community_id=p_community_id and user_id=v_user_id and role='member';
  get diagnostics v_rows = row_count;
  return jsonb_build_object('success',v_rows=1,'left',v_rows=1);
end;
$$;

revoke all on function public.nexus_create_community(text,text,text) from public,anon;
revoke all on function public.nexus_join_community(uuid) from public,anon;
revoke all on function public.nexus_leave_community(uuid) from public,anon;
grant execute on function public.nexus_create_community(text,text,text) to authenticated;
grant execute on function public.nexus_join_community(uuid) to authenticated;
grant execute on function public.nexus_leave_community(uuid) to authenticated;
