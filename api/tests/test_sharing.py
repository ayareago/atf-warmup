"""Sharing: owner, editor, invited-but-not-accepted, removed member and stranger, on every route.

A refused write isn't proof until the data is checked afterwards (Supabase RLS guide), so the
tests read the list back after each refusal.
"""

import json

import psycopg
import pytest

from tests.conftest import DB_URL, make_token, new_user


def person(email, name):
    uid = new_user(email, name)
    return {"id": uid, "email": email, "h": {"Authorization": f"Bearer {make_token(uid)}"}}


@pytest.fixture
def owner():
    return person("ayo@example.com", "Ayo")


@pytest.fixture
def friend():
    return person("tobi@example.com", "Tobi")


@pytest.fixture
def stranger():
    return person("eve@example.com", "Eve")


def make_list(client, who, name="Groceries"):
    list_id = client.post("/api/lists", json={"name": name}, headers=who["h"]).json()["id"]
    item = client.post(f"/api/lists/{list_id}/items", json={"text": "Rice"}, headers=who["h"])
    return list_id, item.json()["id"]


def invite(client, owner, list_id, email):
    return client.post(f"/api/lists/{list_id}/invites", json={"email": email}, headers=owner["h"])


def share(client, owner, friend, list_id):
    """Owner invites, friend accepts."""
    assert invite(client, owner, list_id, friend["email"]).status_code == 202
    inv = client.get("/api/invites", headers=friend["h"]).json()[0]
    r = client.post(f"/api/invites/{inv['id']}/accept", headers=friend["h"])
    assert r.status_code == 200 and r.json()["list_id"] == list_id


def texts(client, who, list_id):
    return [i["text"] for i in client.get(f"/api/lists/{list_id}/items", headers=who["h"]).json()]


# --- The happy path ------------------------------------------------------------------


def test_invite_waits_in_the_app_and_accepting_shares_the_list(client, owner, friend):
    list_id, _ = make_list(client, owner)
    assert invite(client, owner, list_id, "Tobi@Example.com ").json() == {"detail": "Invite sent"}

    invites = client.get("/api/invites", headers=friend["h"]).json()
    assert [(i["list_name"], i["invited_by_name"]) for i in invites] == [("Groceries", "Ayo")]
    # Not in the list until they say yes.
    assert client.get("/api/lists", headers=friend["h"]).json() == []
    assert client.get(f"/api/lists/{list_id}/items", headers=friend["h"]).status_code == 404

    client.post(f"/api/invites/{invites[0]['id']}/accept", headers=friend["h"])
    lists = client.get("/api/lists", headers=friend["h"]).json()
    assert [(x["name"], x["role"], x["owner_name"]) for x in lists] == [
        ("Groceries", "editor", "Ayo")
    ]
    assert client.get("/api/invites", headers=friend["h"]).json() == []
    mine = client.get("/api/lists", headers=owner["h"]).json()[0]
    assert (mine["role"], mine["owner_name"], mine["member_count"]) == ("owner", None, 1)


def test_editor_works_on_every_item_and_owner_sees_their_changes(client, owner, friend):
    list_id, rice = make_list(client, owner)
    share(client, owner, friend, list_id)
    h = friend["h"]

    beans = client.post(f"/api/lists/{list_id}/items", json={"text": "Beans"}, headers=h).json()[
        "id"
    ]
    assert client.patch(f"/api/items/{rice}", json={"done": True}, headers=h).status_code == 200
    assert (
        client.patch(f"/api/items/{beans}", json={"text": "Black beans"}, headers=h).status_code
        == 200
    )
    assert (
        client.put(
            f"/api/lists/{list_id}/items/order", json={"ids": [beans]}, headers=h
        ).status_code
        == 204
    )
    assert texts(client, owner, list_id) == ["Black beans", "Rice"]
    assert client.delete(f"/api/lists/{list_id}/items/done", headers=h).json() == {"deleted": 1}
    assert client.delete(f"/api/items/{beans}", headers=h).status_code == 204
    assert texts(client, owner, list_id) == []


