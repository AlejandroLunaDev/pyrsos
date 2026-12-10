"use client";

import type { FirePoint, MunicipalityBoundary } from "@repo/contracts";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Props = {
  bbox: [number, number, number, number] | null;
  boundary: MunicipalityBoundary | null;
  points: FirePoint[];
  heat: boolean;
  /** Where a tapped fire goes: `${fireHref}/${id}`. */
  fireHref: string;
  /** Coordinators: where each member on a dispatch was last seen, already labeled ("Ana · visto há 3 min"). */
  members?: { id: string; lat: number; lon: number; label: string }[];
};

// Mapbox Standard, faded theme, tinted with the brand: warm sand land, sage greens, muted river blue, quiet labels.
const BASEMAP = {
  theme: "faded",
  showPointOfInterestLabels: false,
  colorLand: "#f6f1e7",
  colorGreenspace: "#d3dfc6",
  colorWater: "#a8c8e1",
  colorRoads: "#ffffff",
  colorTrunks: "#efe2cc",
  colorMotorways: "#e6c9a1",
  colorPlaceLabels: "#5a5248",
  colorRoadLabels: "#6b6257",
  colorAdminBoundaries: "#c8b89c",
};
const COLORS = { alta: "#d63a2a", media: "#e8a020", baixa: "#4c9a4c" } as const;
const RANK = { alta: 3, media: 2, baixa: 1 } as const;
// Room for the header on top and the bottom sheet below, so the fires are not hidden behind them.
const PADDING = { top: 110, bottom: 200, left: 24, right: 24 };

