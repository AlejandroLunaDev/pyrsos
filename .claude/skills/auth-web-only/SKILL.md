---
name: auth-web-only
description: Sign-in for web-only mode (no apps/api), with Supabase Auth sessions in Next.js cookies via @supabase/ssr. Use only when the challenge needs accounts AND the team chose web-only mode; with the API, auth is the ported Arandu design (apps/api/src/modules/auth, apps/web/features/auth).
---

# Auth in web-only mode (Supabase sessions in Next.js)

The exception path. The default with login is full mode: the API owns users and sessions (Arandu ADR-0005, already in
the kit). Here Supabase owns the session and Next keeps it in cookies. Code from supabase.com/docs (checked
2026-12-07: server-side/creating-a-client, auth-google, passwords, managing-user-data).

## 1. Remove the API-session pieces first

Delete `apps/web/features/auth/`, `apps/web/proxy.ts`, `apps/web/app/auth/`, the auth module and migration of the API
(the API itself is gone in this mode), and the auth types in `packages/contracts`. Then:

```
pnpm --filter web add @supabase/ssr @supabase/supabase-js
```

Env (`apps/web/.env.local`, Vercel): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never the
secret key in a `NEXT_PUBLIC_` var.

## 2. Clients: `apps/web/shared/supabase/server.ts`, `client.ts`

```ts
// server.ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}
```

```ts
// client.ts (only if a client component needs Supabase)
import { createBrowserClient } from "@supabase/ssr";

export const createClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
```

## 3. Session refresh: `apps/web/proxy.ts` (Next 16 name for middleware)

```ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        // Cache headers from Supabase: a CDN must never cache a response that sets a session.
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Nothing between createServerClient and getClaims(): it is what refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const isPrivate = request.nextUrl.pathname.startsWith("/me"); // the app's signed-in sections
  if (!data?.claims && isPrivate) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    return NextResponse.redirect(url);
  }
  return response; // return this object as is: it carries the refreshed cookies
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
```

Server code checks the user with `(await supabase.auth.getClaims()).data?.claims` (`claims.sub` is the user id). Never
trust `getSession()` on the server. `getUser()` only when a fresh user record is needed (it is a network call).

## 4. Sign up, sign in, sign out: `apps/web/features/auth/actions.ts`

Server Actions with the server client; validate with zod first (email, password 8-72 chars).

```ts
"use server";
const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/auth/confirm` } });
const { error } = await supabase.auth.signInWithPassword({ email, password });
await supabase.auth.signOut();
// Google:
const { data } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback` } });
if (data.url) redirect(data.url);
```

On a failed sign-in, show a generic "Wrong email or password", not `error.message`: never reveal whether an email exists.

## 5. Callbacks

- `app/auth/confirm/route.ts` (email confirmation): `verifyOtp({ type, token_hash })`. Set the Confirm signup email
  template to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}`.
- `app/auth/callback/route.ts` (Google): `exchangeCodeForSession(code)`.
- In both, `next` is kept only if it parses as a URL on this same host (`URL.parse(next, origin)`, same `host`,
  pathname not starting with `//`); otherwise `/`. A bare `startsWith("/")` lets `//evil.com` through.

## 6. Profiles: a migration

```sql
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text,
  avatar_url text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
grant select, update on public.profiles to authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Google puts full_name/name and avatar_url/picture in the metadata; email sign-ups have none.
  insert into public.profiles (id, name, avatar_url)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
          coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create policy "own profile: read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile: update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
```

Never authorize with `user_metadata` (the user can edit it); roles go in `app_metadata` or a table.

## 7. Dashboard setup (the owner does it once)

Authentication > URL Configuration: Site URL = the Vercel URL; Redirect URLs = `http://localhost:3000/**` and the
Vercel URL `/**`. Google provider: client id and secret from Google Cloud, with the Supabase callback URL it shows.
