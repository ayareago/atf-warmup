import psycopg
from fastapi import APIRouter, HTTPException, status

from app.deps import SettingsDep

router = APIRouter(tags=["health"])


@router.get("/health")
def health(settings: SettingsDep) -> dict[str, str]:
    """Touches the database, so a daily ping also keeps the free Supabase project awake."""
    try:
        with psycopg.connect(settings.database_url, prepare_threshold=None) as conn:
            conn.execute("select 1")
    except psycopg.Error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Database unavailable") from None
    return {"status": "ok"}
