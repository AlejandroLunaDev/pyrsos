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

/** The app's fixed llama brigadista avatars; the images live in the web. */
export type AvatarId = "llama-1" | "llama-2" | "llama-3" | "llama-4" | "llama-5" | "llama-6" | "llama-7" | "llama-8";

/** GET /auth/me: the account and its profile. */
export type Me = {
  id: string;
  /** A guest has no identity yet. */
  guest: boolean;
  email: string | null;
  /** Google's name until the person edits it; then theirs, kept across sign-ins. */
  name: string | null;
  /** The chosen llama; null: show `pictureUrl`, or the default llama when there is none. */
  avatar: AvatarId | null;
  /** Google's photo (https), refreshed at every sign-in; null for guests. */
  pictureUrl: string | null;
  /** Digits with an optional leading +; seen only by the coordinators of my teams. */
  phone: string | null;
  /** Which onboarding path I chose. Not a permission: roles are per team. */
  intent: TeamRole | null;
  /** Where my map opens while I have no team. */
  homeMunicipality: Municipality | null;
  /** Null: show the onboarding. */
  onboardedAt: string | null;
};

/**
 * PATCH /me/profile (guests too) → Me. Only the fields sent change; null clears avatar, phone, intent and
 * homeMunicipalityId. `onboarded: true` marks the onboarding done. 404 municipality_not_found for an unknown municipality.
 * DELETE /me (204): deletes the account and everything that is only mine; 409 last_coordinator while I am the only
 * coordinator of a team that has other members. The session ends with it: clear the cookie.
 */
