from fastapi import APIRouter, FastAPI

from app.routers import health, items, lists

app = FastAPI(
    title="Team 64 to-do API",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)

api = APIRouter(prefix="/api")
api.include_router(health.router)
api.include_router(lists.router)
api.include_router(items.router)
app.include_router(api)
