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