def test_owner_edits_items_an_editor_added(client, owner, friend):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    item = client.post(
        f"/api/lists/{list_id}/items", json={"text": "Milk"}, headers=friend["h"]
    ).json()
    assert (
        client.patch(
            f"/api/items/{item['id']}", json={"done": True}, headers=owner["h"]
        ).status_code
        == 200
    )
    assert client.delete(f"/api/items/{item['id']}", headers=owner["h"]).status_code == 204


def test_people_list_shows_names_and_emails_only_to_the_owner(client, owner, friend):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    invite(client, owner, list_id, "ada@example.com")

    as_owner = client.get(f"/api/lists/{list_id}/people", headers=owner["h"]).json()
    assert [(p["name"], p["email"], p["role"]) for p in as_owner["people"]] == [
        ("Ayo", "ayo@example.com", "owner"),
        ("Tobi", "tobi@example.com", "editor"),
    ]
    assert [i["email"] for i in as_owner["invites"]] == ["ada@example.com"]

    as_friend = client.get(f"/api/lists/{list_id}/people", headers=friend["h"]).json()
    assert [(p["name"], p["email"]) for p in as_friend["people"]] == [
        ("Ayo", None),
        ("Tobi", "tobi@example.com"),
    ]
    assert as_friend["invites"] == []


# --- What editors can't do ------------------------------------------------------------


@pytest.mark.parametrize(
    "method,path,body",
    [
        ("PATCH", "/api/lists/{list}", {"name": "Mine now"}),
        ("DELETE", "/api/lists/{list}", None),
        ("POST", "/api/lists/{list}/invites", {"email": "eve@example.com"}),
        ("DELETE", "/api/lists/{list}/members/{owner}", None),
    ],
)
def test_editor_cannot_do_owner_things(client, owner, friend, method, path, body):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    url = path.format(list=list_id, owner=owner["id"])
    assert client.request(method, url, json=body, headers=friend["h"]).status_code == 403
    lst = client.get(f"/api/lists/{list_id}", headers=owner["h"]).json()
    assert lst["name"] == "Groceries"
    assert client.get(f"/api/lists/{list_id}/people", headers=owner["h"]).json()["invites"] == []


def test_editor_cannot_remove_another_editor(client, owner, friend, stranger):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    share(client, owner, stranger, list_id)
    r = client.delete(f"/api/lists/{list_id}/members/{stranger['id']}", headers=friend["h"])
    assert r.status_code == 403
    assert len(client.get(f"/api/lists/{list_id}/people", headers=owner["h"]).json()["people"]) == 3


# --- Not yet in, removed, or never in -------------------------------------------------


def every_route(client, who, list_id, item_id):
    calls = [
        ("GET", f"/api/lists/{list_id}", None),
        ("GET", f"/api/lists/{list_id}/items", None),
        ("GET", f"/api/lists/{list_id}/people", None),
        ("POST", f"/api/lists/{list_id}/items", {"text": "x"}),
        ("PUT", f"/api/lists/{list_id}/items/order", {"ids": [item_id]}),
        ("DELETE", f"/api/lists/{list_id}/items/done", None),
        ("PATCH", f"/api/items/{item_id}", {"text": "x"}),
        ("DELETE", f"/api/items/{item_id}", None),
        ("PATCH", f"/api/lists/{list_id}", {"name": "x"}),
        ("DELETE", f"/api/lists/{list_id}", None),
        ("POST", f"/api/lists/{list_id}/invites", {"email": "x@example.com"}),
        ("POST", f"/api/lists/{list_id}/leave", None),
    ]
    return {
        f"{m} {p}": client.request(m, p, json=b, headers=who["h"]).status_code for m, p, b in calls
    }


def assert_locked_out(client, owner, who, list_id, item_id):
    codes = every_route(client, who, list_id, item_id)
    assert set(codes.values()) == {404}, codes
    assert texts(client, owner, list_id) == ["Rice"]
    assert client.get(f"/api/lists/{list_id}", headers=owner["h"]).json()["name"] == "Groceries"
    assert all(x["id"] != list_id for x in client.get("/api/lists", headers=who["h"]).json())


