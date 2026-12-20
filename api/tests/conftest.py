"""Test setup: a throwaway Postgres schema, real ES256 tokens, and two users.

Needs TEST_DATABASE_URL pointing at an empty Postgres the tests may wipe
(CI uses a Postgres service container; see .github/workflows/ci.yml).
"""

import os
import time
import uuid
from pathlib import Path

import jwt
import psycopg
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
DB_URL = os.environ.get("TEST_DATABASE_URL")
SUPABASE_URL = "https://test-project.supabase.co"

if not DB_URL:
    pytest.exit("Set TEST_DATABASE_URL to an empty Postgres database the tests may wipe.", 2)

os.environ["DATABASE_URL"] = DB_URL
os.environ["SUPABASE_URL"] = SUPABASE_URL

from app.core import security
from app.core.config import get_settings
from app.main import app

PRIVATE_KEY = ec.generate_private_key(ec.SECP256R1())


class FakeSigningKey:
    key = PRIVATE_KEY.public_key()


class FakeJwks:
    def get_signing_key_from_jwt(self, token: str):
        return FakeSigningKey()


@pytest.fixture(scope="session", autouse=True)
def database():
    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute("drop table if exists public.items, public.lists cascade")
        conn.execute((Path(__file__).parent / "supabase_stub.sql").read_text())
        for migration in sorted((ROOT / "supabase" / "migrations").glob("*.sql")):
            conn.execute(migration.read_text())
    yield


@pytest.fixture(autouse=True)
def clean_tables(monkeypatch):
    get_settings.cache_clear()
    monkeypatch.setattr(security, "_jwks_client", lambda url: FakeJwks())
    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute("truncate public.items, public.lists, auth.users cascade")
    yield


def make_token(user_id: str, **overrides) -> str:
    now = int(time.time())
    claims = {
        "sub": user_id,
        # Test users get one session whose id equals their user id (see new_user).
        "session_id": user_id,
        "aud": "authenticated",
        "iss": f"{SUPABASE_URL}/auth/v1",
        "role": "authenticated",
        "iat": now,
        "exp": now + 3600,
        **overrides,
    }
    return jwt.encode(claims, PRIVATE_KEY, algorithm="ES256")


def new_user() -> str:
    """A user with one live session, like Supabase makes at sign-in."""
    user_id = str(uuid.uuid4())
    with psycopg.connect(DB_URL, autocommit=True) as conn:
        conn.execute("insert into auth.users (id) values (%s)", (user_id,))
        conn.execute("insert into auth.sessions (id, user_id) values (%s, %s)", (user_id, user_id))
    return user_id


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def alice(client):
    return {"Authorization": f"Bearer {make_token(new_user())}"}


@pytest.fixture
def bob(client):
    return {"Authorization": f"Bearer {make_token(new_user())}"}
