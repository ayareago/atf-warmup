"""Shared dependencies: who is signed in, and a database connection that acts as them."""

import json
from collections.abc import Iterator
from functools import lru_cache
from typing import Annotated
from uuid import UUID

import psycopg
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.core.config import Settings, get_settings
from app.core.security import Identity, InvalidTokenError, verify_access_token

bearer_scheme = HTTPBearer(auto_error=False)

SettingsDep = Annotated[Settings, Depends(get_settings)]


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_identity(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    settings: SettingsDep,
) -> Identity:
    if credentials is None:
        raise _unauthorized("Not signed in")
    try:
        return verify_access_token(credentials.credentials, settings)
    except InvalidTokenError:
        raise _unauthorized("Session expired or invalid") from None


CurrentIdentity = Annotated[Identity, Depends(get_identity)]


def get_current_user_id(identity: CurrentIdentity) -> UUID:
    return identity.user_id


CurrentUserId = Annotated[UUID, Depends(get_current_user_id)]


@lru_cache
def _pool(database_url: str) -> ConnectionPool:
    """Open connections are kept and reused while the server stays warm.

    Opening a connection costs several round trips to the database (over a second
    from Lagos to Ireland), so doing it once per request made every click slow.
    min_size=0: nothing opens until the first request. prepare_threshold=None keeps
    it compatible with Supabase's transaction pooler.
    """
    return ConnectionPool(
        database_url,
        min_size=0,
        max_size=4,
        max_idle=60,
        kwargs={"row_factory": dict_row, "prepare_threshold": None},
        check=ConnectionPool.check_connection,
        open=True,
    )


def get_db(identity: CurrentIdentity, settings: SettingsDep) -> Iterator[psycopg.Connection]:
    """One transaction per request, run as the `authenticated` role with this user's id.

    Row Level Security then applies to every query, on top of the user_id filters in
    each route. Both settings are local to the transaction, so a reused connection
    never carries one user's identity into the next request.

    The same query checks the token's session still exists, so a token from a session
    that has signed out is refused at once instead of working until it expires (up to
    an hour). All three happen in one round trip; the session lookup runs before the
    switch to `authenticated`, which can't read auth.sessions.
    """
    with _pool(settings.database_url).connection() as conn, conn.transaction():
        claims = json.dumps({"sub": str(identity.user_id), "role": "authenticated"})
        row = conn.execute(
            """
            select exists (
                     select 1 from auth.sessions where id = %s and user_id = %s
                   ) as live,
                   set_config('request.jwt.claims', %s, true),
                   set_config('role', 'authenticated', true)
            """,
            (identity.session_id, identity.user_id, claims),
        ).fetchone()
        if not row["live"]:
            raise _unauthorized("Session expired or invalid")
        yield conn


Db = Annotated[psycopg.Connection, Depends(get_db)]
