import "server-only";
import { cookies } from "next/headers";

/** The cookie the browser sets with its position, rounded to 2 decimals (~1 km). Never in a URL, never stored. */
export const NEAR_COOKIE = "near";

/** "lat,lon" when the person shared their location, else undefined (no distances). */
export async function readNear(): Promise<string | undefined> {
  const value = (await cookies()).get(NEAR_COOKIE)?.value;
  return value && /^-?\d{1,2}\.\d{2},-?\d{1,3}\.\d{2}$/.test(value) ? value : undefined;
}
