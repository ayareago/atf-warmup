from uuid import UUID

from fastapi import APIRouter, HTTPException, Response, status

from app.deps import CurrentUserId, Db
from app.schemas import Cleared, ItemCreate, ItemOrder, ItemOut, ListCreate, ListOut, ListUpdate

router = APIRouter(prefix="/lists", tags=["lists"])


def list_not_found() -> HTTPException:
    # Same answer for "doesn't exist", "belongs to someone else" and "you were removed",
    # so ids can't be probed.
    return HTTPException(status.HTTP_404_NOT_FOUND, "List not found")


def owner_only() -> HTTPException:
    return HTTPException(status.HTTP_403_FORBIDDEN, "Only the list's owner can do that")


def list_role(db, list_id: UUID) -> str | None:
    """'owner', 'editor' or None. Asked of the database on every request, never taken from
    the login token, so removing someone takes effect on their next click."""
    return db.execute("select private.list_role(%s) as role", (list_id,)).fetchone()["role"]


def require_access(db, list_id: UUID) -> str:
    role = list_role(db, list_id)
    if role is None:
        raise list_not_found()
    return role


def require_owner(db, list_id: UUID) -> None:
    if require_access(db, list_id) != "owner":
        raise owner_only()


# One query shape for the overview and a single list. "Mine" means I own it or I'm a member.
LIST_SELECT = """
    select l.id, l.name, l.created_at,
           count(i.id) filter (where not i.done)::int as open_count,
           case when l.user_id = %(me)s then 'owner' else 'editor' end as role,
           case when l.user_id = %(me)s then null else private.list_owner_name(l.id) end
               as owner_name,
           (select count(*) from list_members m where m.list_id = l.id)::int as member_count
    from lists l
    left join items i on i.list_id = l.id
    where (l.user_id = %(me)s
           or exists (select 1 from list_members m where m.list_id = l.id and m.user_id = %(me)s))
"""


@router.get("", response_model=list[ListOut])
def read_lists(db: Db, user_id: CurrentUserId):
    return db.execute(
        LIST_SELECT + " group by l.id order by l.created_at", {"me": user_id}
    ).fetchall()


@router.get("/{list_id}", response_model=ListOut)
def read_list(list_id: UUID, db: Db, user_id: CurrentUserId):
    row = db.execute(
        LIST_SELECT + " and l.id = %(list)s group by l.id", {"me": user_id, "list": list_id}
    ).fetchone()
    if row is None:
        raise list_not_found()
    return row


@router.post("", response_model=ListOut, status_code=status.HTTP_201_CREATED)
def create_list(body: ListCreate, db: Db, user_id: CurrentUserId):
    return db.execute(
        """
        insert into lists (user_id, name) values (%s, %s)
        returning id, name, created_at, 0 as open_count
        """,
        (user_id, body.name),
    ).fetchone()


@router.patch("/{list_id}", response_model=ListOut)
def rename_list(list_id: UUID, body: ListUpdate, db: Db, user_id: CurrentUserId):
    require_owner(db, list_id)
    db.execute(
        "update lists set name = %s where id = %s and user_id = %s", (body.name, list_id, user_id)
    )
    return read_list(list_id, db, user_id)


@router.delete("/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_list(list_id: UUID, db: Db, user_id: CurrentUserId) -> Response:
    require_owner(db, list_id)
    db.execute("delete from lists where id = %s and user_id = %s", (list_id, user_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{list_id}/items", response_model=list[ItemOut])
def read_items(list_id: UUID, db: Db, user_id: CurrentUserId):
    require_access(db, list_id)
    return db.execute(
        """
        select id, list_id, text, done, due_date, position, created_at from items
        where list_id = %s
        order by done, position, created_at
        """,
        (list_id,),
    ).fetchall()


@router.post("/{list_id}/items", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(list_id: UUID, body: ItemCreate, db: Db, user_id: CurrentUserId):
    require_access(db, list_id)
    return db.execute(
        """
        insert into items (list_id, user_id, text, due_date, position)
        values (%s, %s, %s, %s,
                (select coalesce(max(position), 0) + 1 from items where list_id = %s))
        returning id, list_id, text, done, due_date, position, created_at
        """,
        (list_id, user_id, body.text, body.due_date, list_id),
    ).fetchone()


@router.put("/{list_id}/items/order", status_code=status.HTTP_204_NO_CONTENT)
def reorder_items(list_id: UUID, body: ItemOrder, db: Db, user_id: CurrentUserId) -> Response:
    """Drag and drop: each id gets its place in the list as its new position."""
    require_access(db, list_id)
    db.execute(
        """
        update items set position = o.idx
        from unnest(%s::uuid[]) with ordinality as o(id, idx)
        where items.id = o.id and items.list_id = %s
        """,
        (body.ids, list_id),
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{list_id}/items/done", response_model=Cleared)
def clear_completed(list_id: UUID, db: Db, user_id: CurrentUserId):
    """The "Clear completed" button: deletes every done item in the list."""
    require_access(db, list_id)
    rows = db.execute(
        "delete from items where list_id = %s and done returning id", (list_id,)
    ).fetchall()
    return {"deleted": len(rows)}