def test_stranger_is_locked_out_of_a_shared_list(client, owner, friend, stranger):
    list_id, item_id = make_list(client, owner)
    share(client, owner, friend, list_id)
    assert_locked_out(client, owner, stranger, list_id, item_id)


def test_invited_but_not_accepted_is_locked_out(client, owner, friend):
    list_id, item_id = make_list(client, owner)
    invite(client, owner, list_id, friend["email"])
    assert_locked_out(client, owner, friend, list_id, item_id)


def test_removed_member_is_locked_out_on_their_next_request(client, owner, friend):
    list_id, item_id = make_list(client, owner)
    share(client, owner, friend, list_id)
    assert client.get(f"/api/lists/{list_id}/items", headers=friend["h"]).status_code == 200
    r = client.delete(f"/api/lists/{list_id}/members/{friend['id']}", headers=owner["h"])
    assert r.status_code == 204
    assert_locked_out(client, owner, friend, list_id, item_id)


def test_member_who_left_is_locked_out(client, owner, friend):
    list_id, item_id = make_list(client, owner)
    share(client, owner, friend, list_id)
    assert client.post(f"/api/lists/{list_id}/leave", headers=friend["h"]).status_code == 204
    assert_locked_out(client, owner, friend, list_id, item_id)


def test_owner_cannot_leave_their_own_list(client, owner):
    list_id, _ = make_list(client, owner)
    assert client.post(f"/api/lists/{list_id}/leave", headers=owner["h"]).status_code == 409


def test_deleting_a_shared_list_removes_it_for_everyone(client, owner, friend):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    assert client.delete(f"/api/lists/{list_id}", headers=owner["h"]).status_code == 204
    assert client.get("/api/lists", headers=friend["h"]).json() == []


# --- Invites can't be abused -----------------------------------------------------------


def test_invite_answer_is_the_same_whether_or_not_the_account_exists(client, owner, friend):
    list_id, _ = make_list(client, owner)
    has_account = invite(client, owner, list_id, friend["email"])
    no_account = invite(client, owner, list_id, "nobody-here@example.com")
    assert (has_account.status_code, has_account.json()) == (
        no_account.status_code,
        no_account.json(),
    )


def test_someone_elses_invite_cannot_be_accepted_or_declined(client, owner, friend, stranger):
    list_id, item_id = make_list(client, owner)
    invite(client, owner, list_id, friend["email"])
    inv = client.get("/api/invites", headers=friend["h"]).json()[0]["id"]
    assert client.get("/api/invites", headers=stranger["h"]).json() == []
    assert client.post(f"/api/invites/{inv}/accept", headers=stranger["h"]).status_code == 404
    assert client.post(f"/api/invites/{inv}/decline", headers=stranger["h"]).status_code == 404
    assert_locked_out(client, owner, stranger, list_id, item_id)
    # Still there for the right person.
    assert len(client.get("/api/invites", headers=friend["h"]).json()) == 1


def test_declined_invite_cannot_be_accepted_later(client, owner, friend):
    list_id, _ = make_list(client, owner)
    invite(client, owner, list_id, friend["email"])
    inv = client.get("/api/invites", headers=friend["h"]).json()[0]["id"]
    assert client.post(f"/api/invites/{inv}/decline", headers=friend["h"]).status_code == 204
    assert client.post(f"/api/invites/{inv}/accept", headers=friend["h"]).status_code == 404
    assert client.get("/api/lists", headers=friend["h"]).json() == []


def test_cancelled_invite_disappears_and_cannot_be_accepted(client, owner, friend):
    list_id, _ = make_list(client, owner)
    invite(client, owner, list_id, friend["email"])
    inv = client.get("/api/invites", headers=friend["h"]).json()[0]["id"]
    assert (
        client.delete(f"/api/lists/{list_id}/invites/{inv}", headers=owner["h"]).status_code == 204
    )
    assert client.get("/api/invites", headers=friend["h"]).json() == []
    assert client.post(f"/api/invites/{inv}/accept", headers=friend["h"]).status_code == 404


