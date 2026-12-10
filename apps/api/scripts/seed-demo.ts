// Demo data for one account, so a single person can show the team and dispatch screens: a brigade in a municipality
// burning now, three fictitious brigadistas (users nobody can sign in as), an open dispatch with its trail, a closed
// one, and a brigadista's recent location. Idempotent: a re-run deletes this account's previous demo first.
// Usage (from the root): pnpm --filter api seed:demo <userId> [municipalityId]
// The API must be up (API_URL, default local): the fires come ranked from it, so the demo shows what the app shows.
import type { FiresPage, HotMunicipality } from '@repo/contracts';
import postgres from 'postgres';

const DEMO_PREFIX = 'Brigada demo';
const FICTITIOUS = ['Ana Souza', 'Bruno Lima', 'Carla Dias'].map(
  (n) => `${n} (demo)`,
);

const [userId, municipalityArg] = process.argv.slice(2);
if (!/^[0-9a-f-]{36}$/i.test(userId ?? '')) {
  console.error(
    'Usage: pnpm --filter api seed:demo <userId> [municipalityId]',
  );
  process.exit(1);
}
const { DATABASE_URL, INTERNAL_SECRET } = process.env;
if (!DATABASE_URL || !INTERNAL_SECRET)
  throw new Error('DATABASE_URL and INTERNAL_SECRET are required');
const apiUrl =
  process.env.API_URL ?? `http://localhost:${process.env.PORT ?? 3001}`;

async function get<T>(path: string): Promise<T> {
  const response = await fetch(apiUrl + path, {
    headers: { 'x-internal-secret': INTERNAL_SECRET! },
  });
  if (!response.ok)
    throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return response.json() as Promise<T>;
}

const municipalityId = municipalityArg
  ? Number(municipalityArg)
  : (await get<HotMunicipality[]>('/fires/hot?limit=1'))[0]?.municipality.id;
if (!municipalityId) throw new Error('No municipality with fires right now');

// The most urgent fires of the shortest period that has any.
let fires: FiresPage['items'] = [];
for (const period of ['24h', '48h', '7d']) {
  fires = (
    await get<FiresPage>(
      `/fires?municipality=${municipalityId}&period=${period}&pageSize=3`,
    )
  ).items;
  if (fires.length > 0) break;
}
const [first, second = first, third = second] = fires;
if (!first) throw new Error(`No fires in ${municipalityId} in the last 7 days`);

const sql = postgres(DATABASE_URL, { max: 1, prepare: false });
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

const result = await sql.begin(async (sql) => {
  const [owner] = await sql<{ id: string }[]>`
    select id from public.users where id = ${userId}`;
  if (!owner) throw new Error(`No user ${userId}`);

  // Forget the previous demo: its fictitious members, then its teams (dispatches and messages cascade).
  await sql`
    delete from public.users u using public.team_members m, public.teams t
    where m.user_id = u.id and t.id = m.team_id and t.created_by = ${userId}
      and t.name like ${DEMO_PREFIX + '%'} and u.google_sub is null and u.name = any(${FICTITIOUS})`;
  await sql`
    delete from public.teams where created_by = ${userId} and name like ${DEMO_PREFIX + '%'}`;

  const people = await sql<{ id: string; name: string }[]>`
    insert into public.users (name) select unnest(${FICTITIOUS}::text[]) returning id, name`;
  const [ana, bruno] = people;

  const [team] = await sql<{ id: string }[]>`
    insert into public.teams (name, municipality_id, created_by)
    values (${`${DEMO_PREFIX} ${first.municipality}`}, ${municipalityId}, ${userId})
    returning id`;
  // Both roles for the owner: they coordinate, and are also sent, so one account sees both sides.
  await sql`
    insert into public.team_members (team_id, user_id, role)
    select ${team!.id}::uuid, ${userId}::uuid, unnest(array['coordenador', 'brigadista'])
    union all
    select ${team!.id}::uuid, unnest(${people.map((p) => p.id)}::uuid[]), 'brigadista'`;

  // Open: sent to the top fire, redirected to the second, on its way.
  const [open] = await sql<{ id: string }[]>`
    insert into public.dispatches
      (team_id, fire_id, municipality_id, target_lat, target_lon, status, created_by, created_at, updated_at)
    values (${team!.id}, ${second.id}, ${municipalityId}, ${second.lat}, ${second.lon}, 'a_caminho', ${userId},
      ${minutesAgo(25)}, ${minutesAgo(12)})
    returning id`;
  await sql`
    insert into public.dispatch_assignees (dispatch_id, user_id) values (${open!.id}, ${userId}), (${open!.id}, ${ana!.id})`;
  const trail: [string, string, string, number][] = [
    [userId!, 'status', 'enviado', 25],
    [userId!, 'text', 'Foco de alta prioridade. Levem abafadores e água.', 24],
    [ana!.id, 'status', 'a_caminho', 20],
    [userId!, 'destination', `${second.lat.toFixed(4)},${second.lon.toFixed(4)}`, 12],
    [ana!.id, 'text', 'Entendido. Fumaça visível, chegamos em 10 minutos.', 5],
  ];
  for (const [author, kind, body, minutes] of trail)
    await sql`
      insert into public.dispatch_messages (dispatch_id, author_id, kind, body, created_at)
      values (${open!.id}, ${author}, ${kind}, ${body}, ${minutesAgo(minutes)})`;

  // Closed yesterday: the history and the monthly report have something.
  const [closed] = await sql<{ id: string }[]>`
    insert into public.dispatches
      (team_id, fire_id, municipality_id, target_lat, target_lon, status, created_by, created_at, updated_at, closed_at)
    values (${team!.id}, ${third.id}, ${municipalityId}, ${third.lat}, ${third.lon}, 'concluido', ${userId},
      ${minutesAgo(26 * 60)}, ${minutesAgo(24 * 60)}, ${minutesAgo(24 * 60)})
    returning id`;
  await sql`
    insert into public.dispatch_assignees (dispatch_id, user_id) values (${closed!.id}, ${bruno!.id})`;
  await sql`
    insert into public.dispatch_messages (dispatch_id, author_id, kind, body, created_at)
    values (${closed!.id}, ${userId}, 'status', 'enviado', ${minutesAgo(26 * 60)}),
      (${closed!.id}, ${bruno!.id}, 'status', 'concluido', ${minutesAgo(24 * 60)})`;

  // Ana ~2 km short of the fire. Team locations show the last 30 minutes only: re-run before showing the map.
  await sql`
    insert into public.member_locations (user_id, lat, lon, accuracy)
    values (${ana!.id}, ${Number((second.lat + 0.018).toFixed(4))}, ${Number((second.lon - 0.006).toFixed(4))}, 15)`;

  return {
    teamId: team!.id,
    municipality: `${first.municipality} (${municipalityId})`,
    openDispatchId: open!.id,
    closedDispatchId: closed!.id,
    fictitious: people.map((p) => p.name),
  };
});

console.log(JSON.stringify(result, null, 2));
await sql.end();
