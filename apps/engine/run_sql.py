"""Run SQL files in one transaction: the normalization from staging to the app's tables (sql/*.sql).

Everything or nothing: a failing statement rolls the whole run back, so the app's tables never end half-loaded.
Usage: uv run --env-file .env run_sql.py sql/movies.sql [more.sql ...]
"""

import sys

from db import connect


def main(paths: list[str]) -> None:
    with connect() as con, con.cursor() as cur:
        for path in paths:
            with open(path, encoding="utf-8") as file:
                cur.execute(file.read())
            print(f"{path}: done ({cur.rowcount} rows in its last statement)")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
