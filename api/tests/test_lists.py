def test_create_and_read_lists(client, alice):
    r = client.post("/api/lists", json={"name": "  Groceries  "}, headers=alice)
    assert r.status_code == 201
    assert r.json()["name"] == "Groceries"
    assert r.json()["open_count"] == 0

    names = [row["name"] for row in client.get("/api/lists", headers=alice).json()]
    assert names == ["Groceries"]


def test_blank_or_long_names_are_422(client, alice):
    assert client.post("/api/lists", json={"name": "   "}, headers=alice).status_code == 422
    assert client.post("/api/lists", json={"name": "x" * 101}, headers=alice).status_code == 422
    assert client.post("/api/lists", json={}, headers=alice).status_code == 422


def test_rename_and_delete(client, alice):
    list_id = client.post("/api/lists", json={"name": "Old"}, headers=alice).json()["id"]
    r = client.patch(f"/api/lists/{list_id}", json={"name": "New"}, headers=alice)
    assert r.status_code == 200 and r.json()["name"] == "New"
    assert client.delete(f"/api/lists/{list_id}", headers=alice).status_code == 204
    assert client.get("/api/lists", headers=alice).json() == []


def test_deleting_a_list_deletes_its_items(client, alice):
    list_id = client.post("/api/lists", json={"name": "Trip"}, headers=alice).json()["id"]
    item_id = client.post(
        f"/api/lists/{list_id}/items", json={"text": "Tickets"}, headers=alice
    ).json()["id"]
    client.delete(f"/api/lists/{list_id}", headers=alice)
    assert (
        client.patch(f"/api/items/{item_id}", json={"done": True}, headers=alice).status_code == 404
    )


def test_bad_id_is_422(client, alice):
    assert client.get("/api/lists/not-a-uuid/items", headers=alice).status_code == 422


def test_read_one_list_with_open_count(client, alice):
    list_id = client.post("/api/lists", json={"name": "Groceries"}, headers=alice).json()["id"]
    client.post(f"/api/lists/{list_id}/items", json={"text": "Rice"}, headers=alice)
    r = client.get(f"/api/lists/{list_id}", headers=alice)
    assert r.status_code == 200
    assert r.json()["name"] == "Groceries" and r.json()["open_count"] == 1
