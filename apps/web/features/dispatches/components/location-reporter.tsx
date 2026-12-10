"use client";

import { useEffect, useRef } from "react";
import { reportLocation } from "../actions";

const MIN_SECONDS = 25;
const MIN_METERS = 50;

/** While an assignee has the dispatch open: send the position every ~25 s or after 50 m. A PWA cannot do it in the background. */
export function LocationReporter() {
  const last = useRef<{ at: number; lat: number; lon: number } | null>(null);
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const now = Date.now();
        const prev = last.current;
        if (prev && now - prev.at < MIN_SECONDS * 1000 && meters(prev, coords.latitude, coords.longitude) < MIN_METERS) return;
        last.current = { at: now, lat: coords.latitude, lon: coords.longitude };
        void reportLocation({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy });
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 10_000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);
  return null;
}

function meters(a: { lat: number; lon: number }, lat: number, lon: number) {
  const r = 6_371_000;
  const dLat = ((lat - a.lat) * Math.PI) / 180;
  const dLon = ((lon - a.lon) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}
