import uuid

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

from tests.conftest import make_token


def test_no_token_is_401(client):
    assert client.get("/api/lists").status_code == 401


def test_garbage_token_is_401(client):
    r = client.get("/api/lists", headers={"Authorization": "Bearer not-a-token"})
    assert r.status_code == 401


def test_expired_token_is_401(client):
    token = make_token(str(uuid.uuid4()), exp=1)
    assert client.get("/api/lists", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_wrong_audience_is_401(client):
    token = make_token(str(uuid.uuid4()), aud="someone-else")
    assert client.get("/api/lists", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_token_signed_by_another_key_is_401(client):
    other_key = ec.generate_private_key(ec.SECP256R1())
    token = jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "aud": "authenticated",
            "exp": 9999999999,
            "iss": "https://test-project.supabase.co/auth/v1",
        },
        other_key,
        algorithm="ES256",
    )
    assert client.get("/api/lists", headers={"Authorization": f"Bearer {token}"}).status_code == 401
