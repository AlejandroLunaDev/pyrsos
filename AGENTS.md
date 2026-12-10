# AGENTS.md

A pnpm + Turborepo monorepo, run from the root. These rules are decided: follow them, never invent another pattern
mid-build. When a module is needed, copy the example module (`items`) and rename it; when the challenge is clear, delete
`items` (web feature, API module, migration, seed, contract types).

Each app also has its own `AGENTS.md` (`apps/web`, `apps/api`, `apps/engine`): read it before working in that app,
since some tools load only this root file.

## Layout

| Path | What it holds | Deploy |
|---|---|---|
| `apps/web` | Next.js 16: pages, Server Actions, and in web-only mode the database access | Vercel |
| `apps/api` | NestJS 12, full mode only: the only door to the database | Render (`render.yaml`) |
| `apps/engine` | Python (uv), run by hand: inspect, load and normalize datasets, embeddings, scraping | none |
| `packages/contracts` | Hand-written types of what the API answers: `Page<T>`, `ApiErrorBody`, each module's shapes | none |
| `supabase/migrations` | The only place the schema changes | `supabase db push` |

## Pick a mode in the first minutes

- **Web only** (default when there are no accounts): Next reads Postgres itself through `apps/web/shared/db.ts`.
  Delete `apps/api`, `render.yaml`, `apps/web/shared/api.ts`, `apps/web/features/auth`, `apps/web/proxy.ts`,
  `apps/web/app/auth`, `apps/web/app/me` and the users/sessions migration. Accounts anyway: the `auth-web-only` skill.
