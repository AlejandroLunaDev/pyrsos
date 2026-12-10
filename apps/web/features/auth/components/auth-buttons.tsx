import { continueAsGuest, signInWithGoogle, signOut } from "../actions";

const button = "cursor-pointer rounded-md border border-zinc-300 px-4 py-2 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

export function SignInButton() {
  return (
    <form action={signInWithGoogle}>
      <button type="submit" className={button}>
        Sign in with Google
      </button>
    </form>
  );
}

export function GuestButton() {
  return (
    <form action={continueAsGuest}>
      <button type="submit" className={button}>
        Continue as guest
      </button>
    </form>
  );
}

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button type="submit" className={button}>
        Sign out
      </button>
    </form>
  );
}