def test_expired_invite_cannot_be_accepted(client, owner, friend):
    list_id, _ = make_list(client, owner)
    invite(client, owner, list_id, friend["email"])
    inv = client.get("/api/invites", headers=friend["h"]).json()[0]["id"]
    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute("update list_invites set expires_at = now() - interval '1 minute'")
    assert client.get("/api/invites", headers=friend["h"]).json() == []
    assert client.post(f"/api/invites/{inv}/accept", headers=friend["h"]).status_code == 404
    # Inviting again after it expired works.
    assert invite(client, owner, list_id, friend["email"]).status_code == 202


def test_invite_edge_cases(client, owner, friend):
    list_id, _ = make_list(client, owner)
    assert invite(client, owner, list_id, "ayo@example.com").status_code == 422
    assert invite(client, owner, list_id, "not-an-email").status_code == 422
    assert invite(client, owner, list_id, friend["email"]).status_code == 202
    assert invite(client, owner, list_id, friend["email"]).status_code == 409
    share_id = client.get("/api/invites", headers=friend["h"]).json()[0]["id"]
    client.post(f"/api/invites/{share_id}/accept", headers=friend["h"])
    assert invite(client, owner, list_id, friend["email"]).status_code == 409


def test_invite_limits(client, owner):
    list_id, _ = make_list(client, owner)
    for n in range(19):
        assert invite(client, owner, list_id, f"p{n}@example.com").status_code == 202
    r = invite(client, owner, list_id, "p19@example.com")
    assert r.status_code == 202
    r = invite(client, owner, list_id, "p20@example.com")
    assert r.status_code == 409 and "20 people" in r.json()["detail"]


def test_daily_invite_limit(client, owner):
    lists = [make_list(client, owner, f"L{n}")[0] for n in range(2)]
    for n in range(30):
        assert invite(client, owner, lists[n % 2], f"q{n}@example.com").status_code == 202
    r = invite(client, owner, lists[0], "q30@example.com")
    assert r.status_code == 429


def test_same_person_cannot_be_invited_over_and_over(client, owner, friend):
    list_id, _ = make_list(client, owner)
    for _ in range(3):
        assert invite(client, owner, list_id, friend["email"]).status_code == 202
        inv = client.get("/api/invites", headers=friend["h"]).json()[0]["id"]
        client.post(f"/api/invites/{inv}/decline", headers=friend["h"])
    assert invite(client, owner, list_id, friend["email"]).status_code == 429


# --- Straight to the database, as a member (second lock) -----------------------------


def as_user(conn, user_id):
    conn.execute(
        "select set_config('request.jwt.claims', %s, true), set_config('role', 'authenticated', true)",
        (json.dumps({"sub": user_id, "role": "authenticated"}),),
    )


def test_nobody_can_add_themselves_as_a_member_directly(client, owner, stranger):
    list_id, _ = make_list(client, owner)
    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, stranger["id"])
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(
                "insert into list_members (list_id, user_id) values (%s, %s)",
                (list_id, stranger["id"]),
            )


def test_editor_cannot_rename_or_delete_the_list_directly(client, owner, friend):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, friend["id"])
        assert (
            conn.execute(
                "update lists set name = 'x' where id = %s returning id", (list_id,)
            ).fetchall()
            == []
        )
        assert (
            conn.execute("delete from lists where id = %s returning id", (list_id,)).fetchall()
            == []
        )
    assert client.get(f"/api/lists/{list_id}", headers=owner["h"]).json()["name"] == "Groceries"


def test_editor_cannot_accept_on_someone_elses_behalf_or_forge_an_invite(
    client, owner, friend, stranger
):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, friend["id"])
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(
                "insert into list_invites (list_id, email, invited_by) values (%s, %s, %s)",
                (list_id, stranger["email"], friend["id"]),
            )


def test_stranger_sees_no_members_or_invites_directly(client, owner, friend, stranger):
    list_id, _ = make_list(client, owner)
    share(client, owner, friend, list_id)
    invite(client, owner, list_id, "ada@example.com")
    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, stranger["id"])
        assert conn.execute("select count(*) from list_members").fetchone()[0] == 0
        assert conn.execute("select count(*) from list_invites").fetchone()[0] == 0
        assert (
            conn.execute("select count(*) from private.list_people(%s)", (list_id,)).fetchone()[0]
            == 0
        )
