import os
import sys

import psycopg


def connect() -> psycopg.Connection:
    """The database in DATABASE_URL (apps/engine/.env): Supabase's session pooler, port 5432."""
    url = os.environ.get("DATABASE_URL")
    if not url:
        sys.exit("DATABASE_URL is not set: run with `uv run --env-file .env ...`")
    return psycopg.connect(url, autocommit=False)
