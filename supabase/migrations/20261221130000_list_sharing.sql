-- Sharing a list: the owner invites someone by email, the invite waits in that person's app,
-- and they accept or decline. Two roles: the owner (lists.user_id) and editors (list_members).
-- Design and sources: research/sharing-design-2026-12-20.md (local).
--
-- Only adds. Every existing policy stays, and Postgres combines policies of one kind with "or",
-- so the app already live keeps behaving exactly as before until its API changes.

-- People a list is shared with. The owner isn't a row here: the owner is lists.user_id.
create table public.list_members (
  list_id uuid not null references public.lists (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'editor' check (role in ('editor')),
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
-- The primary key indexes list_id only; policies also look members up by user_id.
create index list_members_user_id_idx on public.list_members using btree (user_id);

-- Invites keep their history (accepted, declined, cancelled) so limits count every invite sent.
create table public.list_invites (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  role text not null default 'editor' check (role in ('editor')),
  invited_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  responded_at timestamptz
);
create unique index list_invites_one_pending_idx
  on public.list_invites (list_id, email) where status = 'pending';
create index list_invites_email_idx on public.list_invites using btree (email);
create index list_invites_invited_by_created_at_idx
  on public.list_invites using btree (invited_by, created_at);

alter table public.list_members enable row level security;
alter table public.list_invites enable row level security;

-- Supabase hands new tables to every role; take that back and grant only what's used.
-- Nobody can add a member directly: joining only happens through private.accept_invite.
revoke all on public.list_members, public.list_invites from anon, authenticated;
grant select, delete on public.list_members to authenticated;
grant select, insert on public.list_invites to authenticated;
grant update (status, responded_at) on public.list_invites to authenticated;

-- ---------------------------------------------------------------------------------------
-- Who may do what. Security definer functions in the private schema (not exposed by the
-- Data API, search_path pinned), as Supabase's RLS guide prescribes. Reading membership as
-- the function owner also breaks the policy loop lists <-> list_members the guide warns about.
-- ---------------------------------------------------------------------------------------
grant usage on schema private to authenticated;

create or replace function private.my_email()
returns text language sql stable security definer set search_path = ''
as $$ select lower(email) from auth.users where id = (select auth.uid()) $$;

create or replace function private.owned_list_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select id from public.lists where user_id = (select auth.uid()) $$;

create or replace function private.member_list_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select list_id from public.list_members where user_id = (select auth.uid()) $$;

create or replace function private.accessible_list_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select id from public.lists where user_id = (select auth.uid())
  union all
  select list_id from public.list_members where user_id = (select auth.uid())
$$;

-- 'owner', 'editor', or null when the signed-in user has no access to the list.
create or replace function private.list_role(p_list uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when exists (select 1 from public.lists where id = p_list and user_id = (select auth.uid()))
      then 'owner'
    when exists (
      select 1 from public.list_members where list_id = p_list and user_id = (select auth.uid())
    ) then 'editor'
  end
$$;

-- A person's display name. Internal: only the functions below call it.
create or replace function private.display_name(p_user uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce(
    nullif(trim(raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(raw_user_meta_data ->> 'name'), ''),
    split_part(email, '@', 1),
    'Someone'
  )
  from auth.users where id = p_user
$$;

-- Everyone in a list, for people who are in it. Emails are shown to the owner only
-- (and your own to you); editors see names.
create or replace function private.list_people(p_list uuid)
returns table (user_id uuid, name text, email text, role text, is_me boolean)
language sql stable security definer set search_path = ''
as $$
  with me as (select private.list_role(p_list) as role, (select auth.uid()) as id),
  people as (
    select l.user_id, 'owner'::text as role, l.created_at as since
    from public.lists l where l.id = p_list
    union all
    select m.user_id, m.role, m.created_at from public.list_members m where m.list_id = p_list
  )
  select p.user_id,
         private.display_name(p.user_id),
         case when me.role = 'owner' or p.user_id = me.id then u.email end,
         p.role,
         p.user_id = me.id
  from people p
  join auth.users u on u.id = p.user_id
  cross join me
  where me.role is not null
  order by p.role desc, p.since
$$;

-- The owner's name, for lists shared with you.
create or replace function private.list_owner_name(p_list uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select private.display_name(l.user_id) from public.lists l
  where l.id = p_list and private.list_role(p_list) is not null
$$;

-- Invites waiting for the signed-in user, matched on their sign-in email on the server.
create or replace function private.my_invites()
returns table (id uuid, list_id uuid, list_name text, invited_by_name text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select i.id, i.list_id, l.name, private.display_name(i.invited_by), i.created_at
  from public.list_invites i
  join public.lists l on l.id = i.list_id
  where i.email = private.my_email() and i.status = 'pending' and i.expires_at > now()
  order by i.created_at desc
$$;

-- Accepting is the only way into a list: the invite must be pending, unexpired and sent to
-- the signed-in user's own email. Returns the list id, or null if there's no such invite.
create or replace function private.accept_invite(p_invite uuid)
returns uuid language plpgsql volatile security definer set search_path = ''
as $$
declare
  inv public.list_invites;
begin
  update public.list_invites
  set status = 'accepted', responded_at = now()
  where id = p_invite and status = 'pending' and expires_at > now()
    and email = private.my_email()
  returning * into inv;
  if inv.id is null then
    return null;
  end if;
  insert into public.list_members (list_id, user_id, role, added_by)
  select inv.list_id, (select auth.uid()), inv.role, inv.invited_by
  where not exists (
    select 1 from public.lists where id = inv.list_id and user_id = (select auth.uid())
  )
  on conflict do nothing;
  return inv.list_id;
end;
$$;

revoke execute on function
  private.my_email(), private.owned_list_ids(), private.member_list_ids(),
  private.accessible_list_ids(), private.list_role(uuid), private.display_name(uuid),
  private.list_people(uuid), private.list_owner_name(uuid), private.my_invites(),
  private.accept_invite(uuid)
from public;
grant execute on function
  private.my_email(), private.owned_list_ids(), private.member_list_ids(),
  private.accessible_list_ids(), private.list_role(uuid), private.list_people(uuid),
  private.list_owner_name(uuid), private.my_invites(), private.accept_invite(uuid)
to authenticated;

-- ---------------------------------------------------------------------------------------
-- Policies (added alongside the existing ones)
-- ---------------------------------------------------------------------------------------

-- Editors can see a shared list. Renaming and deleting stay owner-only (existing policies).
create policy "People in a shared list can view it"
on public.lists for select to authenticated
using (id in (select private.member_list_ids()));

-- Everyone in a list works on all of its items, whoever added them.
create policy "People in a list can view its items"
on public.items for select to authenticated
using (list_id in (select private.accessible_list_ids()));

create policy "People in a list can add items to it"
on public.items for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and list_id in (select private.accessible_list_ids())
);

create policy "People in a list can update its items"
on public.items for update to authenticated
using (list_id in (select private.accessible_list_ids()))
with check (list_id in (select private.accessible_list_ids()));

create policy "People in a list can delete its items"
on public.items for delete to authenticated
using (list_id in (select private.accessible_list_ids()));

create policy "People in a list can see who else is in it"
on public.list_members for select to authenticated
using (
  user_id = (select auth.uid())
  or list_id in (select private.accessible_list_ids())
);

-- You can leave; the owner can remove anyone.
create policy "Members can leave and owners can remove people"
on public.list_members for delete to authenticated
using (
  user_id = (select auth.uid())
  or list_id in (select private.owned_list_ids())
);

create policy "Owners see their lists' invites and people see invites to them"
on public.list_invites for select to authenticated
using (
  list_id in (select private.owned_list_ids())
  -- Any status: an update must leave the row visible to the person making it.
  or email = (select private.my_email())
);

create policy "Owners can invite people to their lists"
on public.list_invites for insert to authenticated
with check (
  invited_by = (select auth.uid())
  and status = 'pending'
  and list_id in (select private.owned_list_ids())
);

-- The owner can cancel a pending invite; the invitee can decline it.
create policy "Owners cancel and invitees decline pending invites"
on public.list_invites for update to authenticated
using (
  status = 'pending'
  and (
    list_id in (select private.owned_list_ids())
    or email = (select private.my_email())
  )
)
with check (
  (status = 'cancelled' and list_id in (select private.owned_list_ids()))
  or (status = 'declined' and email = (select private.my_email()))
);

-- ---------------------------------------------------------------------------------------
-- Limits on invites: stops invite spam and the database filling up.
-- 54000 = a cap (API answers 409), 53400 = too many too fast (API answers 429).
-- ---------------------------------------------------------------------------------------
create or replace function private.enforce_invite_limits()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.list_members where list_id = new.list_id)
     + (select count(*) from public.list_invites
        where list_id = new.list_id and status = 'pending' and expires_at > now()) >= 20 then
    raise exception 'A list can be shared with up to 20 people.' using errcode = '54000';
  end if;
  if (
    select count(*) from public.list_invites
    where invited_by = new.invited_by and created_at > now() - interval '1 day'
  ) >= 30 then
    raise exception 'That''s a lot of invites for one day. Try again tomorrow.'
      using errcode = '53400';
  end if;
  if (
    select count(*) from public.list_invites
    where list_id = new.list_id and email = new.email and created_at > now() - interval '7 days'
  ) >= 3 then
    raise exception 'You''ve invited this person a few times this week. Try again later.'
      using errcode = '53400';
  end if;
  return new;
end;
$$;

revoke execute on function private.enforce_invite_limits() from public;

create trigger list_invites_limits before insert on public.list_invites
for each row execute function private.enforce_invite_limits();
