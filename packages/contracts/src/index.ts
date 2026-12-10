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
  /** [minLon, minLat, maxLon, maxLat] (Mapbox fitBounds order), from IBGE's mesh; null until it is loaded. */
  bbox: [number, number, number, number] | null;
};

/** GET /municipalities/:id/boundary: the outline to draw, a GeoJSON geometry in lon/lat (IBGE, minimum quality). */
export type MunicipalityBoundary =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] };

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

// Teams (brigades): every route needs a session, and every check is per team.

export type TeamRole = "coordenador" | "brigadista";

/**
 * GET /teams (my teams; pending email invitations for my Google email are claimed first), POST /teams
 * { name, municipalityId }, PATCH /teams/:id { name?, municipalityId? } (coordinators).
 */
export type Team = {
  id: string;
  name: string;
  /** The one municipality the brigade covers: its map opens there. */
  municipality: Municipality;
  /** My roles in this team: one or both. */
  roles: TeamRole[];
  memberCount: number;
  createdAt: string;
};

/** GET /teams/:id/members. `email` only for coordinators. */
export type TeamMember = {
  userId: string;
  name: string | null;
  email: string | null;
  roles: TeamRole[];
  joinedAt: string;
};

/**
 * GET /teams/:id/invites (coordinators): pending invitations. POST /teams/:id/invites with
 * { kind: "link", role, maxUses? } or { kind: "email", email, role }. Nothing is ever sent: a link is shared by hand,
 * an email is claimed when that Google account signs in. Both expire after 14 days.
 */
export type Invite = {
  id: string;
  kind: "link" | "email";
  role: TeamRole;
  /** kind "email" only. */
  email: string | null;
  uses: number;
  maxUses: number | null;
  expiresAt: string;
  createdAt: string;
};

/** POST /teams/:id/invites { kind: "link" } answers this once: the token is not stored and cannot be read again. */
export type CreatedInvite = Invite & { token: string | null };

/** POST /invites/accept { token }: guests too. Answers the team joined. */
export type AcceptInviteRequest = { token: string };

/** PUT /teams/:id/members/:userId { roles } (coordinators). DELETE removes a member, or leaves when it is me. */
export type UpdateMemberRequest = { roles: TeamRole[] };

/** enviado → a_caminho → no_local → concluido | falso_alarme. The last two close it. */
export type DispatchStatus = "enviado" | "a_caminho" | "no_local" | "concluido" | "falso_alarme";

/**
 * GET /teams/:id/dispatches?state=open|closed&page= (coordinators see the team's, brigadistas their own),
 * GET /dispatches/:id, POST /teams/:id/dispatches { fireId, assignees: userId[] } (coordinators).
 */
export type Dispatch = {
  id: string;
  teamId: string;
  fireId: string | null;
  municipalityId: number | null;
  targetLat: number;
  targetLon: number;
  status: DispatchStatus;
  assignees: { userId: string; name: string | null }[];
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};

/** PATCH /dispatches/:id/status. Assignees move it forward; coordinators can also close it. */
export type UpdateDispatchStatusRequest = { status: DispatchStatus };

/** PATCH /dispatches/:id/destination (coordinators): another fire, or a point. Leaves a "destination" message. */
export type UpdateDispatchDestinationRequest = { fireId: string } | { lat: number; lon: number };

/** GET /dispatches/:id/messages?after=<id> (poll for new ones), POST /dispatches/:id/messages { body } (≤ 500). */
export type DispatchMessage = {
  id: number;
  dispatchId: string;
  authorId: string | null;
  authorName: string | null;
  kind: "text" | "status" | "destination";
  body: string;
  createdAt: string;
};

/**
 * PUT /me/location { lat, lon, accuracy? }: kept only while I have an open dispatch, last position only (204).
 * GET /teams/:id/locations (coordinators): members with an open dispatch of that team, seen in the last 30 minutes.
 */
export type MemberLocation = {
  userId: string;
  name: string | null;
  lat: number;
  lon: number;
  /** Meters. */
  accuracy: number | null;
  updatedAt: string;
  dispatchId: string;
};

/** The `error.code` of a teams or dispatches error. */
export type TeamsErrorCode =
  | "team_not_found"
  | "last_coordinator"
  | "not_team_coordinator"
  | "member_not_found"
  | "invite_not_found"
  | "invite_invalid"
  | "dispatch_not_found"
  | "fire_not_found"
  | "assignee_not_brigadista"
  | "invalid_status_transition"
  | "no_open_dispatch";
