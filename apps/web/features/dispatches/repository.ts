import "server-only";
import type { Dispatch, DispatchMessage, MemberLocation, MyDispatchesPage, Page } from "@repo/contracts";
import { notFound } from "next/navigation";
import { ApiError, api } from "@/shared/api";

// Live data: read fresh on every render (the open screens refresh every 15 s), never cached.

export function teamDispatches(teamId: string, state: "open" | "closed"): Promise<Page<Dispatch>> {
  return api<Page<Dispatch>>(`/teams/${encodeURIComponent(teamId)}/dispatches`, { query: { state } });
}

/** Dispatches assigned to me, from all my teams. */
export function myDispatches(state: "open" | "closed"): Promise<MyDispatchesPage> {
  return api<MyDispatchesPage>("/me/dispatches", { query: { state } });
}

export function myOpenDispatches(): Promise<MyDispatchesPage> {
  return myDispatches("open");
}

export async function getDispatch(id: string): Promise<Dispatch> {
  try {
    return await api<Dispatch>(`/dispatches/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export function dispatchMessages(id: string): Promise<DispatchMessage[]> {
  return api<DispatchMessage[]>(`/dispatches/${encodeURIComponent(id)}/messages`);
}

/** Coordinators: members with an open dispatch, seen in the last 30 minutes. */
export function teamLocations(teamId: string): Promise<MemberLocation[]> {
  return api<MemberLocation[]>(`/teams/${encodeURIComponent(teamId)}/locations`);
}
