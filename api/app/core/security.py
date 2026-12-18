"""Checks Supabase access tokens with the project's public signing keys (JWKS).

Supabase docs: https://supabase.com/docs/guides/auth/jwts
Requires asymmetric JWT signing keys to be turned on in the Supabase project.
"""

from functools import lru_cache
from typing import Protocol

import jwt
from jwt import PyJWKClient

from app.core.config import Settings

ALLOWED_ALGORITHMS = ["ES256", "RS256"]


class InvalidTokenError(Exception):
    """The token is missing, expired, forged or meant for someone else."""


class SigningKeySource(Protocol):
    def get_signing_key_from_jwt(self, token: str): ...


@lru_cache
def _jwks_client(url: str) -> PyJWKClient:
    return PyJWKClient(url, cache_keys=True)


def verify_access_token(
    token: str, settings: Settings, key_source: SigningKeySource | None = None
) -> str:
    """Return the user id (`sub`) from a valid Supabase access token."""
    source = key_source or _jwks_client(settings.jwks_url)
    try:
        signing_key = source.get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=ALLOWED_ALGORITHMS,
            audience=settings.jwt_audience,
            issuer=settings.jwt_issuer,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except jwt.PyJWTError as exc:
        raise InvalidTokenError(str(exc)) from exc
    return claims["sub"]
