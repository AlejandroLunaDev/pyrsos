# AGENTS.md

Python 3.12 with uv, run by hand from this folder; never deployed, never called by the app. It writes to the database;
the app only reads what it loaded. Delete the folder if the challenge has no dataset and no scraping.

| Script | What it does |
|---|---|
| `inspect_data.py <file>` | Columns, types, nulls, distinct values and samples of any size file (DuckDB) |
| `load.py <file.csv> <name>` | The raw file into `staging.<name>`, every column as text, with COPY |
| `run_sql.py sql/<name>.sql` | The normalization from staging to the app's tables, in one transaction |
| `embed.py --table ... --text ...` | Fills an embedding column through OpenRouter (Nemotron), resumable |

- Run with `uv run --env-file .env <script>`; `.env` has `DATABASE_URL` (session pooler, 5432), `OPENROUTER_API_KEY`,
  `FIRECRAWL_API_KEY`. Data files live in `data/` (git-ignored).
- Dependencies: `uv add <pkg>`. DuckDB and SQL instead of pandas.
- The steps are in the `dataset`, `scraping` and `search` skills.
