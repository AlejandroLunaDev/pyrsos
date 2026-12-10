---
name: dataset
description: Work with a dataset the challenge provides (CSV, TSV, Parquet, JSON; any size) - inspect it, load it into Supabase Postgres, normalize it with SQL. Use before building any screen on top of provided data, and whenever a file of data arrives.
---

# Datasets: inspect, load, normalize

All in `apps/engine` (Python 3.12, uv). Run from `apps/engine`; secrets in `apps/engine/.env` (`DATABASE_URL` = the
session pooler, port 5432). Data files go in `apps/engine/data/` (git-ignored: never commit a dataset).

## 1. Inspect first, always (the first 10 minutes)

```
uv run inspect_data.py data/<file>
```

Columns, DuckDB's guessed types, row count, nulls, distinct values, a sample and 5 rows, without loading the file into
memory. Never open a large file in an editor. Before writing any UI, write down in the lane's issue:
- which columns the product needs, and which are missing (images, dates, ids) — never design for a field that is not
  there;
- dirty values: empty strings, `|`- or `,`-separated lists, JSON inside a column, mixed date formats, ratings out of
  range, duplicated ids;
- what a "good" row is, and how many rows pass.

For a question the summary does not answer, ask DuckDB directly: `uv run python -c "import duckdb; print(duckdb.sql(\"select ... from 'data/x.csv'\").fetchall())"`.

## 2. Load raw into staging

```
uv run --env-file .env load.py data/<file>.csv <name>
```

Creates `staging.<name>` with every column as `text` (headers become snake_case) and fills it with COPY. Staging keeps
the file as it came; it is never read by the app. Parquet or JSON: convert first with DuckDB
(`copy (select * from 'data/x.parquet') to 'data/x.csv' (header)`).

## 3. Normalize with SQL

1. The app's tables are a migration: `pnpm supabase migration new <name>` (from the repo root), typed columns,
   constraints, RLS on, an index per filter the UI offers. `pnpm supabase db push`.
2. The transform is `apps/engine/sql/<name>.sql`: `insert into public.<table> (...) select ... from staging.<name>`
   with the casts and cleaning (`nullif(trim(x), '')`, `::numeric`, `string_to_array(genres, '|')`, `to_date(...)`),
   `where` to drop bad rows, `on conflict do nothing` for duplicates. Start with `truncate public.<table>` so the
   script can run again.
3. `uv run --env-file .env run_sql.py sql/<name>.sql` runs it in one transaction: all or nothing.
4. Check counts: rows in staging vs rows kept, and why the rest were dropped. Say it in the PR.

## Rules

- Measure before loading: Supabase free tier is 500 MB. A big file: load only the columns the product uses.
- Lists inside a column (genres, tags) become a `text[]` column with a GIN index, or a join table if they need data.
- Numbers that rank (ratings, votes) keep their count next to them, so the app can weigh them.
- pandas is not needed; DuckDB and SQL do it faster.