export type UpdateProfileRequest = {
  name?: string;
  avatar?: AvatarId | null;
  phone?: string | null;
  intent?: TeamRole | null;
  homeMunicipalityId?: number | null;
  onboarded?: true;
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

/** The four inputs of the score, each 0 to 1; null is "sem dado", left out with its weight. */
export type FireFactors = {
  /** INPE's risco_fogo. */
  fireRisk: number | null;
  /** min(days without rain, 30) / 30. */
  dryness: number | null;
  /** Half how often it was seen (12 detections or more = 1), half how recently (now = 1, 24 h ago = 0). */
  persistence: number;
  /** FRP percentile among the same satellite's fires of the last 7 days: FRP is not comparable across satellites. */
  frp: number | null;
};

/**
 * The priority rule, sent with every list so the screen explains the very numbers the API used:
 * score = Σ weight × factor over the factors that have data, divided by the sum of those weights.
 */
export type PriorityRule = {
  weights: Record<keyof FireFactors, number>;
  /** score >= alta → alta; >= media → media; else baixa. */
  thresholds: { alta: number; media: number };
  /** What a factor without data counts as (neutral); the factor itself stays null ("sem dado"). */
  missing: number;
};

/**
 * One fire: INPE's detections of the same spot (same point to ~100 m, same municipality) grouped, because GOES-19
 * reports the same pixel every 10 minutes. Values are the latest detection's unless said otherwise. null = "sem dado".
 */
export type Fire = {
  /** INPE's id of the latest detection: what a dispatch points to. */
  id: string;
  lat: number;
  lon: number;
  /** ISO 8601, UTC. */
  firstSeenAt: string;
  lastSeenAt: string;
  /** "08/12/2026 21:30" in the municipality's own clock (UTC-3, -4 or -5). */
  firstSeenLocal: string;
  lastSeenLocal: string;
  /** How many detections this fire grouped: "detectado 14×". */
  detections: number;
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
  /** Fire radiative power, MW: the strongest detection of the group. */
  frp: number | null;
  /**
   * INPE fills risk and days without rain only the next day. When this fire has none yet, they come from the
   * municipality's latest complete data and this is true; `riskDataDate` says from when ("Dados de 08/12").
   */
  estimated: boolean;
  /** "08/12/2026": the local date of the risk and days without rain shown, or null when there are none. */
  riskDataDate: string | null;
  factors: FireFactors;
  /** 0 to 1. */
  score: number;
  priority: FirePriority;
  /** Only when the request sent `near`. */
  distanceKm: number | null;
};

/** GET /fires?municipality=&period=&sort=&near=lat,lon&page=&pageSize= */
export type FiresPage = Page<Fire> & {
  /** Counts of the whole period (fires, not detections), not just this page. */
  summary: Record<FirePriority, number> & { total: number; detections: number };
  rule: PriorityRule;
  /** When the last INPE file was loaded (ISO 8601), or null before the first load. */
  updatedAt: string | null;
};

/**
 * GET /fires/:id?near=lat,lon: one fire by the id of any of its detections (a dispatch's fireId too), grouped over the
 * last 7 days, with the rule that scored it ("Por que é alta?"). 404 fire_not_found.
 */
export type FireDetail = Fire & { rule: PriorityRule };

/** GET /fires/map?municipality=&period=: every fire of the period for the map and its heatmap, at most 2,000. */
export type FirePoint = Pick<Fire, "id" | "lat" | "lon" | "priority" | "detections">;

/** GET /fires/hot?period=&limit=: where Brazil is burning, most alta fires first (the home when mine is quiet). */
export type HotMunicipality = {
  municipality: Municipality;
  alta: number;
  total: number;
  /** The highest priority among its fires. */
  maxPriority: FirePriority;
};

/** The `error.code` of a fires error. */
export type FiresErrorCode = "municipality_not_found" | "fire_not_found" | "weather_unavailable";

/**
 * GET /municipalities/:id/weather: current conditions at the municipality's center (Open-Meteo, cached 15 minutes).
 * Context only: not part of the priority score. 503 weather_unavailable when Open-Meteo cannot be reached.
 */
export type Weather = {
  temperatureC: number;
  /** %. */
  relativeHumidity: number;
  windSpeedKmh: number;
  /** Where the wind comes from, degrees (0 = north). */
  windDirectionDeg: number;
  /** The same as a Portuguese compass point: N, NE, L, SE, S, SO, O, NO. */
  windDirection: string;
  /** Last 15 minutes, mm. */
  precipitationMm: number;
  /** ISO 8601, UTC. */
  observedAt: string;
  source: "Open-Meteo";
};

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

/** GET /teams/:id/members. `email` and `phone` only for coordinators. */
export type TeamMember = {
  userId: string;
  name: string | null;
  avatar: AvatarId | null;
  pictureUrl: string | null;
  /** Coordinators only, like `phone`. */
  email: string | null;
  phone: string | null;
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
 * GET /dispatches/:id, POST /teams/:id/dispatches { fireId, assignees: userId[] } or { lat, lon, assignees } for a
 * place that is not a fire (coordinators).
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

/** GET /me/dispatches?state=open|closed&page=: the ones I was sent to, across all my teams, newest first. */
export type MyDispatchesPage = Page<Dispatch>;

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

/**
 * A place a person measures distances from. GET /me/bases, POST /me/bases { name, lat, lon },
 * PATCH /me/bases/:id { name?, lat?, lon? }, DELETE /me/bases/:id (204). At most 10 per person (409 base_limit).
 */
export type Base = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  createdAt: string;
};

/**
 * POST /teams/:id/alerts { baseId?, period? = "24h" } (any team member): the team municipality's alta fires frozen at
 * this moment (the 5 most urgent when there is no alta), with each one's distance from my base when given.
 * GET /alerts/:id: the same, public (no session), for /aviso/[id] and WhatsApp. It never carries the base's
 * coordinates, only its name. GET /teams/:id/alerts: the team's, newest first (20).
 */
export type Alert = {
  id: string;
  teamId: string;
  municipality: Municipality;
  period: FirePeriod;
  createdAt: string;
  /** Name of who sent it; null for a guest. */
  createdByName: string | null;
  /** The base the distances are from, or null. */
  baseName: string | null;
  /** Most urgent first; `distanceKm` is from the base. */
  fires: Fire[];
  /** The whole period at that moment, not only the fires listed. */
  summary: FiresPage["summary"];
  rule: PriorityRule;
  /** When INPE's data behind it was loaded (ISO 8601). */
  dataUpdatedAt: string | null;
  /** Ready to paste in WhatsApp, in Portuguese; the web appends the link. */
  message: string;
};

/**
 * GET /teams/:id/reports/:month ("2026-12"; any member): the team municipality's month. Numbers come from SQL; only
 * `analysis` is written by a model, over these numbers, and must be shown as AI-written. The month is cut at the
 * municipality's local midnight. Fires are grouped over the whole month and dated by the day first seen; priority is
 * today's rule over that month's data. 404 report_not_found for a malformed month or one in the future.
 */
export type MonthlyReport = {
  teamId: string;
  municipality: Municipality;
  month: string;
  /** Local dates ("2026-12-08") of the first and last day with fires; null when there were none. */
  coverage: { from: string | null; to: string | null };
  kpis: {
    fires: number;
    alta: number;
    detections: number;
    /** The team's dispatches created this month. */
    dispatches: number;
    /** Of those, closed as concluido. */
    attended: number;
  };
  byDay: { date: string; fires: number; alta: number; detections: number }[];
  byPriority: Record<FirePriority, number>;
  /** Most fires first; "Sem dado" when INPE had no biome. */
  byBiome: { biome: string; fires: number }[];
  dispatches: Pick<Dispatch, "id" | "fireId" | "status" | "createdAt" | "closedAt">[];
  rule: PriorityRule;
  /** Null when the model could not be reached: show "análise indisponível". */
  analysis: { text: string; model: string; generatedAt: string } | null;
};

// Assistant: the llama brigadista. Every number it says comes from a SQL tool; it never dispatches on its own.

/**
 * The assistant suggests sending people to a fire or a place: the web shows it as a card "Confirmar / Agora não".
 * Confirmar is POST /teams/:teamId/dispatches with { fireId: fire.id, assignees } when there is a fire, otherwise
 * { lat: target.lat, lon: target.lon, assignees } (assignees = assignees.map(a => a.userId)). Nothing happens until then.
 */
export type DispatchProposal = {
  kind: "dispatch";
  teamId: string;
  teamName: string;
  /** Null when the destination is a place (a municipality's center or coordinates), not a fire. */
  fire: Pick<Fire, "id" | "lat" | "lon" | "priority" | "score" | "municipality" | "lastSeenLocal"> | null;
  target: { lat: number; lon: number; label: string };
  assignees: { userId: string; name: string | null }[];
  /** The assistant's one-line reason, pt-BR. */
  reason: string;
};

export type AssistantMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
};

