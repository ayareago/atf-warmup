-- Security fixes from the 20 Dec 2026 attack run.
-- Safe for the app already live: it only ever changes the columns granted below.

-- 1. Who owns a row, and which list an item is in, can't change after it's made.
--    Before this, a signed-in user could move their own item into someone else's list
--    by calling Supabase's Data API directly. Column grants close that for every route.
revoke update on public.lists, public.items from authenticated;
grant update (name) on public.lists to authenticated;
grant update (text, done, due_date, position) on public.items to authenticated;

-- A second lock on the same thing: an updated item must still sit in one of the user's lists.
drop policy "Users can update their own items" on public.items;
create policy "Users can update their own items"
on public.items for update to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.lists
    where lists.id = list_id and lists.user_id = (select auth.uid())
  )
);

-- 2. Caps and rate limits, so no one can fill the free database.
--    They live in the database, so they hold for every route into it.
--    Caps raise 54000 (program_limit_exceeded): the API answers 409.
--    Rate limits raise 53400 (configuration_limit_exceeded): the API answers 429.
--    The functions sit in a schema the Data API doesn't expose, with search_path pinned,
--    as Supabase's RLS guide asks for security definer functions.
create schema if not exists private;
revoke all on schema private from public;

create or replace function private.enforce_list_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.lists where user_id = new.user_id) >= 100 then
    raise exception 'You can have up to 100 lists.' using errcode = '54000';
  end if;
  if (
    select count(*) from public.lists
    where user_id = new.user_id and created_at > now() - interval '1 minute'
  ) >= 10 then
    raise exception 'That''s a lot of new lists at once. Try again in a minute.'
      using errcode = '53400';
  end if;
  return new;
end;
$$;

create or replace function private.enforce_item_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.items where list_id = new.list_id) >= 1000 then
    raise exception 'A list can hold up to 1,000 items.' using errcode = '54000';
  end if;
  if (
    select count(*) from public.items
    where user_id = new.user_id and created_at > now() - interval '1 minute'
  ) >= 60 then
    raise exception 'That''s a lot of new items at once. Try again in a minute.'
      using errcode = '53400';
  end if;
  return new;
end;
$$;

revoke execute on function private.enforce_list_limits(), private.enforce_item_limits() from public;

create trigger lists_limits before insert on public.lists
for each row execute function private.enforce_list_limits();

create trigger items_limits before insert on public.items
for each row execute function private.enforce_item_limits();

-- The rate checks count recent rows per user; these keep that fast.
create index lists_user_id_created_at_idx on public.lists using btree (user_id, created_at);
create index items_user_id_created_at_idx on public.items using btree (user_id, created_at);
