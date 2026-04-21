import type { ReactNode } from "react";

export interface DataTableColumn<T> {
  header: ReactNode;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string | number;
  emptyState?: ReactNode;
  rowClassName?: (row: T) => string | undefined;
}

export default function DataTable<T>({ data, columns, rowKey, emptyState, rowClassName }: DataTableProps<T>) {
  if (!data.length) {
    return <>{emptyState ?? null}</>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border-separate border-spacing-y-2">
        <thead>
          <tr className="text-left text-xs uppercase tracking-[0.2em] text-slate-500">
            {columns.map((column, index) => (
              <th key={index} className={`px-4 py-3 ${column.className ?? ""}`}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={rowKey(row)} className={`rounded-2xl bg-white shadow-sm ${rowClassName?.(row) ?? ""}`}>
              {columns.map((column, index) => (
                <td key={index} className={`px-4 py-4 align-top text-sm text-slate-700 ${column.className ?? ""}`}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