/**
 * POST /assistant/messages { message (≤ 2000), conversationId?, teamId? } → AssistantReply. Without conversationId a
 * new conversation starts. teamId gives it the team's context (and is needed to propose a dispatch: coordinators only).
 * The answer takes a few seconds (it queries the data); when the model cannot be reached, a 503 assistant_unavailable.
 */
export type AssistantReply = {
  conversationId: string;
  message: AssistantMessage;
  proposal: DispatchProposal | null;
  /** The data tools it used, for a "consultou: focos, clima" hint. */
  tools: string[];
};

/** GET /assistant/conversations (mine, newest first, 30) and GET /assistant/conversations/:id/messages. */
export type Conversation = {
  id: string;
  title: string;
  teamId: string | null;
  updatedAt: string;
};

export type Memory = { id: string; text: string; createdAt: string; updatedAt: string };

/**
 * GET /me/memories: "O que a lhama lembra de você". facts: lasting things about me, kept deduplicated; episodes: what
 * each conversation was about. DELETE /me/memories/:id (204) forgets one. Deleting the account forgets everything.
 */
export type Memories = { facts: Memory[]; episodes: Memory[] };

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
  | "no_open_dispatch"
  | "base_not_found"
  | "base_limit"
  | "alert_not_found"
  | "report_not_found"
  | "conversation_not_found"
  | "memory_not_found"
  | "assistant_unavailable";

// Notifications: every module writes them through one service; the wording lives in the API's catalog.

export type NotificationKind =
  | "dispatch_created"
  | "dispatch_status"
  | "dispatch_destination"
  | "dispatch_message"
  | "alert_created"
  | "member_joined";

/** data holds the ids to open: dispatchId, alertId or teamId. */
export type Notification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  data: { dispatchId?: string; alertId?: string; teamId?: string; status?: DispatchStatus };
  createdAt: string;
  readAt: string | null;
};

/** GET /me/notifications: the latest 50 and how many are unread. POST /me/notifications/read { ids? } (204): all without ids. */
export type NotificationsPage = { items: Notification[]; unread: number };

/**
 * POST /me/realtime-ticket → RealtimeTicket, from the web's server (it has the session). The browser then opens
 * new WebSocket(`${API_WS_URL}/realtime?ticket=${ticket}`) within 60 s; a ticket works once. The socket only receives
 * RealtimeEvent JSON messages; on close (4401 = bad ticket), ask for a new ticket and reconnect with a backoff.
 */
export type RealtimeTicket = { ticket: string; expiresIn: number };

export type RealtimeEvent = { type: "ready" } | { type: "notification"; notification: Notification };

/**
 * Web Push. GET /push/public-key (public) → { publicKey } (null while push is off). POST /me/push-subscriptions
 * PushSubscriptionBody → 204 (upsert by endpoint); DELETE /me/push-subscriptions { endpoint } → 204. Each push payload
 * is a Notification as JSON.
 */
export type PushSubscriptionBody = { endpoint: string; keys: { p256dh: string; auth: string } };
