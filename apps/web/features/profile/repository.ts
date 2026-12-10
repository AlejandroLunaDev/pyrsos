import "server-only";
import type { Base, Me, UpdateProfileRequest } from "@repo/contracts";
import { api, mine } from "@/shared/api";

export function me(): Promise<Me> {
  return mine<Me>("/auth/me");
}

export function myBases(): Promise<Base[]> {
  return mine<Base[]>("/me/bases");
}

/** PATCH /me/profile: only what is sent changes. Callers call updateTag(MINE). */
export function updateProfile(body: UpdateProfileRequest): Promise<Me> {
  return api<Me>("/me/profile", { method: "PATCH", body });
}
