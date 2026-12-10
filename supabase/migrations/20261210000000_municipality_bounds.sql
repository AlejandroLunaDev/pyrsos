-- Where each municipality is, from IBGE's nationwide mesh (minimum quality): the map centers on it (bbox, Mapbox order)
-- and draws its outline (boundary, a GeoJSON Polygon or MultiPolygon). Loaded by POST /ingest while any is missing.
alter table public.municipalities
  add column min_lon double precision,
  add column min_lat double precision,
  add column max_lon double precision,
  add column max_lat double precision,
  add column boundary jsonb;
