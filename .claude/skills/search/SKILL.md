---
name: search
description: Smart search over the app's data - full-text, filters parsed from natural language, and semantic search with embeddings (pgvector + NVIDIA Nemotron via OpenRouter), combined into one ranked list. Use when users must find things by meaning ("80s horror", "sad-ending dramas", "like Interstellar"), not only by exact words.
---

# Smart search: structured filters + text + meaning

Judges test with queries of growing difficulty: an exact title, a misspelling, a filter in words ("rated above 8",
"from the 80s"), a mood ("sad ending"), a similarity ("like X"). One technique never passes them all. Build on the
`items` list (URL state, filters and paging in Postgres, weighted rating) and add, in this order:

## 1. Filters the user says in words (LLM query parsing)

Before searching, one cheap model call turns the text into the list's own filters:
`"sci-fi rated above 8 from the 90s"` -> `{ genre: "sci-fi", minRating: 8, yearFrom: 1990, yearTo: 1999, s: undefined }`.
- In the web's server (or the API), `generateObject`/`generateText` from the AI SDK through OpenRouter, with a zod
  schema of exactly the filters the list supports; validate the output with the same zod schema as the URL.
- Redirect to the list URL with those filters, so the user sees (and can edit) what was understood.
- The rest of the text (the mood, the "like X") goes on to step 3.

## 2. Text: typos and partial words

`pg_trgm` is already enabled (`items` migration): `similarity(name, $1)` and `name % $1` find misspellings; add a GIN
`gin_trgm_ops` index per searched column. For long text, a generated `tsvector` column with a GIN index and
`websearch_to_tsquery`.

## 3. Meaning: embeddings

Migration:

```sql
create extension if not exists vector with schema extensions;
alter table public.items add column embedding extensions.vector(1024);
create index items_embedding on public.items using hnsw (embedding extensions.vector_cosine_ops);
```

- HNSW indexes `vector` up to 2,000 dimensions (`halfvec` up to 4,000). Nemotron returns 2048 (1b) or 4096 (8b):
  `embed.py` cuts to `--dimensions` and normalizes again. Use 1024.
- Fill it: `uv run --env-file .env embed.py --table items --text "name || '. ' || category || '. ' || coalesce(overview, '')" --dimensions 1024`.
  Put in the text every field that carries meaning (title, genres, overview, keywords, director, cast).
- Model: `nvidia/nemotron-3.5-embed-1b:free` (free, rate limited; check the id at openrouter.ai/models first; never
  send personal data to a `:free` model). The query must be embedded with the SAME model and dimensions: call
  `POST https://openrouter.ai/api/v1/embeddings` from the server, then cut and normalize the vector the same way.
- Query: `order by embedding <=> $1::extensions.vector limit 50` (cosine distance; similarity = 1 - distance).
- "Like X": use X's stored embedding as the query vector, excluding X.

## 4. One ranked list (hybrid)

Score = `0.6 * semantic + 0.3 * text + 0.1 * weighted rating`, each normalized to 0-1, over the candidates that pass the
structured filters (filters first, always in SQL). Tune the weights against the judges' kind of queries; show the
match reason when cheap ("same director", "matches: horror, 1980s").

## Checks

Write 6 queries of growing difficulty from the challenge text before building, and run them after each change (the
`tester` agent can). A result list that ignores a stated filter ("above 8" showing a 6.4) is a failed query.
