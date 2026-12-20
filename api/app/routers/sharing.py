"""Sharing a list: invite by email, accept or decline in the app, remove people, leave.

Every check runs in the database on each request (private.list_role and the policies in the
list_sharing migration), so the API and row-level security agree, and removing someone takes
effect on their next click.
"""

from uuid import UUID

from fastapi import APIRouter, HTTPException, Response, status

from app.deps import CurrentUserId, Db
from app.routers.lists import require_access, require_owner
from app.schemas import Accepted, InviteCreate, InviteForMe, ListPeople, Message

router = APIRouter(tags=["sharing"])


def invite_not_found() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, "Invite not found")


@router.get("/lists/{list_id}/people", response_model=ListPeople)
def read_people(list_id: UUID, db: Db, user_id: CurrentUserId):
    role = require_access(db, list_id)
    people = db.execute(
        "select user_id, name, email, role, is_me from private.list_people(%s)", (list_id,)
    ).fetchall()
    invites = []
    if role == "owner":
        invites = db.execute(
            """
            select id, email, created_at from list_invites
            where list_id = %s and status = 'pending' and expires_at > now()
            order by created_at
            """,
            (list_id,),
        ).fetchall()
    return {"role": role, "people": people, "invites": invites}


@router.post(
    "/lists/{list_id}/invites", response_model=Message, status_code=status.HTTP_202_ACCEPTED
)
def invite(list_id: UUID, body: InviteCreate, db: Db, user_id: CurrentUserId):
    """Always "Invite sent" whether or not the address has an account, so invites can't be
    used to find out who uses the app. The invite waits until someone signs in with it."""
    require_owner(db, list_id)
    if body.email == db.execute("select private.my_email() as e").fetchone()["e"]:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "That's your own email.")
    member = db.execute(
        "select 1 from private.list_people(%s) where lower(email) = %s", (list_id, body.email)
    ).fetchone()
    if member:
        raise HTTPException(status.HTTP_409_CONFLICT, "They're already in this list.")
    # An expired invite to the same address no longer counts as pending.
    db.execute(
        """
        update list_invites set status = 'cancelled', responded_at = now()
        where list_id = %s and email = %s and status = 'pending' and expires_at <= now()
        """,
        (list_id, body.email),
    )
    row = db.execute(
        """
        insert into list_invites (list_id, email, invited_by) values (%s, %s, %s)
        on conflict (list_id, email) where status = 'pending' do nothing
        returning id
        """,
        (list_id, body.email, user_id),
    ).fetchone()
    if row is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "You've already invited them.")
    return {"detail": "Invite sent"}


@router.delete("/lists/{list_id}/invites/{invite_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_invite(list_id: UUID, invite_id: UUID, db: Db, user_id: CurrentUserId) -> Response:
    require_owner(db, list_id)
    row = db.execute(
        """
        update list_invites set status = 'cancelled', responded_at = now()
        where id = %s and list_id = %s and status = 'pending'
        returning id
        """,
        (invite_id, list_id),
    ).fetchone()
    if row is None:
        raise invite_not_found()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/lists/{list_id}/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(list_id: UUID, member_id: UUID, db: Db, user_id: CurrentUserId) -> Response:
    require_owner(db, list_id)
    row = db.execute(
        "delete from list_members where list_id = %s and user_id = %s returning user_id",
        (list_id, member_id),
    ).fetchone()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Person not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/lists/{list_id}/leave", status_code=status.HTTP_204_NO_CONTENT)
def leave(list_id: UUID, db: Db, user_id: CurrentUserId) -> Response:
    if require_access(db, list_id) == "owner":
        raise HTTPException(
            status.HTTP_409_CONFLICT, "You own this list. Delete it instead of leaving."
        )
    db.execute("delete from list_members where list_id = %s and user_id = %s", (list_id, user_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/invites", response_model=list[InviteForMe])
def my_invites(db: Db, user_id: CurrentUserId):
    return db.execute(
        "select id, list_id, list_name, invited_by_name, created_at from private.my_invites()"
    ).fetchall()


@router.post("/invites/{invite_id}/accept", response_model=Accepted)
def accept(invite_id: UUID, db: Db, user_id: CurrentUserId):
    list_id = db.execute("select private.accept_invite(%s) as list_id", (invite_id,)).fetchone()[
        "list_id"
    ]
    if list_id is None:
        raise invite_not_found()
    return {"list_id": list_id}


@router.post("/invites/{invite_id}/decline", status_code=status.HTTP_204_NO_CONTENT)
def decline(invite_id: UUID, db: Db, user_id: CurrentUserId) -> Response:
    row = db.execute(
        """
        update list_invites set status = 'declined', responded_at = now()
        where id = %s and status = 'pending' and email = private.my_email()
        returning id
        """,
        (invite_id,),
    ).fetchone()
    if row is None:
        raise invite_not_found()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
