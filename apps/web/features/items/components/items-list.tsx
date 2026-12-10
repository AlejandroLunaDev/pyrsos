import type { Item } from "@repo/contracts";

export function ItemsList({ items }: { items: Item[] }) {
  if (items.length === 0) return <p className="text-zinc-500">No results. Try other filters.</p>;
  return (
    <ul className="flex flex-col divide-y">
      {items.map((item) => (
        <li key={item.id} className="flex justify-between gap-4 py-2">
          <span>
            {item.name} <span className="text-sm text-zinc-500">· {item.category}</span>
          </span>
          <span className="text-sm tabular-nums">
            {item.rating.toFixed(1)} ({item.votes} votes)
          </span>
        </li>
      ))}
    </ul>
  );
}
