---
name: scraping
description: Get data from websites with Firecrawl (scrape a page, map or crawl a site, extract structured data). Use when the challenge needs data that is only on the web. Never write a custom scraper or a headless-browser crawler.
---

# Scraping with Firecrawl

Firecrawl is the chosen tool (Arandu built its own engine first and ended up on Firecrawl). Credits are limited: map
first, then scrape only what is needed, and cache every result to a file so a re-run costs nothing.

## Setup (once)

```
cd apps/engine && uv add firecrawl
```

`FIRECRAWL_API_KEY` in `apps/engine/.env`. Package `firecrawl` (4.60.0 on 2026-12-07), client `Firecrawl`.

## Use

```python
import json, os, pathlib
from firecrawl import Firecrawl

app = Firecrawl(api_key=os.environ["FIRECRAWL_API_KEY"])

links = app.map(url="https://example.com", limit=200)          # the site's URLs, cheap: pick before scraping
page = app.scrape("https://example.com/item/1", formats=["markdown"])   # one page as markdown
site = app.crawl(url="https://example.com/catalog", limit=50, poll_interval=1, timeout=300)  # waits for the job
```

- Structured fields: `app.agent(prompt="...", schema=MyPydanticModel)`. Check the current option names with
  `help(app.scrape)` / `help(app.agent)` before relying on them (the JSON format name was not confirmed).
- Save each raw response under `apps/engine/data/scrape/<slug>.json` before parsing, and skip URLs already saved.
- Then treat the result as a dataset: flatten to CSV and follow the `dataset` skill (staging, SQL normalize).

## Rules

- Run with `uv run --env-file .env <script>.py`, by hand, never from the app at request time.
- Respect the site's terms and robots; scrape public data only, no logins, no personal data.
- An official MCP exists (`npx -y firecrawl-mcp`) for exploring a site interactively; scripts stay the source of
  truth for what gets loaded.
