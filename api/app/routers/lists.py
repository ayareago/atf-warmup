from uuid import UUID

from fastapi import APIRouter, HTTPException, Response, status

from app.deps import CurrentUserId, Db
from app.schemas import Cleared, ItemCreate, ItemOrder, ItemOut, ListCreate, ListOut, ListUpdate

router = APIRouter(prefix="/lists", tags=["lists"])


def list_not_found() -> HTTPException:
    # Same answer for "doesn't exist" and "belongs to someone else", so ids can't be probed.
    return HTTPException(status.HTTP_404_NOT_FOUND, "List not found")


@router.get("", response_model=list[ListOut])
def read_lists(db: Db, user_id: CurrentUserId):
    return db.execute(
        """
        select l.id, l.name, l.created_at,
               count(i.id) filter (where not i.done)::int as open_count
        from lists l
        left join items i on i.list_id = l.id
        where l.user_id = %s
        group by l.id
        order by l.created_at
        """,
        (user_id,),
    ).fetchall()


@router.get("/{list_id}", response_model=ListOut)
def read_list(list_id: UUID, db: Db, user_id: CurrentUserId):
    row = db.execute(
        """
        select l.id, l.name, l.created_at,
               count(i.id) filter (where not i.done)::int as open_count
        from lists l
        left join items i on i.list_id = l.id
        where l.id = %s and l.user_id = %s
        group by l.id
        """,
        (list_id, user_id),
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
    row = db.execute(
        """
        update lists set name = %s
        where id = %s and user_id = %s
        returning id, name, created_at,
            (select count(*) from items where list_id = lists.id and not done)::int as open_count
        """,
        (body.name, list_id, user_id),
    ).fetchone()
    if row is None:
        raise list_not_found()
    return row


@router.delete("/{list_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_list(list_id: UUID, db: Db, user_id: CurrentUserId) -> Response:
    row = db.execute(
        "delete from lists where id = %s and user_id = %s returning id", (list_id, user_id)
    ).fetchone()
    if row is None:
        raise list_not_found()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{list_id}/items", response_model=list[ItemOut])
def read_items(list_id: UUID, db: Db, user_id: CurrentUserId):
    owns = db.execute(
        "select 1 from lists where id = %s and user_id = %s", (list_id, user_id)
    ).fetchone()
    if owns is None:
        raise list_not_found()
    return db.execute(
        """
        select id, list_id, text, done, due_date, position, created_at from items
        where list_id = %s and user_id = %s
        order by done, position, created_at
        """,
        (list_id, user_id),
    ).fetchall()


@router.post("/{list_id}/items", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(list_id: UUID, body: ItemCreate, db: Db, user_id: CurrentUserId):
    row = db.execute(
        """
        insert into items (list_id, user_id, text, due_date, position)
        select %s, %s, %s, %s,
            (select coalesce(max(position), 0) + 1 from items where list_id = %s and user_id = %s)
        where exists (select 1 from lists where id = %s and user_id = %s)
        returning id, list_id, text, done, due_date, position, created_at
        """,
        (list_id, user_id, body.text, body.due_date, list_id, user_id, list_id, user_id),
    ).fetchone()
    if row is None:
        raise list_not_found()
    return row


def require_own_list(db, list_id: UUID, user_id: UUID) -> None:
    owns = db.execute(
        "select 1 from lists where id = %s and user_id = %s", (list_id, user_id)
    ).fetchone()
    if owns is None:
        raise list_not_found()


@router.put("/{list_id}/items/order", status_code=status.HTTP_204_NO_CONTENT)
def reorder_items(list_id: UUID, body: ItemOrder, db: Db, user_id: CurrentUserId) -> Response:
    """Drag and drop: each id gets its place in the list as its new position."""
    require_own_list(db, list_id, user_id)
    db.execute(
        """
        update items set position = o.idx
        from unnest(%s::uuid[]) with ordinality as o(id, idx)
        where items.id = o.id and items.list_id = %s and items.user_id = %s
        """,
        (body.ids, list_id, user_id),
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{list_id}/items/done", response_model=Cleared)
def clear_completed(list_id: UUID, db: Db, user_id: CurrentUserId):
    """The "Clear completed" button: deletes every done item in the list."""
    require_own_list(db, list_id, user_id)
    rows = db.execute(
        "delete from items where list_id = %s and user_id = %s and done returning id",
        (list_id, user_id),
    ).fetchall()
    return {"deleted": len(rows)}
