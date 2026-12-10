import { ItemsFilters } from "../components/items-filters";
import { ItemsList } from "../components/items-list";
import { Pagination } from "../components/pagination";
import { listItems } from "../repository";
import { itemsQuery } from "../schema";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads the list's state from the URL, then one cached query. Rendered inside the route's Suspense. */
export async function ItemsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = itemsQuery.parse(await searchParams);
  const { items, total } = await listItems(query);
  return (
    <>
      <ItemsFilters query={query} />
      <ItemsList items={items} />
      <Pagination query={query} total={total} />
    </>
  );
}
