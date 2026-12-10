// Types only: what the API answers and the web reads. No runtime code, so no app needs to build this package.

/** One page of a list. A page past the end comes back with no items and the real total. */
export type Page<T> = {
  items: T[];
  /** Rows that match the query, across all pages. */
  total: number;
  page: number;
  pageSize: number;
};

/** Every error body (Arandu ADR-0006). Clients branch on `code`, never on `message`. */
export type ApiErrorBody = {
  error: {
    statusCode: number;
    code: string;
    message: string;
    /** Validation errors only: the messages of each invalid field. */
    details?: Record<string, string[]>;
  };
};

// Auth: the API owns users and sessions (Arandu ADR-0005). Only the web's Next server calls these, with
// x-internal-secret, x-client-ip and x-client-user-agent; the browser never sees a token.

/** What POST /auth/guest, /auth/session and /auth/refresh answer. Kept server-side, in a sealed httpOnly cookie. */
export type TokenPair = {
  /** HS256 JWT { sub: userId, sid: sessionId }, sent as `Authorization: Bearer` on every other call. */
  accessToken: string;
  /** Seconds until the access token expires. */
  accessTokenExpiresIn: number;
  /** Opaque; the API stores only its SHA-256. */
  refreshToken: string;
};

/**
 * POST /auth/session: Supabase only proves the Google identity. With the current session's bearer, a guest is promoted
 * to a Google nobody has; a Google that already has a user loads that user and the guest is deleted with its data
 * (never merged). Without a bearer, a plain sign-in. Always a new session: replace the whole cookie. An invalid bearer
 * is a 401 `unauthorized` and changes nothing.
 */
export type CreateSessionRequest = {
  supabaseToken: string;
};

/** POST /auth/refresh. */
export type RefreshSessionRequest = {
  refreshToken: string;
  /** Epoch ms. Past it the API answers 408 `refresh_deadline_passed` and does not rotate. */
  deadline: number;
};

/** GET /auth/me: the account. */
export type Me = {
  id: string;
  /** A guest has no identity yet. */
  guest: boolean;
  email: string | null;
  name: string | null;
};

/** The `error.code` of an auth error. */
export type AuthErrorCode =
  /** 401: missing, invalid or expired access token, or an ended session. */
  | "unauthorized"
  /** 401: Supabase rejected the token. */
  | "invalid_identity_token"
  /** 401: the session is over; clear the cookie. */
  | "invalid_refresh_token"
  /** 408 */
  | "refresh_deadline_passed"
  /** 403, at login and on every request. */
  | "user_banned"
  /** 503: Supabase could not be reached at sign-in; try again, the person is not signed out. */
  | "identity_unavailable"
  /** 429 */
  | "too_many_requests";

// Fires: INPE heat spots (focos de calor) and the IBGE municipalities they belong to.

/** GET /municipalities?s= (accent-insensitive name search) and GET /municipalities/:id. */
export type Municipality = {
  /** IBGE 7-digit code, the same as INPE's municipio_id. */
  id: number;
  name: string;
  /** State abbreviation, e.g. "MT". */
  uf: string;
};

export type FirePriority = "alta" | "media" | "baixa";
export type FirePeriod = "24h" | "48h" | "7d";
export type FireSort = "priority" | "recent" | "distance";

/**
 * One heat spot. null means "sem dado". Priority rule (points): fire risk >= 0.7 → 2, >= 0.4 → 1; days without rain
 * >= 10 → 2, >= 4 → 1; FRP >= 50 MW → 2, >= 10 → 1; detected in the last 6 h → 1. Alta >= 5, media 3-4, baixa 0-2.
 */
export type Fire = {
  /** INPE's id. */
  id: string;
  lat: number;
  lon: number;
  /** ISO 8601, UTC. */
  detectedAt: string;
  /** "08/12/2026 21:30" in the municipality's own clock (UTC-3, -4 or -5). */
  localTime: string;
  satellite: string;
  municipalityId: number;
  municipality: string;
  state: string;
  biome: string | null;
  /** 0 to 1. */
  fireRisk: number | null;
  daysWithoutRain: number | null;
  /** mm. */
  precipitation: number | null;
  /** Fire radiative power, MW. */
  frp: number | null;
  /**
   * INPE fills risk and days without rain only the next day: when this fire has none yet, the municipality's latest
   * known values are used and this is true. Show them as "estimado".
   */
  estimated: boolean;
  /** 0 to 7. */
  score: number;
  priority: FirePriority;
  /** Only when the request sent `near`. */
  distanceKm: number | null;
};

/** GET /fires?municipality=&period=&sort=&near=lat,lon&page=&pageSize= */
export type FiresPage = Page<Fire> & {
  /** Counts of the whole period, not just this page. */
  summary: Record<FirePriority, number> & { total: number };
  /** When the last INPE file was loaded (ISO 8601), or null before the first load. */
  updatedAt: string | null;
};

/** GET /fires/map?municipality=&period=: every fire of the period for the map, at most 2,000. */
export type FirePoint = Pick<Fire, "id" | "lat" | "lon" | "priority">;

/** The `error.code` of a fires error. */
export type FiresErrorCode = "municipality_not_found";
