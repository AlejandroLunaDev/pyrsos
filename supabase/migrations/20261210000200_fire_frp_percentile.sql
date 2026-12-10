-- FRP is not comparable across satellites (GOES-19's median is ~87 MW, NOAA-20/21's ~5-7 MW for similar fires): the
-- priority uses each fire's FRP percentile among the same satellite's fires of the last 7 days, set by POST /ingest.
alter table public.fires add column frp_percentile real check (frp_percentile between 0 and 1);
-- Grouping repeated detections (GOES-19 sees the same pixel every 10 minutes) reads fires by period across Brazil.
create index fires_satellite_detected on public.fires (satellite, detected_at desc);
