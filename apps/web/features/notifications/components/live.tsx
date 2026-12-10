"use client";

import type { Notification, RealtimeEvent } from "@repo/contracts";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { markRead, realtimeUrl } from "../actions";

function href(n: Notification): string {
  if (n.data.dispatchId) return `/despacho/${n.data.dispatchId}`;
  if (n.data.alertId) return `/aviso/${n.data.alertId}`;
  if (n.data.teamId) return `/equipes/${n.data.teamId}/equipe`;
  return "/";
}

/** Real time: a socket to the API; each notification shows a toast and refreshes the screen under it. */
export function Live() {
  const router = useRouter();
  const [toast, setToast] = useState<Notification | null>(null);

  useEffect(() => {
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;
    async function connect() {
      try {
        socket = new WebSocket(await realtimeUrl());
      } catch {
        return schedule();
      }
      socket.onopen = () => (attempt = 0);
      socket.onmessage = (e) => {
        const event = JSON.parse(String(e.data)) as RealtimeEvent;
        if (event.type !== "notification") return;
        setToast(event.notification);
        navigator.vibrate?.(200);
        router.refresh();
      };
      socket.onclose = schedule;
    }
    function schedule() {
      if (stopped) return;
      retry = setTimeout(connect, Math.min(30_000, 1000 * 2 ** attempt++));
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket?.close();
    };
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 10_000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;
  return (
    <div role="status" aria-live="assertive" className="fixed left-1/2 top-3 z-50 flex w-[calc(100%-24px)] max-w-[416px] -translate-x-1/2 items-center gap-2.5 rounded-2xl border-2 border-primary bg-surface p-3 shadow-[0_6px_24px_rgba(38,34,28,.25)]">
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-sm">{toast.title}</b>
        <span className="line-clamp-2 text-xs font-semibold text-muted">{toast.body}</span>
      </span>
      <Link
        href={href(toast)}
        onClick={() => {
          markRead(toast.id);
          setToast(null);
        }}
        className="flex h-9 shrink-0 cursor-pointer items-center rounded-xl bg-primary px-3 text-[13px] font-extrabold text-white hover:bg-primary-dark"
      >
        Abrir
      </Link>
      <button type="button" aria-label="Fechar" onClick={() => setToast(null)} className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-sand">
        ✕
      </button>
    </div>
  );
}
