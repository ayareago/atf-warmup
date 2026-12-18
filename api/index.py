"""Entrypoint for Vercel's Python runtime, which looks for a FastAPI instance named `app`."""

from app.main import app

__all__ = ["app"]
