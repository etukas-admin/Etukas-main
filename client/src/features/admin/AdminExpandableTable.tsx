import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { paginateItems } from "./adminUtils";

export type AdminTableColumn<T> = {
  key: string;
  header: string;
  headerClassName?: string;
  cellClassName?: string;
  renderCell: (row: T) => ReactNode;
};

type AdminExportButtonProps = {
  count: number;
  onClick: () => void;
  label?: string;
  title?: string;
  className?: string;
};

export function AdminExportButton({
  count,
  onClick,
  label = "Export Sheet",
  title = "Export currently displayed rows as CSV spreadsheet",
  className = ""
}: AdminExportButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={count === 0}
      title={title}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 ${className}`.trim()}
    >
      <FileSpreadsheet size={15} />
      <span>
        {label} ({count})
      </span>
    </button>
  );
}

type AdminExpandableTableProps<T> = {
  rows: readonly T[];
  getRowKey: (row: T) => string;
  columns: readonly AdminTableColumn<T>[];
  renderExpanded: (row: T) => ReactNode;
  pageSize?: number;
  resetPageKey?: string;
  minWidthClass?: string;
  emptyMessage?: string;
  emptyState?: ReactNode;
  itemLabelPlural?: string;
  getRowAriaLabel?: (row: T, expanded: boolean) => string;
};

export function AdminExpandableTable<T>({
  rows,
  getRowKey,
  columns,
  renderExpanded,
  pageSize = 20,
  resetPageKey = "",
  minWidthClass = "min-w-[820px]",
  emptyMessage = "No records found matching your current filter.",
  emptyState,
  itemLabelPlural = "items",
  getRowAriaLabel
}: AdminExpandableTableProps<T>) {
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
    setExpandedKeys({});
  }, [resetPageKey]);

  const pagination = useMemo(
    () => paginateItems(rows, currentPage, pageSize),
    [rows, currentPage, pageSize]
  );

  useEffect(() => {
    if (pagination.currentPage !== currentPage) {
      setCurrentPage(pagination.currentPage);
    }
  }, [currentPage, pagination.currentPage]);

  const toggleRow = (rowKey: string) => {
    setExpandedKeys((prev) => ({
      ...prev,
      [rowKey]: !prev[rowKey]
    }));
  };

  const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, rowKey: string) => {
    if (event.target !== event.currentTarget) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleRow(rowKey);
    }
  };

  if (rows.length === 0) {
    return (
      <>
        {emptyState || (
          <div className="mt-4 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-6 py-10 text-center text-xs text-gray-500">
            {emptyMessage}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="overflow-x-auto rounded-xl border border-gray-100 bg-white">
        <table className={`w-full border-collapse text-left text-xs ${minWidthClass}`.trim()}>
          <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-600">
            <tr>
              <th scope="col" className="w-10 px-3 py-3 text-center">
                <span className="sr-only">Expand row</span>
              </th>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`px-4 py-3 ${column.headerClassName || ""}`.trim()}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 font-medium">
            {pagination.pageItems.map((row) => {
              const rowKey = getRowKey(row);
              const isExpanded = Boolean(expandedKeys[rowKey]);

              return (
                <AdminExpandableRowGroup
                  key={rowKey}
                  row={row}
                  columns={columns}
                  isExpanded={isExpanded}
                  onToggle={() => toggleRow(rowKey)}
                  onKeyDown={(event) => handleRowKeyDown(event, rowKey)}
                  renderExpanded={renderExpanded}
                  ariaLabel={getRowAriaLabel ? getRowAriaLabel(row, isExpanded) : undefined}
                />
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar (< and > controls, fixed items per page) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 text-xs">
        <p className="font-medium text-gray-600">
          Showing{" "}
          <strong className="text-gray-900">
            {pagination.startIndex}&ndash;{pagination.endIndex}
          </strong>{" "}
          of <strong className="text-gray-900">{pagination.totalItems}</strong> {itemLabelPlural}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            disabled={pagination.currentPage <= 1}
            aria-label={`Previous ${pageSize} ${itemLabelPlural}`}
            title="Previous page"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={17} />
          </button>

          <span className="min-w-[92px] text-center font-bold text-gray-700">
            Page {pagination.currentPage} of {pagination.totalPages}
          </span>

          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.min(pagination.totalPages, prev + 1))}
            disabled={pagination.currentPage >= pagination.totalPages}
            aria-label={`Next ${pageSize} ${itemLabelPlural}`}
            title="Next page"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}

function AdminExpandableRowGroup<T>({
  row,
  columns,
  isExpanded,
  onToggle,
  onKeyDown,
  renderExpanded,
  ariaLabel
}: {
  row: T;
  columns: readonly AdminTableColumn<T>[];
  isExpanded: boolean;
  onToggle: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => void;
  renderExpanded: (row: T) => ReactNode;
  ariaLabel?: string;
}) {
  return (
    <>
      <tr
        tabIndex={0}
        aria-expanded={isExpanded}
        aria-label={ariaLabel}
        onClick={onToggle}
        onKeyDown={onKeyDown}
        className={`cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-rose-500/40 ${
          isExpanded ? "bg-rose-50/40" : "hover:bg-gray-50/70"
        }`}
      >
        <td className="px-3 py-3.5 text-center">
          <button
            type="button"
            aria-label={ariaLabel || (isExpanded ? "Collapse row" : "Expand row")}
            aria-expanded={isExpanded}
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:border-etukas-red hover:text-etukas-red"
          >
            <ChevronDown
              size={15}
              className={`transition-transform duration-200 ${
                isExpanded ? "rotate-180 text-etukas-red" : ""
              }`}
            />
          </button>
        </td>
        {columns.map((column) => (
          <td key={column.key} className={`px-4 py-3.5 align-middle ${column.cellClassName || ""}`.trim()}>
            {column.renderCell(row)}
          </td>
        ))}
      </tr>
      {isExpanded ? (
        <tr className="bg-gray-50/80">
          <td colSpan={columns.length + 1} className="px-4 py-4 sm:px-6">
            {renderExpanded(row)}
          </td>
        </tr>
      ) : null}
    </>
  );
}
