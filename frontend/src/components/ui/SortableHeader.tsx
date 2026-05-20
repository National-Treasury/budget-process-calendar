import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

interface SortableHeaderProps<TOrdering extends string> {
  label: string;
  field: TOrdering;
  ordering: TOrdering;
  onChange: (ordering: TOrdering) => void;
}

export default function SortableHeader<TOrdering extends string>({
  label,
  field,
  ordering,
  onChange,
}: SortableHeaderProps<TOrdering>) {
  const descendingField = `-${field}` as TOrdering;
  const isActive = ordering === field || ordering === descendingField;
  const direction = ordering === descendingField ? "desc" : "asc";
  const SortIcon = !isActive ? ChevronsUpDown : direction === "asc" ? ArrowUp : ArrowDown;

  return (
    <button
      type="button"
      className="inline-flex items-center gap-2 text-left text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 transition hover:text-treasury-700"
      onClick={() => onChange(ordering === field ? descendingField : field)}
      aria-label={`Sort by ${label} ${isActive && direction === "asc" ? "descending" : "ascending"}`}
    >
      <span>{label}</span>
      <SortIcon aria-hidden="true" className={`h-3.5 w-3.5 ${isActive ? "text-treasury-700" : "text-slate-400"}`} />
    </button>
  );
}
