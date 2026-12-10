# Pyrsos

Fire alerts for municipal fire brigades in Brazil. Pyrsos turns INPE's raw heat-spot files into one screen: the fires
in my municipality right now, which ones are the most dangerous and why, an alert the team can read on WhatsApp, and
the month's report for the city hall.

Built for Hack Brasil 2026, challenge "Fogo à Vista".

| | |
|---|---|
| Web (installable PWA, mobile) | https://pyrsos-pi.vercel.app |
| API | https://pyrsos-api.onrender.com/health |
| Data | INPE daily heat spots (refreshed every 10 minutes), IBGE municipalities and outlines, Open-Meteo weather |

## What it does

| Challenge item | In Pyrsos |
|---|---|
| 1. Real INPE ingestion | The API itself downloads INPE's daily CSVs (today and the 2 days before) every 10 minutes and when it starts, cleans them and upserts by INPE id |
| 2. View by municipality | Accent- and typo-tolerant search ("pecone" finds Poconé); fires on a Mapbox map and in a list, with local date and time, biome, days without rain, fire risk and FRP |
| 3. Explained priority | Every fire is alta, média or baixa from a weighted score; the screen shows the rule and each fire's breakdown ("Por que é alta?") |
| 4. Team alert | One tap freezes the municipality's alta fires into a public page (`/aviso/[id]`) and a ready-to-send WhatsApp text, with the distance from the brigade's base |
| 5. Live demo + README | The links above, and this file |
| Optional: monthly report | By day, priority and biome, the team's dispatches, and a short analysis written by a model over those totals only |

Beyond the brief: teams with coordinator and brigadista roles, invitations by link or e-mail, dispatches with a status
flow and a message trail, live location of the team during a dispatch, brigade bases, current weather, a profile with
onboarding, and an idempotent demo seed.

## How a fire is prioritized

INPE's files are noisy, so three cleanups come first:

- **Repeated detections are one fire.** GOES-19 reports the same pixel every 10 minutes (79% of its rows repeat). Detections
  of the same point (to ~100 m) in the same municipality are grouped; the fire keeps its first and last time seen and
  how many times it was detected.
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

A factor without data leaves the score together with its weight; the remaining weights are renormalized. **Alta ≥ 0.65,
média ≥ 0.40**, otherwise baixa. The API sends the rule and each fire's factors with every answer, so the screen explains
the same numbers the ranking used.

## Screens (web)

Mobile only: on a wide screen the app stays a phone-width column. To install it, open the web link on the phone, then
Chrome's menu → "Instalar app" (Android) or Safari's share button → "Adicionar à Tela de Início" (iOS).

| Route | What the person does there |
|---|---|
| `/` | Entry (Google or guest); signed in, it opens the open dispatch, the team map, or the home municipality |
| `/bem-vindo/...` | Onboarding in 4 steps: coordinator (create the team, invite brigadistas) or brigadista (join by invite) |
| `/municipios`, `/municipios/[id]` | Search a municipality; its map with the fires, the list by priority, and a fire's detail with the rule |
| `/equipes/[id]` | The team's map: Despachar, Avisar equipe, weather now, where the members are |
| `/equipes/[id]/despachos` | My dispatches with the next step, and the team's for coordinators; one dispatch with its trail |
| `/equipes/[id]/equipe` | Members and roles, invitations by link or e-mail; a member's sheet for coordinators |
| `/equipes/[id]/avisos` | New alert to WhatsApp, and the last 20 to resend |
| `/aviso/[id]` | The public alert page, no sign-in |
| `/convite/[token]` | Join a team from an invite link |
| `/me` | Profile: name, avatar, phone, home municipality, bases, teams, sessions, delete account |

## Architecture

```
Browser ──► Next.js 16 on Vercel (pages, Server Actions; one sealed HttpOnly cookie, no tokens in the browser)
                │  server-to-server, x-internal-secret
                ▼
            NestJS API on Render ──► Supabase Postgres (RLS on, no browser access)
            │ every 10 min and at start: INPE CSV (scheduler inside the API)
            └─► IBGE mesh, Open-Meteo, OpenRouter (report analysis)
```

- **Monorepo** (pnpm + Turborepo): `apps/web`, `apps/api`, `packages/contracts` (the API's response types, shared by
  both apps), `supabase/migrations` (the only place the schema changes).
- **The API is the only door to the database.** Plain SQL through postgres.js, every value a parameter, no ORM. All
  ranking, filtering and pagination run in Postgres.
- **Sessions are the API's own.** Supabase only proves the Google identity once. The API then issues a 15-minute access
  token and a rotating refresh token, stored only as a hash. Reusing a spent token ends the session. Sessions end after
  30 idle days and after 90 days in any case. Guests can use everything and become a Google account later.
- **Validation at every boundary** with zod: query strings, bodies, INPE rows, Open-Meteo and model outputs. Errors have a
  stable shape, `{ error: { statusCode, code, message } }`.
- **The model never makes up numbers.** The report's analysis is written only from SQL totals, cleaned to one capped
  paragraph, and cached per input. The alert text is built from the numbers without a model.

## Data model

| Table | Holds |
|---|---|
| `municipalities` | The 5,571 IBGE municipalities, an unaccented name for search, bounding box and outline |
| `fires` | One row per INPE detection: time (UTC plus the state's time zone), satellite, risk, days without rain, precipitation, FRP and its per-satellite percentile |
| `ingestions` | Every file each run loaded: rows, inserted, updated, skipped, errors |
| `users`, `sessions`, `session_refresh_tokens` | Accounts (Google or guest) and their sessions; profile fields on `users` |
| `teams`, `team_members`, `team_invites` | Brigades, one municipality each; coordinator and brigadista roles; invitations by hashed link or e-mail, 14 days |
| `dispatches`, `dispatch_assignees`, `dispatch_messages`, `member_locations` | Sending brigadistas to a fire, its trail, and the last known location while a dispatch is open |
| `brigade_bases`, `alerts`, `report_analyses` | Bases for distances, frozen team alerts, cached report analyses |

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
| Dispatches | `GET/POST /teams/:id/dispatches`, `GET /me/dispatches`, `GET /dispatches/:id`, `PATCH .../status`, `PATCH .../destination`, `GET/POST .../messages`, `PUT /me/location`, `GET /teams/:id/locations` |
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
time zones, dispatch status transitions, profile validation, the alert text and the report's analysis cleanup.

## Deploy

- **API**: Render Blueprint from `render.yaml` (free plan, Virginia), with its secrets set in the service.
- **Web**: Vercel project with root `apps/web`; every push to `main` deploys.
- **Database**: `pnpm supabase db push`. Supabase Auth needs the web's `/auth/callback` in its Redirect URLs.
- **Ingestion**: nothing to deploy. The API's own scheduler (`@nestjs/schedule`) runs it every 10 minutes and at start.
  It needs an instance that does not sleep (a paid Render plan). On the free plan, ingestion pauses after 15 idle minutes
  and runs again as soon as the API wakes up.

## Known limits

- History starts on 08/12/2026, when the database was created. The monthly report says which days it covers.
- December is the rainy season in most of the country, so few fires reach alta outside the North and Northeast.
- On Render's free plan, open `/health` before a demo: waking up takes about a minute, and the first ingestion runs then.
- Contacts in the demo are fictitious. The app holds no real personal data beyond the signed-in accounts.
