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
};

const COLORS = { alta: "#d63a2a", media: "#e8a020", baixa: "#4c9a4c" } as const;
// Room for the header on top and the bottom sheet below, so the fires are not hidden behind them.
const PADDING = { top: 150, bottom: 320, left: 32, right: 32 };

/** The municipality's fires on Mapbox: flame markers by priority, a heatmap weighted by detections, the outline. */
export function FireMap({ bbox, boundary, points, heat: initialHeat, fireHref }: Props) {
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
      style: "mapbox://styles/mapbox/outdoors-v12",
      bounds: bbox ?? [-74, -34, -34, 6], // Brazil when the municipality has no outline yet
      fitBoundsOptions: { padding: PADDING },
    });
    map.current = m;

    m.on("load", () => {
      if (boundary) {
        m.addSource("boundary", { type: "geojson", data: { type: "Feature", properties: {}, geometry: boundary } });
        m.addLayer({ id: "boundary-fill", type: "fill", source: "boundary", paint: { "fill-color": "#3e5c3a", "fill-opacity": 0.05 } });
        m.addLayer({ id: "boundary-line", type: "line", source: "boundary", paint: { "line-color": "#3e5c3a", "line-width": 2.5, "line-dasharray": [3, 2] } });
      }
      m.addSource("fires", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: points.map((p) => ({
            type: "Feature",
            properties: { id: p.id, priority: p.priority, detections: p.detections, badge: p.detections > 1 ? `${p.detections}×` : "" },
            geometry: { type: "Point", coordinates: [p.lon, p.lat] },
          })),
        },
      });
      m.addLayer({
        id: "fires-heat",
        type: "heatmap",
        source: "fires",
        layout: { visibility: heat ? "visible" : "none" },
        paint: {
          "heatmap-weight": ["interpolate", ["linear"], ["get", "detections"], 1, 0.3, 12, 1],
          "heatmap-radius": 40,
          "heatmap-opacity": 0.6,
          "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(232,160,32,0)", 0.4, "rgba(232,160,32,.5)", 1, "rgba(214,58,42,.8)"],
        },
      });
      m.addLayer({
        id: "fires-dot",
        type: "circle",
        source: "fires",
        paint: {
          "circle-radius": ["match", ["get", "priority"], "alta", 20, "media", 17, 14],
          "circle-color": "#ffffff",
          "circle-stroke-width": 3,
          "circle-stroke-color": ["match", ["get", "priority"], "alta", COLORS.alta, "media", COLORS.media, COLORS.baixa],
        },
      });
      for (const priority of ["alta", "media", "baixa"] as const) {
        m.loadImage(`/brand/flame-${priority}.png`, (error, image) => {
          if (error || !image || m.hasImage(`flame-${priority}`)) return;
          m.addImage(`flame-${priority}`, image);
        });
      }
      m.addLayer({
        id: "fires-icon",
        type: "symbol",
        source: "fires",
        layout: {
          "icon-image": ["concat", "flame-", ["get", "priority"]],
          "icon-size": ["match", ["get", "priority"], "alta", 0.11, "media", 0.095, 0.08],
          "icon-allow-overlap": true,
          "text-field": ["get", "badge"],
          "text-size": 11,
          "text-offset": [1.6, -1.6],
          "text-allow-overlap": true,
          "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
        },
        paint: { "text-color": "#ffffff", "text-halo-color": "#26221c", "text-halo-width": 4 },
      });
      m.on("click", "fires-dot", (event) => {
        const id = (event.features?.[0] as { properties?: { id?: unknown } } | undefined)?.properties?.id;
        if (typeof id === "string") router.push(`${fireHref}/${encodeURIComponent(id)}`);
      });
      m.on("mouseenter", "fires-dot", () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", "fires-dot", () => (m.getCanvas().style.cursor = ""));
    });

    return () => {
      m.remove();
      map.current = null;
    };
    // Rebuilt only when the place or the fires change (props arrive as new arrays on every server render); the heat
    // toggle is applied below without a rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, bbox?.join(), points.map((p) => p.id).join()]);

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
      <div ref={container} className="absolute inset-0" aria-label="Mapa dos focos do município" role="region" />
      <button
        type="button"
        onClick={toggleHeat}
        aria-pressed={heat}
        aria-label="Mapa de calor"
        className={`absolute right-3 top-[148px] z-10 flex size-12 cursor-pointer items-center justify-center rounded-2xl shadow-[0_4px_12px_rgba(38,34,28,.16)] ${heat ? "bg-primary text-white hover:bg-primary-dark" : "bg-surface text-ink hover:bg-sand"}`}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 3 9 5-9 5-9-5z" />
          <path d="m3 13 9 5 9-5" />
        </svg>
      </button>
      <button
        type="button"
        onClick={centerOnMe}
        aria-label="Centralizar em mim"
        aria-busy={locating}
        className="absolute right-3 top-[204px] z-10 flex size-12 cursor-pointer items-center justify-center rounded-2xl bg-surface shadow-[0_4px_12px_rgba(38,34,28,.16)] hover:bg-sand"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="#3e7cb1" aria-hidden="true">
          <path d="M21 3 3 10.5l7.5 3L13.5 21z" />
        </svg>
      </button>
    </>
  );
}