- **Full**: a backend is needed (several clients, long jobs, webhooks, websockets, heavy logic). The web calls the API from
  its server (`apps/web/shared/api.ts`); delete `apps/web/shared/db.ts`. Each web `repository.ts` keeps its signature
  and its body calls the API, which runs the SQL (`publicApi("/items", { query })` for shared reads, `mine()` for the
  person's own data). Full mode is required whenever the product needs accounts.
- No dataset or scraping in the challenge: delete `apps/engine`.

## Commands (always from the root, always pnpm)

- `pnpm dev` runs every app (web 3000, api 3001); `pnpm --filter web dev` runs one.
- `pnpm check` runs typecheck, lint, test and build: it must pass before a lane's PR is merged.
- Add a dependency to one app: `pnpm --filter <app> add <pkg>`. Never npm or yarn.

## Architecture

- Screaming architecture, one pattern everywhere. Folders are business areas, never technical layers; no DDD,
  hexagonal, ports or generic base classes.
- Web: `app/` only routes (a `page.tsx` renders a page from a feature), `features/<area>/` holds `pages/`,
  `components/`, `repository.ts` (server-only data access), `schema.ts` (zod), `actions.ts` (Server Actions);
  `shared/` holds what has no area (db, api, ui). A feature imports another only through what that one exports.
- API: `src/modules/<area>/` with `<area>.controller.ts`, `.repository.ts` (SQL), `.schema.ts` (zod), `.errors.ts`,
  `.module.ts`; `src/core/` holds config, database, http and auth.
- An app never imports another app. Something goes to `packages/` only when two apps use it; `contracts` holds types
  only (no runtime code), so nothing needs a build.

## Data and rendering (web)

- Pages read data in Server Components; writes go only through Server Actions. Never fetch page data in the browser:
  no SWR, no React Query, no `fetch` in an effect. Route handlers are only for what is not a page (the chat stream,
  webhooks, auth callbacks).
- `'use client'` only for state, events or browser APIs. Independent reads start together (`Promise.all`).
- A read that takes a runtime value (searchParams, cookies) sits inside `<Suspense>`; the value is passed as an
  argument to a cached function.
- Cache: shared reads use `"use cache"` + `cacheLife(...)` + `cacheTag(<area>)`; every Server Action that changes that
  data calls `updateTag(<area>)`. Per-user data is never cached across users (`"use cache: private"` or no cache).
- Every section has `error.tsx`; slow parts get a `<Suspense>` fallback; every list has an empty state; every image a
  fallback.

## Lists, search, filters and pagination

Copy `items`. The rules it encodes:
- **The URL is the state**: search (`s`), filters, `sort` and `page` live in searchParams, so back, reload and shared
  links keep them. Filters are a GET `<Form>` from `next/form`; links build URLs with the feature's `*Href` helper.
- **Everything runs in Postgres**, never in the browser: filters combine with AND before the page; `limit`/`offset`
  with `page` (from 1) and `pageSize` (default 20, max 100); the answer is `Page<T>` with the real `total`; a page past
  the end comes back empty with the total.
- `sort` is a closed list, mapped to SQL in code (never interpolated from input); the `id` is always the last
  tiebreaker. A rating-like sort weighs the vote count (a 10 from 2 votes never tops a 9 from 2,000).
- searchParams are parsed with zod and fall back to defaults; the API instead answers a bad query with 400
  `validation_failed`.
- Text search: `ilike` with `likeLiteral()` and a trigram index; semantic or "smart" search: the `search` skill.

## Database

- Supabase Postgres through postgres.js, plain SQL with the tagged template (values are always parameters). No ORM.
- Schema changes only as new files in `supabase/migrations` (`pnpm supabase migration new <name>`), applied with
  `pnpm supabase db push`. Never change the schema by hand.
- RLS on every table in `public`. Only the server connects (it bypasses RLS), so a table with no policy is closed to
  the browser; add policies only for what the browser reads with the publishable key.
- postgres.js returns `numeric` as a string and `timestamptz` as a Date: cast in SQL to what the contract says.
- Web on Vercel: transaction pooler (6543, `prepare: false`). API on Render and the engine: session pooler (5432).

## Errors and validation

- Validate with zod at every boundary: searchParams, Server Action input, API query/body/params, model output.
- API error body: `{ error: { statusCode, code, message, details? } }`. Each module names its errors in
  `<area>.errors.ts` (`new ApiError(404, 'item_not_found', ...)`); clients branch on `code`, never on the message. A
  malformed id is the resource's 404. Unexpected errors are 500 `internal_error`, logged, never with their detail.

## Security

- Secrets only in server env vars (`.env.local`, `.env`, Vercel, Render); only `.env.example` files are committed.
  `NEXT_PUBLIC_*` reaches the browser: only the Supabase URL, the publishable key and the Mapbox public token go there.
- The API accepts only the web's server (`x-internal-secret`) and, by default, only with a session. `@Public()`: no
  session, secret still required (shared reads, sign-in). `@OpenToBrowsers()`: neither (the health check only).
- Accounts (full mode): the ported Arandu design in `apps/api/src/modules/auth` and `apps/web/features/auth`. The API
  owns users and sessions; Supabase only proves the Google identity once; the browser holds one sealed HttpOnly
  cookie, never a token. Per-user reads go through `mine()`/`api()` in `shared/api.ts`; shared reads through
  `publicApi()`. Every new signed-in route goes in `apps/web/proxy.ts`'s matcher, or its session is not refreshed.
- Text sent to a model is validated and capped; its output is treated as untrusted.

## Tools already chosen

- AI: OpenRouter (chat: `apps/web/app/api/chat/route.ts`; embeddings: NVIDIA Nemotron, `apps/engine/embed.py`).
- Datasets: `apps/engine` (DuckDB to inspect, COPY to load, SQL to normalize). Scraping: Firecrawl. Maps: Mapbox.
- 3D models: Blender through the `blender` MCP (Blender must be open with its MCP add-on).
- PWA: always installable through `apps/web/app/manifest.ts`, `public/icon-192.png`, `public/icon-512.png` and
  `app/apple-icon.png`; rename it and replace the icons with the product's. No service worker unless the challenge
  needs offline.
- Each one has a skill in `.claude/skills/` with the exact steps: `dataset`, `scraping`, `search`, `maps`.

## Tests

- Only where logic can break the demo silently: parsing, ranking, money, permissions, validation. Co-located
  `*.spec.ts` (API, Vitest). No UI tests; the `tester` agent covers flows in a browser.

## Hackathon mode

A timed build, solo, judged on a working demo and a pitch. The owner keeps the clock and calls every checkpoint and the
freeze. A working, deployed demo beats everything else.

### Authority
- Commit, push, open and merge PRs, and deploy without asking.
- Never touch the kit's own files (`CLAUDE.md`, `.claude/`, `.gemini/`, `.agents/`, `.mcp.json`, `claude.ps1`, `orca.yaml`) unless asked.
- Ask only when a choice changes what gets built; otherwise pick the sensible default and say it in one line.
- Never touch anything named `*prod*`, the Arandu repositories or Supabase projects not created for this challenge.

### Workflow: light IDD, one issue and one PR per worktree
- A worktree is a lane of work, not a task: it holds several related tasks, and its PR can be large. Never open an
  issue or a PR per task.
- Start a lane: `gh issue create` with what, why and the acceptance criteria as a checklist; work in its worktree on
  branch `<type>/<issue#>-<slug>`; commit as you go (Conventional Commits).
- Deliver a lane: `pnpm check` passes, then `gh pr create` with `Closes #N` and what was checked, then
  `gh pr merge --squash --delete-branch` at once. No waiting for review; `main` must always build and deploy.
- One writer per worktree. Before merging, pull `main` and resolve conflicts in the lane's branch.
- Small fixes on `main` itself (a typo, a config value) need no issue.

### How to build
- Smallest thing that fully works, then the next. One user flow, end to end, before any polish.
- Deploy as soon as one flow works, then after each working step, so a working version is always live.
- Never cut: input validation at every boundary, secrets only in server-side env vars (never in code, commits or the
  browser), basic accessibility (labels, contrast, keyboard).
- No new dependency for a few lines.

### Stack and architecture
- Decided above (layout, modes, architecture, lists, data, errors, security): follow it, never invent another
  pattern mid-build. New modules start as a copy of the `items` example.
- First decision of the day, in one line to the owner: **web-only** or **full** mode, and whether `apps/engine` stays.
- Accounts needed: full mode, with the ported Arandu auth (API-owned users and sessions, Google through Supabase).
  Only if the owner chooses web-only with accounts: the `auth-web-only` skill.
- Situational recipes are skills in `.claude/skills/`: `dataset`, `scraping`, `search`, `maps`, `auth-web-only`.
  Load the matching one before starting that kind of work; a tool that does not load skills reads
  `.claude/skills/<name>/SKILL.md` directly.

### Services
- **GitHub**: the public repo already exists: `new.ps1` created it and pushed the kit as its first commit. Work arrives
  only through lanes (issue, worktree, PR; see Workflow). Run `gh` and `git push` yourself.
- **Vercel** (web): one project with Root Directory `apps/web`, linked once (`vercel link`, `vercel git connect`), so
  every push to `main` deploys. Env vars with `vercel env add <NAME> production`. Check the live URL after each deploy.
- **Render** (full mode only): the API from `render.yaml` (Blueprint, free plan, Virginia). Set its `sync: false` env
  vars in the dashboard; `INTERNAL_SECRET` is the same value in Vercel and Render. The free instance sleeps after 15
  idle minutes and wakes in about a minute: open `/health` before the pitch.
- **Supabase**: a new project for this challenge only (us-east-1), driven by the CLI from the root: `pnpm supabase
  link`, migrations in `supabase/migrations`, `pnpm supabase db push`. RLS on every table. Publishable key in the
  browser, secret key only on the server.

### Tests and review
Checks exist to protect the demo, never to slow it down.
- Tests: only for logic that can break the demo silently (parsing, calculations, validation, permissions). Test-first
  is optional. No UI tests; the `tester` agent covers the flow in a browser.
- `revisor` and `tester` are Claude Code agents (`.claude/agents/`); in another tool, follow that file's
  instructions yourself, or in a second session.
- `revisor` (read-only): when the owner asks. Only demo blockers.
- `tester`: after a deploy that changes the main flow, and a final pass on the live URL when the owner calls the freeze.
- Freeze: no new features. Fix only what `revisor` or `tester` reported as a blocker, deploy, check the live URL.
- Skip a check when the owner says the clock is tight; never skip the final tester pass on the live URL.

### Replies
- Short. What changed, what to check, what is next.
- Code, comments, commits and docs in English; UI copy in the language the challenge asks for.
