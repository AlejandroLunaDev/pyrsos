import { getSession } from "@/features/auth/session";
import { TabBar } from "@/shared/ui/tab-bar";
import { myOpenDispatches } from "../repository";

/** The tab bar with the number of my open dispatches on Despachos. */
export async function NavBar() {
  const open = (await getSession()) ? await myOpenDispatches().then((page) => page.total).catch(() => 0) : 0;
  return <TabBar openDispatches={open} />;
}
