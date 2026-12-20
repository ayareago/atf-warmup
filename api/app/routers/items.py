from uuid import UUID

from fastapi import APIRouter, HTTPException, Response, status

from app.deps import CurrentUserId, Db
from app.schemas import ItemOut, ItemUpdate

router = APIRouter(prefix="/items", tags=["items"])


def item_not_found() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, "Item not found")


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(item_id: UUID, body: ItemUpdate, db: Db, user_id: CurrentUserId):
    row = db.execute(
        """
        update items
        set text = coalesce(%s, text),
            done = coalesce(%s, done),
            due_date = case when %s then %s else due_date end
        where id = %s and private.list_role(list_id) is not null
        returning id, list_id, text, done, due_date, position, created_at
        """,
        (
            body.text,
            body.done,
            "due_date" in body.model_fields_set,
            body.due_date,
            item_id,
        ),
    ).fetchone()
    if row is None:
        raise item_not_found()
    return row


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: UUID, db: Db, user_id: CurrentUserId) -> Response:
    row = db.execute(
        "delete from items where id = %s and private.list_role(list_id) is not null returning id",
        (item_id,),
    ).fetchone()
    if row is None:
        raise item_not_found()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
