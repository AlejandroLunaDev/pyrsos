# Pyrsos: product and features for the frontend

What the web must do, agreed with Alejandro on 2026-12-10. The challenge itself is in `docs/desafio.md`. Visual design
is decided with the designer, not here. UI copy is pt-BR; mobile only (installable PWA, no desktop layout).

## Product in one line

Fire alerts for municipal fire brigades: see the INPE fire detections in my municipality, know which are most
dangerous, send the team there and show the city hall what happened in the month.

## Users

- **Coordenador**: runs one or more small brigades (one or two trucks each). Decides where the team goes. Often at
  the office, sometimes goes himself.
- **Brigadista**: member of a team. Receives the dispatch, goes to the fire, reports status.
- One person can be both. Sign-in: Google or guest (kit auth). A guest has no email.
- Secondary readers, no account: brigadistas opening a public alert, the city hall or funders reading the report.

## Main loop

Open the map → see fires by priority → dispatch the team (or send the public alert) → follow the team on the map →
close the dispatch (attended / false alarm) → monthly report counts what was attended.

## Features

1. **Teams**
   - The coordenador creates one or more teams; each team has exactly one municipality.
   - "Minhas equipes" list; the active team lives in the URL (`/equipes/[id]/...`).
   - Invite by link or code (shared on WhatsApp), or by pre-registering an email: when that person signs in with
     Google with that email, they join on their own. No email is ever sent. Pending invites expire after 14 days.
2. **Main map**, the protagonist (Waze/Uber feel), opens on the active team's municipality.
   - Fires colored by priority; density heatmap; period filter 24h / 48h / 7d.
   - My live location; my team's locations with "visto há X min".
   - Weather for the municipality: wind speed and direction (arrow), humidity, temperature, rain, with the
     attribution "Open-Meteo (CC BY 4.0)". Context only, it does not change the priority.
   - The real date of the data, always visible ("Dados de 08/12").
   - Municipality search by name, accent-insensitive.
   - No team (guest or new user): last municipality seen, or the search the first time.
3. **Empty state**: no fires in the municipality → "nenhum foco hoje", the mascot calm with a green halo, plus
   "municípios com focos hoje" (top municipalities of the day by high-priority fires).
4. **Fire list**, sorted by priority, most recent or distance. Each row: local time, biome, days without rain, fire
   risk, FRP, "detectado N×" (persistent fire), distance. Missing data shows "—".
5. **Priority rule on screen**: the weights, and which fields counted for each fire (a missing field counts as a
   neutral 0.5 and shows "sem dado"). High / medium / low.
6. **Fire detail**: all fields, distance, travel time labeled "estimado até a estrada mais próxima", "Despachar".
7. **Dispatch, coordenador view**: pick brigadistas; status enviado → a caminho → no local → concluído | falso
   alarme; send instructions; change the destination (kept as a system message).
8. **Dispatch, brigadista view**: opens straight on the active dispatch with the map behind; without one, the
   main map. Updates the status, shares location while the app is open, gets instructions as an in-app notice
   (badge, toast, vibration on Android).
9. **Avisar equipe**: short summary of the high-priority fires; public page `/aviso/[id]` with no sign-in and a
   "Compartilhar no WhatsApp" button.
10. **Monthly report** `/relatorio/[municipio]/[mes]`: totals by day, biome and priority, attended dispatches,
    AI-written analysis over real totals; printable.
11. **Faísca**, the mascot and AI agent: a llama (the animal) dressed as a brigadista, with a vest, a handheld
    radio and binoculars, modeled in Blender. The name plays on "llama", which in Spanish is both the animal and a
    flame. Whether the name stays Faísca is not reconfirmed.
    - Chat that answers with real data only; can create the alert and the report.
    - A halo behind it follows the highest priority in the municipality: green and calm, yellow and alert, red and
      worried. Green when there are no fires.
    - Can propose an action (for example a dispatch) that the coordenador confirms with a button; it never
      dispatches on its own (default, still open).
    - "O que a Faísca lembra de você" (`/memoria`): remembered facts and episodes, each one deletable.
12. **Fixed brigade base**: one or more per user, used for distances and in the alert ("a 34 km da base").
13. **Account** `/me` (from the kit).

## Distance and location

- Origin: live phone location if permitted, otherwise the brigade base, otherwise no distance.
- The location is rounded before it leaves the phone, never goes in a shareable URL and is not stored, except a
  brigadista's last position during an active dispatch (deleted when the dispatch ends, no history).
- Limit: a PWA only sends location while the app is open; the map shows the last known position with its age.

## Data facts that shape the screens

- The newest INPE daily file often lacks risk, days without rain and rain. Today's fires still show; those fields
  come from the municipality's latest complete data, flagged `estimated`, with "Dados de DD/MM" from `riskDataDate`.
- In December few fires reach "alta" in the south (Vila Bela: 0 alta, 62 média): the home leans on the top
  municipalities of the day.
- The same fire repeats every 10 minutes (GOES-19); fires are grouped and show "detectado N×".
- In December many municipalities have no fires (Poconé and Corumbá had zero on 08/12): pick the demo municipality
  from the day's data.
- Updates are not instant: screens with an active dispatch refresh every 10-15 s.

## Open

- "Novos desde a última visita": not decided.
- Push notifications with the app closed: second step, needs Alejandro's OK (needs a service worker).
- Fire-risk grid where there are no fires yet: later.
- The mascot's 3D look and the clay-style icon set: with the designer (mobile design as an artifact and the Blender
  model, in parallel).

## Backend status (branch `feat/1-fires`)

Built (types in `packages/contracts`, commits `f96ae6a` and `ffa9c52`):
- Municipality search, `bbox` for fitBounds and the boundary GeoJSON.
- Fire list and map points, grouped: `detections`, `firstSeenLocal`/`lastSeenLocal`, `estimated`, `riskDataDate`,
  `factors` (0..1 or null per factor) and `rule` (weights, thresholds) to explain the priority on screen.
- Top municipalities of the day (`HotMunicipality`), for the home and the empty state.
- Teams, invites, dispatches, dispatch messages and member locations.

Not built yet: weather, brigade bases, alert, report, assistant and memory.
Design with the fields of the contract types; do not invent shapes that the API will not return.
