"""Shared dependencies: who is signed in, and a database connection that acts as them."""

import json
from collections.abc import Iterator
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg.rows import dict_row

from app.core.config import Settings, get_settings
from app.core.security import InvalidTokenError, verify_access_token

bearer_scheme = HTTPBearer(auto_error=False)

SettingsDep = Annotated[Settings, Depends(get_settings)]


def get_current_user_id(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    settings: SettingsDep,
) -> UUID:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not signed in",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        user_id = verify_access_token(credentials.credentials, settings)
    except InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None
    return UUID(user_id)


CurrentUserId = Annotated[UUID, Depends(get_current_user_id)]


def get_db(user_id: CurrentUserId, settings: SettingsDep) -> Iterator[psycopg.Connection]:
    """One transaction per request, run as the `authenticated` role with this user's id.

    Row Level Security then applies to every query, on top of the user_id filters in
    each route. prepare_threshold=None keeps it compatible with Supabase's pooler.
    """
    with (
        psycopg.connect(
            settings.database_url, row_factory=dict_row, prepare_threshold=None
        ) as conn,
        conn.transaction(),
    ):
        claims = json.dumps({"sub": str(user_id), "role": "authenticated"})
        conn.execute("select set_config('request.jwt.claims', %s, true)", (claims,))
        conn.execute("set local role authenticated")
        yield conn


Db = Annotated[psycopg.Connection, Depends(get_db)]
