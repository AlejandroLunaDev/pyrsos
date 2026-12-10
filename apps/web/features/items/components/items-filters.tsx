import Form from "next/form";
import { PAGE_SIZE, type ItemsQuery } from "../schema";

const CATEGORIES = ["food", "music", "sport", "travel"];

/**
 * A GET form: submitting it puts the filters in the URL, so the back button, reloads and shared links keep them.
 * No client state, no JavaScript needed. A new search starts again at page 1 (the form sends no page).
 */
export function ItemsFilters({ query }: { query: ItemsQuery }) {
  return (
    <Form action="/items" className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm">
        Search
        <input name="s" type="search" defaultValue={query.s} maxLength={100} className="rounded border px-2 py-1" />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Category
        <select name="category" defaultValue={query.category ?? ""} className="rounded border px-2 py-1">
          <option value="">All</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Minimum rating
        <input
          name="minRating"
          type="number"
          min={0}
          max={10}
          step={0.5}
          defaultValue={query.minRating}
          className="w-24 rounded border px-2 py-1"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Sort
        <select name="sort" defaultValue={query.sort} className="rounded border px-2 py-1">
          <option value="relevance">Relevance</option>
          <option value="rating">Rating</option>
          <option value="newest">Newest</option>
          <option value="name">Name</option>
        </select>
      </label>
      {query.pageSize !== PAGE_SIZE.default && <input type="hidden" name="pageSize" value={query.pageSize} />}
      <button type="submit" className="cursor-pointer rounded bg-zinc-900 px-3 py-1 text-zinc-50 hover:bg-zinc-700">
        Apply
      </button>
    </Form>
  );
}
