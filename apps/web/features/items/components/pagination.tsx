import Link from "next/link";
import { itemsHref, type ItemsQuery } from "../schema";

export function Pagination({ query, total }: { query: ItemsQuery; total: number }) {
  const pages = Math.max(1, Math.ceil(total / query.pageSize));
  const link = "cursor-pointer underline hover:no-underline";
  return (
    <nav aria-label="Pagination" className="flex items-center gap-4 text-sm">
      {query.page > 1 ? (
        <Link className={link} href={itemsHref(query, { page: Math.min(query.page - 1, pages) })}>
          Previous
        </Link>
      ) : (
        <span aria-disabled="true" className="text-zinc-400">Previous</span>
      )}
      <span>
        Page {query.page} of {pages} · {total} results
      </span>
      {query.page < pages ? (
        <Link className={link} href={itemsHref(query, { page: query.page + 1 })}>
          Next
        </Link>
      ) : (
        <span aria-disabled="true" className="text-zinc-400">Next</span>
      )}
    </nav>
  );
}
