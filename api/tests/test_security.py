"""Fixes from the 20 Dec 2026 attack run on the live site."""

import json

import psycopg
import pytest

from tests.conftest import DB_URL, make_token, new_user


def as_user(conn, user_id):
    """Act as a signed-in user straight on the database, the way Supabase's Data API does."""
    conn.execute(
        "select set_config('request.jwt.claims', %s, true), set_config('role', 'authenticated', true)",
        (json.dumps({"sub": user_id, "role": "authenticated"}),),
    )


def make_list_with_item(client, headers, name="List"):
    list_id = client.post("/api/lists", json={"name": name}, headers=headers).json()["id"]
    item_id = client.post(
        f"/api/lists/{list_id}/items", json={"text": "Item"}, headers=headers
    ).json()["id"]
    return list_id, item_id


def user_id_of(headers):
    import jwt

    token = headers["Authorization"].split()[1]
    return jwt.decode(token, options={"verify_signature": False})["sub"]


# --- Signed out means signed out ---------------------------------------------------


def test_token_from_a_signed_out_session_is_refused(client):
    user = new_user()
    headers = {"Authorization": f"Bearer {make_token(user)}"}
    assert client.get("/api/lists", headers=headers).status_code == 200

    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute("delete from auth.sessions where id = %s", (user,))

    assert client.get("/api/lists", headers=headers).status_code == 401


def test_session_of_another_user_is_refused(client):
    alice, bob = new_user(), new_user()
    token = make_token(alice, session_id=bob)
    assert client.get("/api/lists", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_token_without_session_id_is_refused(client):
    token = make_token(new_user(), session_id=None)
    assert client.get("/api/lists", headers={"Authorization": f"Bearer {token}"}).status_code == 401


# --- Ownership columns can't change ---------------------------------------------------


def test_item_cannot_be_moved_into_another_users_list(client, alice, bob):
    alice_list, _ = make_list_with_item(client, alice, "Alice's")
    _, bob_item = make_list_with_item(client, bob, "Bob's")

    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, user_id_of(bob))
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(
                "update public.items set list_id = %s where id = %s", (alice_list, bob_item)
            )

    assert len(client.get(f"/api/lists/{alice_list}/items", headers=alice).json()) == 1


def test_item_cannot_be_moved_even_between_own_lists_directly(client, alice):
    _, item = make_list_with_item(client, alice, "One")
    other, _ = make_list_with_item(client, alice, "Two")
    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, user_id_of(alice))
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute("update public.items set list_id = %s where id = %s", (other, item))


def test_owner_cannot_be_changed_directly(client, alice, bob):
    alice_list, alice_item = make_list_with_item(client, alice)
    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, user_id_of(alice))
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(
                "update public.lists set user_id = %s where id = %s", (user_id_of(bob), alice_list)
            )
    with psycopg.connect(DB_URL) as conn, conn.transaction():
        as_user(conn, user_id_of(alice))
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(
                "update public.items set user_id = %s where id = %s", (user_id_of(bob), alice_item)
            )


def test_normal_edits_still_work(client, alice):
    list_id, item_id = make_list_with_item(client, alice)
    assert (
        client.patch(f"/api/lists/{list_id}", json={"name": "New"}, headers=alice).status_code
        == 200
    )
    r = client.patch(
        f"/api/items/{item_id}",
        json={"text": "Edited", "done": True, "due_date": "2027-01-05"},
        headers=alice,
    )
    assert r.status_code == 200 and r.json()["text"] == "Edited"
    assert (
        client.put(
            f"/api/lists/{list_id}/items/order", json={"ids": [item_id]}, headers=alice
        ).status_code
        == 204
    )


# --- Caps and rate limits -------------------------------------------------------------


def test_list_rate_limit_is_429_with_a_clear_message(client, alice):
    for i in range(10):
        assert client.post("/api/lists", json={"name": f"L{i}"}, headers=alice).status_code == 201
    r = client.post("/api/lists", json={"name": "One too many"}, headers=alice)
    assert r.status_code == 429
    assert "minute" in r.json()["detail"]
    assert r.headers["Retry-After"] == "60"
    assert len(client.get("/api/lists", headers=alice).json()) == 10


def test_list_cap_is_409(client, alice):
    uid = user_id_of(alice)
    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute(
            "insert into public.lists (user_id, name, created_at) "
            "select %s, 'L' || g, now() - interval '1 hour' from generate_series(1, 100) g",
            (uid,),
        )
    r = client.post("/api/lists", json={"name": "101st"}, headers=alice)
    assert r.status_code == 409
    assert "100" in r.json()["detail"]


def test_item_rate_limit_is_429(client, alice):
    list_id = client.post("/api/lists", json={"name": "Busy"}, headers=alice).json()["id"]
    uid = user_id_of(alice)
    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute(
            "insert into public.items (list_id, user_id, text) "
            "select %s, %s, 'i' || g from generate_series(1, 60) g",
            (list_id, uid),
        )
    r = client.post(f"/api/lists/{list_id}/items", json={"text": "61st"}, headers=alice)
    assert r.status_code == 429


def test_item_cap_is_409(client, alice):
    list_id = client.post("/api/lists", json={"name": "Full"}, headers=alice).json()["id"]
    uid = user_id_of(alice)
    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute(
            "insert into public.items (list_id, user_id, text, created_at) "
            "select %s, %s, 'i' || g, now() - interval '1 hour' from generate_series(1, 1000) g",
            (list_id, uid),
        )
    r = client.post(f"/api/lists/{list_id}/items", json={"text": "1001st"}, headers=alice)
    assert r.status_code == 409


def test_limits_hold_when_skipping_the_api(client, alice):
    """The caps live in the database, so writing directly doesn't get around them."""
    uid = user_id_of(alice)
    with (
        psycopg.connect(DB_URL) as conn,
        pytest.raises(psycopg.errors.ConfigurationLimitExceeded),
        conn.transaction(),
    ):
        as_user(conn, uid)
        for i in range(11):
            conn.execute("insert into public.lists (user_id, name) values (%s, %s)", (uid, f"L{i}"))


def test_limits_are_per_user(client, alice, bob):
    for i in range(10):
        client.post("/api/lists", json={"name": f"L{i}"}, headers=alice)
    assert client.post("/api/lists", json={"name": "Bob's"}, headers=bob).status_code == 201


# --- Headers --------------------------------------------------------------------------


def test_api_answers_carry_security_headers(client, alice):
    r = client.get("/api/lists", headers=alice)
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "DENY"
    assert r.headers["Cache-Control"] == "no-store"
