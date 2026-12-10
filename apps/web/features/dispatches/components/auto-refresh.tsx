"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Polling, chosen over websockets for the demo: re-render the page every 15 s while it is on screen. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}
