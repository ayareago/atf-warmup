-- Lists and items for the to-do app.
-- Every row belongs to one user. RLS limits each user to their own rows.
-- Policies follow Supabase's RLS guide: one policy per operation, to authenticated,
-- (select auth.uid()) for speed, an index on every column a policy uses.

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 500),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index lists_user_id_idx on public.lists using btree (user_id);
create index items_user_id_idx on public.items using btree (user_id);
create index items_list_id_idx on public.items using btree (list_id);

alter table public.lists enable row level security;
alter table public.items enable row level security;

-- Signed-out visitors get nothing. Signed-in users get table access, narrowed by RLS.
revoke all on public.lists, public.items from anon;
grant select, insert, update, delete on public.lists, public.items to authenticated;

create policy "Users can view their own lists"
on public.lists for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can create their own lists"
on public.lists for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy "Users can update their own lists"
on public.lists for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own lists"
on public.lists for delete to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can view their own items"
on public.items for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users can add items to their own lists"
on public.items for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.lists
    where lists.id = list_id and lists.user_id = (select auth.uid())
  )
);

create policy "Users can update their own items"
on public.items for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users can delete their own items"
on public.items for delete to authenticated
using ((select auth.uid()) = user_id);
