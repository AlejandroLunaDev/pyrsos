"""Look at a dataset before building anything: columns, types, row count, nulls, distinct values and sample rows.

DuckDB reads the file from disk, so a multi-GB CSV never has to fit in memory or be opened in an editor.
Usage: uv run inspect_data.py data/movies.csv  (CSV, TSV, Parquet, JSON or JSONL)
"""

import sys

import duckdb


def main(path: str) -> None:
    con = duckdb.connect()
    literal = path.replace("'", "''")
    reader = f"read_csv_auto('{literal}')" if path.lower().endswith((".csv", ".tsv")) else f"'{literal}'"
    con.execute(f"create view data as select * from {reader}")

    total = con.execute("select count(*) from data").fetchall()[0][0]
    print(f"{path}: {total:,} rows\n")

    print(f"{'column':30} {'type':12} {'nulls':>8} {'distinct':>10}  sample")
    for name, kind, *_ in con.execute("describe data").fetchall():
        q = '"' + name.replace('"', '""') + '"'
        nulls, distinct, sample = con.execute(
            f"select count(*) filter (where {q} is null), approx_count_distinct({q}), any_value({q}::varchar) from data"
        ).fetchall()[0]
        print(f"{name[:30]:30} {kind[:12]:12} {nulls:>8,} {distinct:>10,}  {str(sample)[:60]}")

    print("\nFirst 5 rows:")
    for row in con.execute("select * from data limit 5").fetchall():
        print(" | ".join(str(v)[:40] for v in row))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
