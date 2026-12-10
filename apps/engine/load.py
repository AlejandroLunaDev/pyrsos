"""Load a raw CSV into a staging table, every column as text, with COPY (fast even for millions of rows).

Normalizing is a separate step in SQL (sql/*.sql, run with run_sql.py): staging keeps the file exactly as it came,
so a bad cast is fixed in SQL and re-run, never by loading the file again.
Usage: uv run --env-file .env load.py data/movies.csv movies   ->  staging.movies (dropped and created again)
"""

import csv
import re
import sys

from psycopg import sql

from db import connect


def column_name(header: str) -> str:
    name = re.sub(r"[^a-z0-9]+", "_", header.strip().lower()).strip("_")
    return name or "column"


def main(path: str, table: str) -> None:
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", table):
        sys.exit("The table name must be lowercase letters, digits and underscores")

    with open(path, newline="", encoding="utf-8-sig") as file:
        headers = next(csv.reader(file))
    columns = [column_name(h) for h in headers]
    if len(set(columns)) != len(columns):
        sys.exit(f"Two headers become the same column name: {columns}")

    target = sql.Identifier("staging", table)
    with connect() as con, con.cursor() as cur:
        cur.execute("create schema if not exists staging")
        # Staging is outside the API's reach: no RLS needed, nothing exposes this schema.
        cur.execute(sql.SQL("drop table if exists {}").format(target))
        cur.execute(
            sql.SQL("create table {} ({})").format(
                target, sql.SQL(", ").join(sql.SQL("{} text").format(sql.Identifier(c)) for c in columns)
            )
        )
        copy = sql.SQL("copy {} from stdin with (format csv, header true)").format(target)
        with open(path, "rb") as file, cur.copy(copy) as pipe:
            while chunk := file.read(1 << 20):
                pipe.write(chunk)
        cur.execute(sql.SQL("select count(*) from {}").format(target))
        print(f"staging.{table}: {cur.fetchone()[0]:,} rows, columns {columns}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
