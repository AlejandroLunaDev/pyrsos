"use client";

import { useEffect, useState } from "react";
import { pushPublicKey, savePushSubscription } from "../actions";

function bytes(base64: string): Uint8Array<ArrayBuffer> {
  const raw = atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Notifications with the app closed: permission, the service worker and the subscription sent to the API. */
export function PushButton() {
  const [state, setState] = useState<"idle" | "on" | "busy">("idle");
  const [error, setError] = useState<string>();

  useEffect(() => {
    navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => s && setState("on"));
  }, []);

  async function enable() {
    setState("busy");
    setError(undefined);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Este navegador não recebe notificações. No iPhone, instale o app na tela de início.");
      const key = await pushPublicKey();
      if (!key) throw new Error("Notificações push ainda não disponíveis.");
      if ((await Notification.requestPermission()) !== "granted") throw new Error("Permita as notificações nas configurações do navegador.");
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
      const result = await savePushSubscription(sub.toJSON());
      if (result.error) throw new Error(result.error);
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível ativar agora.");
      setState("idle");
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button type="button" onClick={enable} disabled={state !== "idle"} className="h-11 cursor-pointer rounded-xl bg-primary text-sm font-extrabold text-white hover:bg-primary-dark disabled:opacity-60">
        {state === "on" ? "Notificações ativadas" : state === "busy" ? "Ativando…" : "Ativar notificações"}
      </button>
      {error && <p role="alert" className="text-xs font-bold text-[#7a4513]">{error}</p>}
    </div>
  );
}
