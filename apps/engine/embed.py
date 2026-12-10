"""Fill an embedding column with vectors from OpenRouter (NVIDIA Nemotron by default), for semantic search.

Only rows whose column is null are embedded, so a run that stops halfway continues where it left off.
The vector is cut to --dimensions and normalized again: HNSW indexes `vector` up to 2,000 dimensions.
Usage:
  uv run --env-file .env embed.py --table items --text "name || '. ' || category" --dimensions 1024
  (the table needs an `id` column and an `embedding vector(1024)` column; see the search skill)
"""

import argparse
import json
import math
import os
import sys
import time
import urllib.error
import urllib.request

from psycopg import sql

from db import connect

URL = "https://openrouter.ai/api/v1/embeddings"
# Free and rate limited; check the id at openrouter.ai/models before relying on it. No personal data to :free models.
DEFAULT_MODEL = "nvidia/nemotron-3.5-embed-1b:free"


def embed(texts: list[str], model: str, dimensions: int) -> list[list[float]]:
    """One vector per text, cut to `dimensions` and normalized to length 1 (cosine distance stays meaningful)."""
    key = os.environ.get("OPENROUTER_API_KEY")
    if not key:
        sys.exit("OPENROUTER_API_KEY is not set")
    body = json.dumps({"model": model, "input": texts}).encode()
    request = urllib.request.Request(URL, body, {"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                data = json.load(response)["data"]
            break
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503) or attempt == 4:
                raise
            time.sleep(2**attempt)  # rate limited or busy: back off and retry
    vectors = []
    for item in sorted(data, key=lambda d: d["index"]):
        v = item["embedding"][:dimensions]
        norm = math.sqrt(sum(x * x for x in v)) or 1.0
        vectors.append([x / norm for x in v])
    return vectors


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--table", required=True, help="table in the public schema")
    parser.add_argument("--text", required=True, help="SQL expression that builds the text to embed")
    parser.add_argument("--column", default="embedding")
    parser.add_argument("--dimensions", type=int, default=1024)
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--batch", type=int, default=64)
    args = parser.parse_args()

    table, column = sql.Identifier("public", args.table), sql.Identifier(args.column)
    # --text is SQL written by whoever runs this script by hand, never input from the app.
    pending = sql.SQL("select id, {} from {} where {} is null order by id limit %s").format(
        sql.SQL(args.text), table, column
    )
    update = sql.SQL("update {} set {} = %s::vector where id = %s").format(table, column)

    done = 0
    with connect() as con:
        while True:
            rows = con.execute(pending, [args.batch]).fetchall()
            if not rows:
                break
            vectors = embed([text or "" for _, text in rows], args.model, args.dimensions)
            with con.cursor() as cur:
                cur.executemany(update, [(str(v), row_id) for (row_id, _), v in zip(rows, vectors)])
            con.commit()  # each batch is kept: a stop or a crash loses only the current batch
            done += len(rows)
            print(f"{done:,} rows embedded")
    print(f"done: {done:,} rows")


if __name__ == "__main__":
    main()
