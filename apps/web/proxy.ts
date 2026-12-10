import type { NextRequest } from "next/server";
import { refreshSession } from "@/features/auth/refresh-session";

export function proxy(request: NextRequest) {
  return refreshSession(request);
}

// Only the routes that read the session, and Google's way back: the proxy is where the session's tokens are refreshed.
// A new signed-in route goes here too, or its access token runs out after 15 minutes.
export const config = { matcher: ["/", "/me/:path*", "/auth/:path*", "/equipes", "/equipes/:path*", "/convite/:path*", "/bem-vindo/:path*", "/municipios/:path*", "/chat", "/memoria", "/despacho/:path*"] };
