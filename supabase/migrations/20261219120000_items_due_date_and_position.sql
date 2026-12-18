-- Stretch goals: due dates on items, and drag-and-drop order.
-- due_date is a plain date (no time), so "overdue" means before today in the user's own time zone,
-- worked out in the browser. position orders items within a list; lower comes first.

alter table public.items add column due_date date;
alter table public.items add column position integer not null default 0;

-- Existing items keep the order they were added in.
update public.items as i
set position = s.rn
from (
  select id, row_number() over (partition by list_id order by created_at) as rn
  from public.items
) as s
where s.id = i.id;

create index items_list_id_position_idx on public.items using btree (list_id, position);
