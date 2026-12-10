"use client";

import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void> };

/** Registers the service worker on every page (install needs it) and offers Chrome's install prompt when there is one. */
export function Install() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => undefined);
    const keep = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);
  if (!prompt) return null;
  return (
    <button
      type="button"
      onClick={() => prompt.prompt().finally(() => setPrompt(null))}
      className="fixed bottom-16 right-3 z-30 h-10 cursor-pointer rounded-xl bg-primary px-3.5 text-[13px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark"
    >
      Instalar app
    </button>
  );
}
