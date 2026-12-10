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

// The example module. Replace it with the challenge's own areas, keeping the same shape.

export type ItemSort = "relevance" | "rating" | "newest" | "name";

export type Item = {
  id: number;
  name: string;
  category: string;
  /** 0 to 10. */
  rating: number;
  votes: number;
  createdAt: string;
};
