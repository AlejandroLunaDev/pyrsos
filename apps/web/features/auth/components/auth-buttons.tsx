import { continueAsGuest, signInWithGoogle, signOut } from "../actions";

const button = "h-12 w-full cursor-pointer rounded-2xl border-2 border-primary bg-surface px-5 font-extrabold text-primary-dark hover:bg-sand";
const primary = "h-12 w-full cursor-pointer rounded-2xl bg-primary px-5 font-extrabold text-white shadow-[0_4px_0_#2c4229] hover:bg-primary-dark";

export function SignInButton() {
  return (
    <form action={signInWithGoogle}>
      <button type="submit" className={primary}>
        Entrar com Google
      </button>
    </form>
  );
}

export function GuestButton() {
  return (
    <form action={continueAsGuest}>
      <button type="submit" className={button}>
        Continuar como convidado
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
