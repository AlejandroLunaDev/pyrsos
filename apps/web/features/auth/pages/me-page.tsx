import type { Me } from "@repo/contracts";
import { mine } from "@/shared/api";
import { GuestButton, SignInButton, SignOutButton } from "../components/auth-buttons";
import { getSession } from "../session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The signed-in account, read from the API; the sign-in when there is no session. Rendered inside the route's Suspense. */
export async function MePage({ searchParams }: { searchParams: SearchParams }) {
  if (!(await getSession())) {
    return (
      <div className="flex flex-col gap-3">
        <p>You are not signed in.</p>
        <div className="flex gap-3">
          <SignInButton />
          <GuestButton />
        </div>
      </div>
    );
  }

  const [me, { account }] = await Promise.all([mine<Me>("/auth/me"), searchParams]);
  return (
    <div className="flex flex-col gap-3">
      {account === "existing" && (
        <p role="status">This Google account already had its own data, so you are now signed into it.</p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-zinc-500">Name</dt>
        <dd>{me.name ?? "—"}</dd>
        <dt className="text-zinc-500">Email</dt>
        <dd>{me.email ?? "—"}</dd>
        <dt className="text-zinc-500">Account</dt>
        <dd>{me.guest ? "Guest" : "Google"}</dd>
      </dl>
      <div className="flex gap-3">
        {me.guest && <SignInButton />}
        <SignOutButton />
      </div>
    </div>
  );
}
