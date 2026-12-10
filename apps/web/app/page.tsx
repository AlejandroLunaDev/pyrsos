import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Hackathon</h1>
      <nav className="flex gap-4">
        <Link className="underline hover:no-underline" href="/items">
          Items
        </Link>
        <Link className="underline hover:no-underline" href="/chat">
          Chat
        </Link>
        <Link className="underline hover:no-underline" href="/me">
          Account
        </Link>
      </nav>
    </main>
  );
}
