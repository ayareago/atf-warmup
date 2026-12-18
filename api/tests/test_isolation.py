"""The judges' main check: one user can never see or change another user's data."""


def test_users_only_see_their_own_lists(client, alice, bob):
    client.post("/api/lists", json={"name": "Alice's"}, headers=alice)
    assert client.get("/api/lists", headers=bob).json() == []


def test_other_users_list_is_404_for_every_action(client, alice, bob):
    list_id = client.post("/api/lists", json={"name": "Private"}, headers=alice).json()["id"]

    assert client.get(f"/api/lists/{list_id}", headers=bob).status_code == 404
    assert client.get(f"/api/lists/{list_id}/items", headers=bob).status_code == 404
    assert (
        client.patch(f"/api/lists/{list_id}", json={"name": "Hacked"}, headers=bob).status_code
        == 404
    )
    assert client.delete(f"/api/lists/{list_id}", headers=bob).status_code == 404
    assert (
        client.post(f"/api/lists/{list_id}/items", json={"text": "x"}, headers=bob).status_code
        == 404
    )

    # Alice's list is untouched.
    assert client.get("/api/lists", headers=alice).json()[0]["name"] == "Private"


def test_other_users_item_is_404(client, alice, bob):
    list_id = client.post("/api/lists", json={"name": "Mine"}, headers=alice).json()["id"]
    item_id = client.post(
        f"/api/lists/{list_id}/items", json={"text": "Secret"}, headers=alice
    ).json()["id"]

    assert (
        client.patch(f"/api/items/{item_id}", json={"done": True}, headers=bob).status_code == 404
    )
    assert client.delete(f"/api/items/{item_id}", headers=bob).status_code == 404
    items = client.get(f"/api/lists/{list_id}/items", headers=alice).json()
    assert items[0]["done"] is False


def test_rls_blocks_cross_user_rows_even_without_the_where_clause(client, alice):
    """Second line of defence: run raw SQL as Bob and confirm Postgres itself hides Alice's rows."""
    import json
    import os

    import psycopg

    client.post("/api/lists", json={"name": "Alice only"}, headers=alice)

    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as conn, conn.transaction():
        conn.execute(
            "select set_config('request.jwt.claims', %s, true)",
            (json.dumps({"sub": "00000000-0000-0000-0000-000000000001"}),),
        )
        conn.execute("set local role authenticated")
        assert conn.execute("select count(*) from public.lists").fetchone()[0] == 0
