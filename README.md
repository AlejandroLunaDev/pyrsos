<div align="center">

<img src="apps/web/public/brand/logo-app.svg" width="96" alt="Fogo à Vista logo">

# Pyrsos · Fogo à Vista

**Fire alerts for municipal fire brigades in Brazil.**<br>
INPE's raw heat spots become one screen: the fires in my municipality now, which ones matter most and why, an alert
the team reads on WhatsApp, and Faísca, a brigadista llama who answers from the data and prepares the dispatch.

[![Live app](https://img.shields.io/badge/app-pyrsos--pi.vercel.app-3e5c3a?style=for-the-badge)](https://pyrsos-pi.vercel.app)
[![API](https://img.shields.io/badge/API-health-b5651d?style=for-the-badge)](https://pyrsos-api.onrender.com/health)
[![Hack Brasil 2026](https://img.shields.io/badge/Hack%20Brasil%202026-Fogo%20%C3%A0%20Vista-d63a2a?style=for-the-badge)](#what-it-does)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/05-mapa.png" width="200" alt="Team map with the municipality's fires"><br><sub><b>Map</b> · fires and heat by priority</sub></td>
    <td align="center"><img src="docs/screenshots/06-foco.png" width="200" alt="A fire's detail with the priority explained"><br><sub><b>Por que é alta?</b> · the score, factor by factor</sub></td>
    <td align="center"><img src="docs/screenshots/08-aviso.png" width="200" alt="Public alert page"><br><sub><b>Aviso</b> · a link and a WhatsApp text</sub></td>
    <td align="center"><img src="docs/screenshots/09-faisca.png" width="200" alt="Chat with Faísca"><br><sub><b>Faísca</b> · answers only from the data</sub></td>
  </tr>
</table>

</div>

## What it does

| Challenge item | In Pyrsos |
|---|---|
| 1. Real INPE ingestion | The API downloads INPE's daily CSVs (today and the 2 days before) every 10 minutes and when it starts, cleans them and upserts by INPE id |
| 2. View by municipality | Accent- and typo-tolerant search ("pecone" finds Poconé); fires on a Mapbox map and in a list, with local time, biome, days without rain, fire risk and FRP |
| 3. Explained priority | Every fire is alta, média or baixa from a weighted score; the screen shows the rule and each fire's breakdown |
| 4. Team alert | One tap freezes the municipality's alta fires into a public page (`/aviso/[id]`) and a ready-to-send WhatsApp text, with distances from the brigade's base |
| 5. Live demo + README | The links above, and this file |
| Optional: AI assistant | Faísca answers with SQL tools over the real data, remembers the person, and proposes dispatches the coordinator confirms |
| Optional: monthly report | By day, priority and biome, the team's dispatches, and a short analysis written by a model over those totals only |

Beyond the brief: teams with coordinator and brigadista roles, invitations by link or Google e-mail, dispatches with a
status flow and a message trail, real-time notifications, the team's live location during a dispatch, brigade bases,
current weather, a profile with onboarding, and an installable mobile PWA.

## How a fire is prioritized

<img src="apps/web/public/brand/flame-alta.png" width="28" alt=""> <img src="apps/web/public/brand/flame-media.png" width="28" alt=""> <img src="apps/web/public/brand/flame-baixa.png" width="28" alt="">

INPE's files are noisy, so three cleanups come first:

- **Repeated detections are one fire.** GOES-19 reports the same pixel every 10 minutes (79% of its rows repeat).
  Detections of the same point (to ~100 m) in the same municipality are grouped; the fire keeps its first and last time
  seen and how many times it was detected.
- **Missing values stay missing.** `-999` and blanks become "sem dado", never zero.
- **Same-day risk is filled from the municipality.** INPE fills `risco_fogo` and `numero_dias_sem_chuva` only the next
  day. A fire without them takes its municipality's latest complete data from the last 7 days, and the screen says so
  ("estimado, dados de 08/12").

Then each fire gets a score from 0 to 1:

| Factor | Weight | From |
|---|---|---|
| Fire risk | 0.40 | INPE's `risco_fogo` (0-1) |
| Dryness | 0.25 | `min(days without rain, 30) / 30` |
| Persistence | 0.20 | Half how often it was seen (12 detections or more = 1), half how recent it is (now = 1, 24 h ago = 0) |
| Intensity | 0.15 | FRP percentile within the same satellite over 7 days (GOES-19's median FRP is ~87 MW and NOAA's 5-7 MW, so raw FRP is not comparable) |

A fire INPE has not filled yet takes the median risk and days without rain of its municipality's latest day with
data. A factor still without data counts as a neutral 0.5 and the screen says "sem dado". **Alta ≥ 0.65,
média ≥ 0.40**, otherwise baixa. The API sends the rule and each fire's factors with every answer, so the screen explains
the same numbers the ranking used.

## Faísca, the brigadista llama

<table>
  <tr>
    <td width="55%" valign="top">

Faísca is an assistant built for the brigade, not a general chatbot.

- **Every number comes from a tool.** It calls SQL-backed tools for fires and their factors, a fire's detail, the
  hottest municipalities, current weather, my dispatches, the team's members and **who is free right now**. Without
  data, it says it has none.
- **It never dispatches alone.** "Manda a Ana pro foco mais urgente" becomes a card with the fire or place, the
  brigadistas and a reason. The coordinator confirms with one tap, and the brigadistas get a live notification.
- **It remembers the person, in four layers:** the profile (from SQL), the conversation (recent messages plus a running
  summary), one episode per conversation, and lasting facts. Episodes and facts are embedded (NVIDIA Nemotron,
  `halfvec(1024)`) and recalled by meaning, words and recency. A new fact that contradicts an old one updates it
  instead of adding a twin.
- **The person controls it.** "O que a Faísca lembra de você" lists every fact and episode, and each one can be
  deleted.

</td>
    <td align="center" valign="top"><img src="docs/screenshots/10-memoria.png" width="220" alt="What Faísca remembers"></td>
  </tr>
</table>

## Real time

Every module reports its events through one notifications service. A single catalog holds their pt-BR text: dispatch
created, status changed, destination changed, new message, team alert, member joined. Each notification is stored for
the in-app list and pushed live over a WebSocket.

The browser still holds no token. The web's server asks the API for a one-time ticket (60 s), and the browser opens
`wss://…/realtime?ticket=…` with it. The socket only receives, and only the owner's notifications.

## From sign-in to the first team

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-entrar.png" width="180" alt="Sign-in"><br><sub>Google or guest</sub></td>
    <td align="center"><img src="docs/screenshots/02-onboarding.png" width="180" alt="Choose a role"><br><sub>Coordinator or brigadista</sub></td>
    <td align="center"><img src="docs/screenshots/03-equipe.png" width="180" alt="Create the team"><br><sub>Municipalities burning today</sub></td>
    <td align="center"><img src="docs/screenshots/04-perfil.png" width="180" alt="Profile and avatar"><br><sub>Name and llama avatar</sub></td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
  B[Browser · PWA] -- "pages, Server Actions<br>one sealed HttpOnly cookie" --> W[Next.js 16 on Vercel]
  W -- "x-internal-secret<br>server to server" --> A[NestJS API on Render]
  B -. "wss /realtime<br>one-time ticket" .-> A
  A --> D[(Supabase Postgres<br>RLS on · pgvector · pg_trgm)]
  A -- "every 10 min" --> I[INPE daily CSV]
  A --> X[IBGE · Open-Meteo · OpenRouter]
```

- **Monorepo** (pnpm + Turborepo): `apps/web`, `apps/api`, `packages/contracts` (the API's response types, shared by
  both apps), `supabase/migrations` (the only place the schema changes).
- **The API is the only door to the database.** Plain SQL through postgres.js, every value a parameter, no ORM. All
  ranking, filtering, search and pagination run in Postgres.
- **Sessions are the API's own.** Supabase only proves the Google identity once. The API then issues a 15-minute access
  token and a rotating refresh token, stored only as a hash. Reusing a spent token ends the session. Sessions end after
  30 idle days and after 90 days in any case. Guests can use the app and become a Google account later.
- **Validation at every boundary** with zod: query strings, bodies, INPE rows, Open-Meteo and every model output. Errors
  have a stable shape, `{ error: { statusCode, code, message } }`.
- **The model never makes up numbers.** Faísca reads them from tools; the report's analysis is written only from SQL
  totals and cached per input; the alert text is built from the numbers without a model.

## Data model

| Table | Holds |
|---|---|
| `municipalities` | The 5,571 IBGE municipalities, an unaccented name for search, bounding box and outline |
| `fires` | One row per INPE detection: time (UTC plus the state's time zone), satellite, risk, days without rain, precipitation, FRP and its per-satellite percentile |
| `ingestions` | Every file each run loaded: rows, inserted, updated, skipped, errors |
| `users`, `sessions`, `session_refresh_tokens` | Accounts (Google or guest) and their sessions; profile fields on `users` |
| `teams`, `team_members`, `team_invites` | Brigades, one municipality each; coordinator and brigadista roles; invitations by hashed link or e-mail, 14 days |
| `dispatches`, `dispatch_assignees`, `dispatch_messages`, `member_locations` | Sending brigadistas to a fire or a place, its trail, and the last known location while a dispatch is open |
| `brigade_bases`, `alerts`, `report_analyses` | Bases for distances, frozen team alerts, cached report analyses |
| `conversations`, `conversation_messages`, `memories` | Faísca's conversations with their running summary, and the person's embedded facts and episodes |
| `notifications` | What each person should know, read or unread |

## API

All routes need the web server's `x-internal-secret`. "Public" routes need no session. The response types are in
`packages/contracts/src/index.ts`.

| Area | Routes |
|---|---|
| Ingestion | Scheduled inside the API; `POST /ingest` runs it on demand (it joins a run already in progress) |
| Municipalities (public) | `GET /municipalities?s=`, `/municipalities/:id`, `/:id/boundary`, `/:id/weather` |
| Fires (public) | `GET /fires?municipality=&period=24h\|48h\|7d&sort=priority\|recent\|distance&near=lat,lon&page=`, `/fires/map`, `/fires/hot`, `/fires/:id` |
| Alerts | `POST /teams/:id/alerts`, `GET /teams/:id/alerts`, `GET /alerts/:id` (public) |
| Reports | `GET /teams/:id/reports/:yyyy-mm` |
| Teams | `GET/POST /teams`, `GET/PATCH /teams/:id`, members, invites, `POST /invites/accept` |
| Dispatches | `GET/POST /teams/:id/dispatches` (to a fire or to `lat, lon`), `GET /me/dispatches`, `GET /dispatches/:id`, `PATCH .../status`, `PATCH .../destination`, `GET/POST .../messages`, `PUT /me/location`, `GET /teams/:id/locations` |
| Faísca | `POST /assistant/messages`, `GET /assistant/conversations`, `GET /assistant/conversations/:id/messages`, `GET /me/memories`, `DELETE /me/memories/:id` |
| Notifications | `GET /me/notifications`, `POST /me/notifications/read`, `POST /me/realtime-ticket`, WebSocket `/realtime?ticket=` |
| Account | `POST /auth/guest`, `/auth/session`, `/auth/refresh`, `/auth/logout`, `/auth/logout-all`, `GET /auth/me`, `PATCH /me/profile`, `DELETE /me`, `/me/bases` |

## Run it locally

Requirements: Node 24, pnpm 10, a Supabase project.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env          # DATABASE_URL (session pooler), INTERNAL_SECRET, JWT_SECRET,
                                                # SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, OPENROUTER_API_KEY
cp apps/web/.env.example apps/web/.env.local    # API_URL=http://localhost:3001, the same INTERNAL_SECRET,
                                                # SESSION_COOKIE_SECRET, NEXT_PUBLIC_SUPABASE_*, NEXT_PUBLIC_MAPBOX_TOKEN
pnpm supabase db push --remote="<DATABASE_URL>" # applies supabase/migrations
pnpm dev                                        # web on :3000, API on :3001

# The API loads municipalities, outlines and the last 3 days of fires when it starts (about a minute), then every
# 10 minutes. To run it now:
curl -X POST http://localhost:3001/ingest -H "x-internal-secret: <INTERNAL_SECRET>"

# Demo data for an account: a brigade in the hottest municipality, fictitious brigadistas, an open dispatch
pnpm --filter api seed:demo <userId>
```

`pnpm check` runs typecheck, lint, tests and build. The tests cover what could silently break the demo: CSV parsing,
time zones, dispatch status transitions, profile validation, the alert text, the report's analysis cleanup and the
memory extractor's handling of untrusted model output.

## Deploy

- **API**: Render Blueprint from `render.yaml` (Virginia), with its secrets set in the service. The ingestion schedule
  runs inside it (`@nestjs/schedule`), so it needs an instance that does not sleep.
- **Web**: Vercel project with root `apps/web`; every push to `main` deploys.
- **Database**: `pnpm supabase db push`. Supabase Auth needs the web's `/auth/callback` in its Redirect URLs.

## Known limits

- History starts on 08/12/2026, when the database was created. The monthly report says which days it covers.
- December is the rainy season in most of the country, so few fires reach alta outside the North and Northeast.
- On Render's free plan the API sleeps after 15 idle minutes: open `/health` before a demo. Waking takes about a minute,
  and the first ingestion runs then.
- Live sockets and realtime tickets live in the API's memory: one instance. More instances would move them to Postgres.
- Embeddings use a free model; real users' data would move to a paid one.
- Contacts in the demo are fictitious. The app holds no real personal data beyond the signed-in accounts.
