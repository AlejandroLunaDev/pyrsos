import { getSession } from "@/features/auth/session";
import { Live } from "@/features/notifications/components/live";
import { TabBar } from "@/shared/ui/tab-bar";
import { myOpenDispatches } from "../repository";

/** The tab bar with the number of my open dispatches on Despachos. */
export async function NavBar() {
  const session = await getSession();
  const open = session ? await myOpenDispatches().then((page) => page.total).catch(() => 0) : 0;
  return (
    <>
      <TabBar openDispatches={open} />
      {session && <Live />}
    </>
  );
}
