import os

from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse
from psycopg import errors

from app.routers import health, items, lists, sharing

# The interactive docs list every route. Handy in development; hidden on the live site.
_docs = os.environ.get("VERCEL_ENV") != "production"

app = FastAPI(
    title="Team 64 to-do API",
    docs_url="/api/docs" if _docs else None,
    openapi_url="/api/openapi.json" if _docs else None,
    redoc_url=None,
)

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    # Answers hold one person's lists: never keep them in a shared cache.
    "Cache-Control": "no-store",
}


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    for name, value in SECURITY_HEADERS.items():
        response.headers.setdefault(name, value)
    return response


# Caps and rate limits are enforced by the database (see the security_hardening
# migration); these turn its errors into clear answers instead of a 500.
@app.exception_handler(errors.ProgramLimitExceeded)
async def cap_reached(request: Request, exc: errors.ProgramLimitExceeded):
    return JSONResponse({"detail": exc.diag.message_primary}, status_code=409)


@app.exception_handler(errors.ConfigurationLimitExceeded)
async def rate_limited(request: Request, exc: errors.ConfigurationLimitExceeded):
    return JSONResponse(
        {"detail": exc.diag.message_primary}, status_code=429, headers={"Retry-After": "60"}
    )


api = APIRouter(prefix="/api")
api.include_router(health.router)
api.include_router(lists.router)
api.include_router(items.router)
api.include_router(sharing.router)
app.include_router(api)
