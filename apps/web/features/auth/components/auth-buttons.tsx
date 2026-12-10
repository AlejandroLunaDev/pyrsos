import { continueAsGuest, signInWithGoogle, signOut } from "../actions";

const button = "h-12 w-full cursor-pointer rounded-2xl border-2 border-primary bg-surface px-5 font-extrabold text-primary-dark hover:bg-sand";
const primary = "h-12 w-full cursor-pointer rounded-2xl bg-primary px-5 font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark";

/** `next`: an invite link to come back to after signing in. */
export function SignInButton({ next }: { next?: string }) {
  return (
    <form action={signInWithGoogle}>
      {next && <input type="hidden" name="next" value={next} />}
      <button type="submit" className={primary}>
        Entrar com Google
      </button>
    </form>
  );
}

export function GuestButton({ next }: { next?: string }) {
  return (
    <form action={continueAsGuest}>
      {next && <input type="hidden" name="next" value={next} />}
      <button type="submit" className={button}>
        Entrar como convidado
      </button>
    </form>
  );
}

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button type="submit" className={button}>
        Sair
      </button>
    </form>
  );
}
