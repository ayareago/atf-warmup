def make_list(client, headers, name="Chores"):
    return client.post("/api/lists", json={"name": name}, headers=headers).json()["id"]


def test_add_tick_edit_delete_item(client, alice):
    list_id = make_list(client, alice)
    r = client.post(f"/api/lists/{list_id}/items", json={"text": "Sweep"}, headers=alice)
    assert r.status_code == 201
    item = r.json()
    assert item["done"] is False

    r = client.patch(f"/api/items/{item['id']}", json={"done": True}, headers=alice)
    assert r.json()["done"] is True and r.json()["text"] == "Sweep"

    r = client.patch(f"/api/items/{item['id']}", json={"text": "Sweep the yard"}, headers=alice)
    assert r.json()["text"] == "Sweep the yard" and r.json()["done"] is True

    assert client.delete(f"/api/items/{item['id']}", headers=alice).status_code == 204
    assert client.get(f"/api/lists/{list_id}/items", headers=alice).json() == []


def test_open_count_and_order(client, alice):
    list_id = make_list(client, alice)
    a = client.post(f"/api/lists/{list_id}/items", json={"text": "A"}, headers=alice).json()
    client.post(f"/api/lists/{list_id}/items", json={"text": "B"}, headers=alice)
    client.patch(f"/api/items/{a['id']}", json={"done": True}, headers=alice)

    texts = [i["text"] for i in client.get(f"/api/lists/{list_id}/items", headers=alice).json()]
    assert texts == ["B", "A"]  # open items first, done items after
    assert client.get("/api/lists", headers=alice).json()[0]["open_count"] == 1


def test_item_validation(client, alice):
    list_id = make_list(client, alice)
    assert (
        client.post(f"/api/lists/{list_id}/items", json={"text": " "}, headers=alice).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/lists/{list_id}/items", json={"text": "x" * 501}, headers=alice
        ).status_code
        == 422
    )
    item_id = client.post(f"/api/lists/{list_id}/items", json={"text": "ok"}, headers=alice).json()[
        "id"
    ]
    assert client.patch(f"/api/items/{item_id}", json={}, headers=alice).status_code == 422


def test_due_date_set_change_and_clear(client, alice):
    list_id = make_list(client, alice)
    item = client.post(
        f"/api/lists/{list_id}/items",
        json={"text": "Pay rent", "due_date": "2026-12-24"},
        headers=alice,
    ).json()
    assert item["due_date"] == "2026-12-24"

    # Ticking it leaves the date alone.
    r = client.patch(f"/api/items/{item['id']}", json={"done": True}, headers=alice)
    assert r.json()["due_date"] == "2026-12-24"

    r = client.patch(f"/api/items/{item['id']}", json={"due_date": "2026-12-31"}, headers=alice)
    assert r.json()["due_date"] == "2026-12-31"

    r = client.patch(f"/api/items/{item['id']}", json={"due_date": None}, headers=alice)
    assert r.json()["due_date"] is None

    bad = client.patch(f"/api/items/{item['id']}", json={"due_date": "soon"}, headers=alice)
    assert bad.status_code == 422
    assert (
        client.patch(f"/api/items/{item['id']}", json={"text": None}, headers=alice).status_code
        == 422
    )


def test_reorder_items(client, alice):
    list_id = make_list(client, alice)
    ids = [
        client.post(f"/api/lists/{list_id}/items", json={"text": t}, headers=alice).json()["id"]
        for t in ["A", "B", "C"]
    ]
    r = client.put(
        f"/api/lists/{list_id}/items/order", json={"ids": [ids[2], ids[0], ids[1]]}, headers=alice
    )
    assert r.status_code == 204
    texts = [i["text"] for i in client.get(f"/api/lists/{list_id}/items", headers=alice).json()]
    assert texts == ["C", "A", "B"]

    # New items go to the bottom.
    client.post(f"/api/lists/{list_id}/items", json={"text": "D"}, headers=alice)
    texts = [i["text"] for i in client.get(f"/api/lists/{list_id}/items", headers=alice).json()]
    assert texts == ["C", "A", "B", "D"]


def test_clear_completed(client, alice):
    list_id = make_list(client, alice)
    a = client.post(f"/api/lists/{list_id}/items", json={"text": "A"}, headers=alice).json()
    b = client.post(f"/api/lists/{list_id}/items", json={"text": "B"}, headers=alice).json()
    client.post(f"/api/lists/{list_id}/items", json={"text": "C"}, headers=alice)
    for item in (a, b):
        client.patch(f"/api/items/{item['id']}", json={"done": True}, headers=alice)

    r = client.delete(f"/api/lists/{list_id}/items/done", headers=alice)
    assert r.status_code == 200 and r.json() == {"deleted": 2}
    texts = [i["text"] for i in client.get(f"/api/lists/{list_id}/items", headers=alice).json()]
    assert texts == ["C"]
