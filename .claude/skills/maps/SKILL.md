---
name: maps
description: Show places on an interactive map with Mapbox GL JS in the Next.js web (markers, popups, clustering, fit to results). Use when the challenge involves locations, addresses, routes or anything geographic.
---

# Maps with Mapbox

The owner has a Mapbox account. The token is a public one (`pk.`), restricted to the app's URLs in the Mapbox account
(localhost and the Vercel domain): `NEXT_PUBLIC_MAPBOX_TOKEN` in `apps/web/.env.local` and Vercel. Never a secret
(`sk.`) token in the browser.

## Setup

```
pnpm --filter web add mapbox-gl
```

Import its CSS once in the map component: `import "mapbox-gl/dist/mapbox-gl.css";`. Check the current API in
`node_modules/mapbox-gl` types before writing (versions change).

## Pattern

- The map is a client component (`"use client"`), loaded with `next/dynamic` and `ssr: false` from the page; the
  page (server) reads the places in SQL and passes them as props, already filtered and paged like any list.
- Create the map once in a `useEffect` with a ref to a container `<div>` of fixed height; `map.remove()` on cleanup.
- Many points: one GeoJSON source with `cluster: true` and circle layers, not one DOM marker per point.
- Fit the view to the results (`map.fitBounds` over their bounds). A list next to the map shows the same results, and
  clicking one flies to it: the map is never the only way to reach the data (accessibility).
- Coordinates in Postgres: `lat double precision`, `lng double precision` with checks (-90..90, -180..180). Distance
  ("near me", "within 5 km"): PostGIS (`create extension postgis with schema extensions`), `geography(Point)` and
  `ST_DWithin`, or the haversine formula in SQL for small tables.
- Addresses to coordinates: Mapbox Geocoding API from the server or the engine, cached in the table, never per
  request.