/** The municipality's fires on Mapbox: flame markers by priority, a heatmap weighted by detections, the outline. */
export function FireMap({ bbox, boundary, points, heat: initialHeat, fireHref, members = [] }: Props) {
  const [heat, setHeat] = useState(initialHeat);
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const me = useRef<mapboxgl.Marker | null>(null);
  const [locating, setLocating] = useState(false);
  const router = useRouter();
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  useEffect(() => {
    if (!token || !container.current) return;
    mapboxgl.accessToken = token;
    const m = new mapboxgl.Map({
      container: container.current,
      style: "mapbox://styles/mapbox/standard",
      config: { basemap: BASEMAP },
      bounds: bbox ?? [-74, -34, -34, 6], // Brazil when the municipality has no outline yet
      fitBoundsOptions: { padding: PADDING },
    });
    map.current = m;
    for (const member of members) {
      const el = document.createElement("div");
      el.className = "flex flex-col items-center gap-0.5";
      const img = document.createElement("img");
      img.src = "/brand/truck.png";
      img.alt = "";
      img.width = 34;
      const label = document.createElement("span");
      label.className = "whitespace-nowrap rounded-[10px] bg-white px-1.5 py-0.5 text-[10px] font-bold shadow-[0_2px_6px_rgba(38,34,28,.18)]";
      label.textContent = member.label;
      el.append(img, label);
      new mapboxgl.Marker({ element: el, anchor: "bottom" }).setLngLat([member.lon, member.lat]).addTo(m);
    }

    m.on("load", async () => {
      if (boundary) {
        m.addSource("boundary", { type: "geojson", data: { type: "Feature", properties: {}, geometry: boundary } });
        m.addLayer({ id: "boundary-fill", type: "fill", source: "boundary", paint: { "fill-color": "#3e5c3a", "fill-opacity": 0.05 } });
        m.addLayer({ id: "boundary-line", type: "line", source: "boundary", paint: { "line-color": "#3e5c3a", "line-width": 2.5, "line-dasharray": [3, 2] } });
      }
      const data = {
        type: "FeatureCollection" as const,
        features: points.map((p) => ({
          type: "Feature" as const,
          properties: { id: p.id, priority: p.priority, rank: RANK[p.priority], detections: p.detections, badge: p.detections > 1 ? `${p.detections}×` : "" },
          geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
        })),
      };
      // Heat from every fire; markers clustered, each cluster ringed in the color of its highest priority.
      m.addSource("fires-raw", { type: "geojson", data });
      m.addSource("fires", { type: "geojson", data, cluster: true, clusterRadius: 48, clusterMaxZoom: 12, clusterProperties: { rank: ["max", ["get", "rank"]] } });
      const ring = ["match", ["get", "rank"], 3, COLORS.alta, 2, COLORS.media, COLORS.baixa];
      m.addLayer({
        id: "fires-heat",
        type: "heatmap",
        source: "fires-raw",
        layout: { visibility: heat ? "visible" : "none" },
        paint: {
          "heatmap-weight": ["interpolate", ["linear"], ["get", "detections"], 1, 0.3, 12, 1],
          "heatmap-radius": 40,
          "heatmap-opacity": 0.6,
          "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(232,160,32,0)", 0.4, "rgba(232,160,32,.5)", 1, "rgba(214,58,42,.8)"],
        },
      });
      m.addLayer({
        id: "clusters",
        type: "circle",
        source: "fires",
        filter: ["has", "point_count"],
        paint: {
          "circle-radius": ["step", ["get", "point_count"], 13, 10, 16, 50, 20],
          "circle-color": "#ffffff",
          "circle-stroke-width": 3.5,
          "circle-stroke-color": ring as mapboxgl.ExpressionSpecification,
        },
      });
      m.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "fires",
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 11, "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"], "text-allow-overlap": true },
        paint: { "text-color": "#26221c" },
      });
      m.addLayer({
        id: "fires-dot",
        type: "circle",
        source: "fires",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": ["match", ["get", "priority"], "alta", 14, "media", 12, 10],
          "circle-color": "#ffffff",
          "circle-stroke-width": 2.5,
          "circle-stroke-color": ring as mapboxgl.ExpressionSpecification,
        },
      });
      // The flames must exist before the layer that draws them.
      await Promise.all(
        (["alta", "media", "baixa"] as const).map(
          (priority) =>
            new Promise<void>((resolve) =>
              m.loadImage(`/brand/flame-${priority}.png`, (error, image) => {
                if (!error && image && !m.hasImage(`flame-${priority}`)) m.addImage(`flame-${priority}`, image);
                resolve();
              }),
            ),
        ),
      );
      if (!map.current) return; // unmounted while the images loaded
      m.addLayer({
        id: "fires-icon",
        type: "symbol",
        source: "fires",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": ["concat", "flame-", ["get", "priority"]],
          "icon-size": ["match", ["get", "priority"], "alta", 0.075, "media", 0.065, 0.055],
          "icon-allow-overlap": true,
          "text-field": ["get", "badge"],
          "text-size": 9,
          "text-offset": [1.4, -1.4],
          "text-allow-overlap": true,
          "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
        },
        paint: { "text-color": "#ffffff", "text-halo-color": "#26221c", "text-halo-width": 3 },
      });
      m.on("click", "fires-dot", (event) => {
        const id = (event.features?.[0] as { properties?: { id?: unknown } } | undefined)?.properties?.id;
        if (typeof id === "string") router.push(`${fireHref}/${encodeURIComponent(id)}`);
      });
      m.on("click", "clusters", (event) => {
        const feature = event.features?.[0] as { properties?: { cluster_id?: number }; geometry?: { coordinates?: [number, number] } } | undefined;
        const clusterId = feature?.properties?.cluster_id;
        const center = feature?.geometry?.coordinates;
        if (clusterId === undefined || !center) return;
        (m.getSource("fires") as mapboxgl.GeoJSONSource).getClusterExpansionZoom(clusterId, (error, zoom) => {
          if (!error && typeof zoom === "number") m.easeTo({ center, zoom });
        });
      });
      for (const layer of ["fires-dot", "clusters"]) {
        m.on("mouseenter", layer, () => (m.getCanvas().style.cursor = "pointer"));
        m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
      }
    });

    return () => {
      m.remove();
      map.current = null;
    };
    // Rebuilt only when the place or the fires change (props arrive as new arrays on every server render); the heat
    // toggle is applied below without a rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, bbox?.join(), points.map((p) => p.id).join(), members.map((x) => `${x.id}${x.lat}${x.lon}${x.label}`).join()]);

  useEffect(() => {
    const m = map.current;
    if (m?.getLayer("fires-heat")) m.setLayoutProperty("fires-heat", "visibility", heat ? "visible" : "none");
  }, [heat]);

  function toggleHeat() {
    const next = !heat;
    setHeat(next);
    // The URL keeps the state (reload and shared links), with no server round trip for a layer toggle.
    const url = new URL(window.location.href);
    url.searchParams.set("heat", next ? "1" : "0");
    window.history.replaceState(null, "", url);
  }

  function centerOnMe() {
    if (!navigator.geolocation || !map.current) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const m = map.current;
        if (!m) return;
        const at: [number, number] = [coords.longitude, coords.latitude];
        if (!me.current) {
          const dot = document.createElement("div");
          dot.className = "size-5 rounded-full border-4 border-white bg-river shadow-[0_0_0_10px_rgba(62,124,177,.18)]";
          dot.setAttribute("role", "img");
          dot.setAttribute("aria-label", "Minha localização");
          me.current = new mapboxgl.Marker({ element: dot });
        }
        me.current.setLngLat(at).addTo(m);
        m.flyTo({ center: at, zoom: 11 });
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  if (!token) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-[#ede6d3] p-8 text-center text-muted">
        Mapa indisponível: falta configurar o token do Mapbox.
      </div>
    );
  }

  return (
    <>
      {/* mapbox-gl.css sets the map container to position: relative, so the container fills an absolute wrapper. */}
      <div className="absolute inset-0">
        <div ref={container} className="size-full" aria-label="Mapa dos focos do município" role="region" />
      </div>
      <button
        type="button"
        onClick={toggleHeat}
        aria-pressed={heat}
        aria-label="Mapa de calor"
        className={`absolute right-3 top-[104px] z-10 flex size-9 cursor-pointer items-center justify-center rounded-xl shadow-[0_3px_10px_rgba(38,34,28,.14)] ${heat ? "bg-primary text-white hover:bg-primary-dark" : "bg-surface text-ink hover:bg-sand"}`}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 3 9 5-9 5-9-5z" />
          <path d="m3 13 9 5 9-5" />
        </svg>
      </button>
      <button
        type="button"
        onClick={centerOnMe}
        aria-label="Centralizar em mim"
        aria-busy={locating}
        className="absolute right-3 top-[146px] z-10 flex size-9 cursor-pointer items-center justify-center rounded-xl bg-surface shadow-[0_3px_10px_rgba(38,34,28,.14)] hover:bg-sand"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="#3e7cb1" aria-hidden="true">
          <path d="M21 3 3 10.5l7.5 3L13.5 21z" />
        </svg>
      </button>
    </>
  );
}
