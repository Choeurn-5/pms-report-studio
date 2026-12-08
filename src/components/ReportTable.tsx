"use client";

import { Fragment, useMemo, useState } from "react";
import { flexRender, type SortingState } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  LayoutList,
  Table2,
} from "lucide-react";
import { formatReadableDate, formatReadableDateTime } from "@/lib/dates";
import type { ColumnType, NormalizedRow } from "@/types/pms";

export interface TableColumnSpec {
  key: string;
  label: string;
  type: ColumnType;
  aggregatable?: boolean;
}

function formatValue(val: unknown, type: ColumnType, currency: string): string {
  if (val === null || val === undefined || val === "") return "—";
  if (type === "currency") {
    const n = Number(val);
    if (!Number.isNaN(n)) {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency || "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(n);
    }
  }
  if (type === "number") {
    const n = Number(val);
    if (!Number.isNaN(n)) {
      return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
    }
  }
  if (type === "boolean") {
    return val ? "Active" : "Inactive";
  }
  if (type === "date") return formatReadableDate(String(val));
  if (type === "datetime") return formatReadableDateTime(String(val));
  return String(val);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function ReportTable({
  caption,
  rows,
  columns,
  currency,
  groupBy,
  totalsRow,
  initialSort,
}: {
  caption: string;
  rows: NormalizedRow[];
  columns: TableColumnSpec[];
  currency: string;
  groupBy: string | null;
  totalsRow?: Record<string, number>;
  initialSort?: { field: string; desc: boolean } | null;
}) {
  const [sorting, setSorting] = useState<SortingState>(() =>
    initialSort ? [{ id: initialSort.field, desc: initialSort.desc }] : []
  );
  const [statusMessage, setStatusMessage] = useState("");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [pageSize, setPageSize] = useState(50);
  const [mobileView, setMobileView] = useState<"cards" | "table">("cards");

  const groupedSummary = useMemo(() => {
    if (!groupBy) return null;
    const map = new Map<string, { rows: NormalizedRow[]; sums: Record<string, number> }>();
    const numericCols = columns.filter((c) => {
      const isIdLike =
        c.key === "id" ||
        c.key.endsWith("_id") ||
        c.key === "state" ||
        c.key === "res_state" ||
        c.key === "pos_point_type" ||
        c.key === "category_display_order";
      return (
        (c.type === "currency" || c.type === "number" || c.aggregatable) &&
        (!isIdLike || c.type === "currency")
      );
    });

    for (const row of rows) {
      const raw = row[groupBy];
      const key =
        raw === null || raw === undefined || String(raw).trim() === ""
          ? "Unspecified"
          : String(raw).trim();
      let bucket = map.get(key);
      if (!bucket) {
        bucket = { rows: [], sums: {} };
        for (const nc of numericCols) bucket.sums[nc.key] = 0;
        map.set(key, bucket);
      }
      bucket.rows.push(row);
      for (const nc of numericCols) {
        const n = Number(row[nc.key]);
        if (!Number.isNaN(n)) {
          bucket.sums[nc.key] += n;
        }
      }
    }

    return Array.from(map.entries())
      .map(([groupValue, data]) => ({
        groupValue,
        count: data.rows.length,
        rows: data.rows,
        sums: data.sums,
      }))
      .sort((a, b) => b.count - a.count);
  }, [groupBy, rows, columns]);

  const colDefs = useMemo<LegacyColumnDef<NormalizedRow>[]>(() => {
    return columns.map((col) => ({
      id: col.key,
      accessorFn: (row) => row[col.key],
      header: col.label,
      sortingFn: (
        rowA: { getValue: (id: string) => unknown },
        rowB: { getValue: (id: string) => unknown },
        colId: string
      ) => {
        const a = rowA.getValue(colId);
        const b = rowB.getValue(colId);
        if (col.type === "number" || col.type === "currency") {
          return Number(a ?? 0) - Number(b ?? 0);
        }
        return collator.compare(String(a ?? ""), String(b ?? ""));
      },
      cell: ({ getValue }) => {
        const val = getValue();
        if (col.type === "badge") {
          const text = String(val ?? "").trim() || "—";
          return (
            <span className="inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] whitespace-nowrap">
              {text}
            </span>
          );
        }
        if (col.type === "boolean") {
          const on = Boolean(val);
          return (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                on
                  ? "bg-emerald-500/10 text-[var(--success)]"
                  : "bg-slate-500/10 text-[var(--text-muted)]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  on ? "bg-[var(--success)]" : "bg-[var(--text-muted)]"
                }`}
              />
              {on ? "Yes" : "No"}
            </span>
          );
        }
        const formatted = formatValue(val, col.type, currency);
        const isNum = col.type === "currency" || col.type === "number";
        const isLongText =
          col.key === "description" ||
          col.key === "usernote" ||
          col.key === "toppings" ||
          col.key === "product_service_categories" ||
          col.key.endsWith("_json") ||
          formatted.length > 60;
        return (
          <span
            className={`${
              isNum ? "font-mono tabular-nums block text-right" : ""
            } ${isLongText ? "max-w-[280px] truncate block" : "whitespace-nowrap"}`}
            title={formatted}
          >
            {formatted}
          </span>
        );
      },
    }));
  }, [columns, currency]);

  const table = useLegacyTable({
    data: rows,
    columns: colDefs,
    state: { sorting },
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      setSorting(next);
      if (next.length > 0) {
        const active = next[0];
        const colLabel =
          columns.find((c) => c.key === active.id)?.label ?? active.id;
        setStatusMessage(
          `Sorted by ${colLabel}, ${active.desc ? "descending" : "ascending"}, ${rows.length} rows`
        );
      } else {
        setStatusMessage("Sort cleared");
      }
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: { pageIndex: 0, pageSize },
    },
  });

  const mobileViewToggle = (
    <div
      role="group"
      aria-label="Mobile table view mode"
      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 shrink-0"
    >
      <button
        type="button"
        aria-pressed={mobileView === "cards"}
        onClick={() => setMobileView("cards")}
        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
          mobileView === "cards"
            ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs border border-[var(--border-subtle)]"
            : "text-[var(--text-secondary)]"
        }`}
      >
        <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Cards</span>
      </button>
      <button
        type="button"
        aria-pressed={mobileView === "table"}
        onClick={() => setMobileView("table")}
        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
          mobileView === "table"
            ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs border border-[var(--border-subtle)]"
            : "text-[var(--text-secondary)]"
        }`}
      >
        <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Table</span>
      </button>
    </div>
  );

  // Grouped Summary View
  if (groupBy && groupedSummary) {
    const groupColLabel = columns.find((c) => c.key === groupBy)?.label ?? groupBy;
    const numericCols = columns.filter((c) => {
      const isIdLike =
        c.key === "id" ||
        c.key.endsWith("_id") ||
        c.key === "state" ||
        c.key === "res_state" ||
        c.key === "pos_point_type" ||
        c.key === "category_display_order";
      return (
        (c.type === "currency" || c.type === "number") &&
        (!isIdLike || c.type === "currency")
      );
    });

    return (
      <div className="space-y-3">
        <div className="no-print flex sm:hidden items-center justify-between gap-2 text-xs">
          <span className="text-[var(--text-muted)]">
            {groupedSummary.length} group{groupedSummary.length === 1 ? "" : "s"} · tap a group to expand
          </span>
          {mobileViewToggle}
        </div>

        <div className="studio-table-container">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="grouped-table-caption"
            className={`studio-table-wrapper ${
              mobileView === "cards" ? "studio-table-stacked" : ""
            }`}
          >
            <table className="studio-table">
              <caption id="grouped-table-caption" className="sr-only-live">
                {caption} grouped by {groupColLabel}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{groupColLabel} (Group)</th>
                  <th scope="col" className="!text-right">
                    Rows
                  </th>
                  {numericCols.map((nc) => (
                    <th key={nc.key} scope="col" className="!text-right">
                      Sum: {nc.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groupedSummary.length === 0 ? (
                  <tr>
                    <td
                      colSpan={numericCols.length + 2}
                      className="studio-empty-cell text-center py-8 text-[var(--text-muted)]"
                    >
                      No matching records found.
                    </td>
                  </tr>
                ) : (
                  groupedSummary.map((grp) => {
                    const isOpen = Boolean(expandedGroups[grp.groupValue]);
                    return (
                      <Fragment key={grp.groupValue}>
                        <tr className="font-medium">
                          <th
                            scope="row"
                            data-label={groupColLabel}
                            className="text-left font-medium"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedGroups((prev) => ({
                                  ...prev,
                                  [grp.groupValue]: !prev[grp.groupValue],
                                }))
                              }
                              aria-expanded={isOpen}
                              className="inline-flex items-center gap-1.5 text-left hover:text-[var(--accent)] cursor-pointer"
                            >
                              {isOpen ? (
                                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span>{grp.groupValue}</span>
                            </button>
                          </th>
                          <td
                            data-label="Rows"
                            className="text-right font-mono tabular-nums"
                          >
                            {grp.count.toLocaleString()}
                          </td>
                          {numericCols.map((nc) => (
                            <td
                              key={nc.key}
                              data-label={nc.label}
                              className="text-right font-mono tabular-nums"
                            >
                              {formatValue(grp.sums[nc.key] ?? 0, nc.type, currency)}
                            </td>
                          ))}
                        </tr>
                        {isOpen &&
                          grp.rows.slice(0, 25).map((subRow, idx) => (
                            <tr
                              key={`${grp.groupValue}-sub-${idx}`}
                              className="studio-subrow bg-[var(--bg-canvas)]/60 text-xs text-[var(--text-secondary)]"
                            >
                              <td data-label="Record" className="sm:pl-8">
                                <span>
                                  {columns
                                    .slice(0, 3)
                                    .map(
                                      (c) =>
                                        `${c.label}: ${formatValue(subRow[c.key], c.type, currency)}`
                                    )
                                    .join(" · ")}
                                </span>
                              </td>
                              <td data-label="Row" className="text-right">
                                1
                              </td>
                              {numericCols.map((nc) => (
                                <td
                                  key={nc.key}
                                  data-label={nc.label}
                                  className="text-right font-mono tabular-nums"
                                >
                                  {formatValue(subRow[nc.key], nc.type, currency)}
                                </td>
                              ))}
                            </tr>
                          ))}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
              {totalsRow && groupedSummary.length > 0 && (
                <tfoot>
                  <tr>
                    <td data-label="Summary">
                      Grand Total ({groupedSummary.length} groups)
                    </td>
                    <td
                      data-label="Total Rows"
                      className="text-right font-mono tabular-nums"
                    >
                      {rows.length.toLocaleString()}
                    </td>
                    {numericCols.map((nc) => (
                      <td
                        key={nc.key}
                        data-label={`Total ${nc.label}`}
                        className="text-right font-mono tabular-nums"
                      >
                        {totalsRow[nc.key] !== undefined
                          ? formatValue(totalsRow[nc.key], nc.type, currency)
                          : "—"}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Standard Flat Tabular View
  const activeSort = sorting[0] ?? null;

  return (
    <div className="space-y-3">
      <div role="status" className="sr-only-live">
        {statusMessage}
      </div>

      {/* Mobile View Controls: Sort picker + Cards/Table toggle */}
      <div className="no-print flex sm:hidden items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          <select
            aria-label="Sort report rows"
            value={activeSort ? `${activeSort.id}::${activeSort.desc ? "desc" : "asc"}` : ""}
            onChange={(e) => {
              const raw = e.target.value;
              if (!raw) {
                setSorting([]);
                return;
              }
              const [id, dir] = raw.split("::");
              setSorting([{ id, desc: dir === "desc" }]);
            }}
            className="h-9 flex-1 min-w-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">Sort: Default</option>
            {columns.map((c) => (
              <Fragment key={c.key}>
                <option value={`${c.key}::desc`}>{c.label} (High → Low)</option>
                <option value={`${c.key}::asc`}>{c.label} (Low → High)</option>
              </Fragment>
            ))}
          </select>
        </div>
        {mobileViewToggle}
      </div>

      <div className="studio-table-container">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="report-table-caption"
          className={`studio-table-wrapper ${
            mobileView === "cards" ? "studio-table-stacked" : ""
          }`}
        >
          <table className="studio-table">
            <caption id="report-table-caption" className="sr-only-live">
              {caption}
            </caption>
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => {
                    const colMeta = columns.find((c) => c.key === header.column.id);
                    const sorted = header.column.getIsSorted();
                    const ariaSort =
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : undefined;
                    const isNumeric =
                      colMeta?.type === "currency" || colMeta?.type === "number";

                    return (
                      <th key={header.id} scope="col" aria-sort={ariaSort}>
                        <button
                          type="button"
                          title={`Sort by ${colMeta?.label ?? header.column.id}`}
                          onClick={header.column.getToggleSortingHandler()}
                          className={`w-full min-h-[36px] px-3 py-2 inline-flex items-center gap-1.5 hover:bg-[var(--bg-hover)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer ${
                            isNumeric ? "justify-end" : "justify-between"
                          }`}
                        >
                          <span>
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-[var(--text-muted)] shrink-0"
                          >
                            {sorted === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5 text-[var(--accent)]" />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="h-3.5 w-3.5 text-[var(--accent)]" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-50" />
                            )}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>

            <tbody>
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={Math.max(1, columns.length)}
                    className="studio-empty-cell text-center py-10 text-sm text-[var(--text-muted)]"
                  >
                    No rows match your current date range and filters.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id}>
                    {row.getVisibleCells().map((cell, cellIdx) => {
                      const colMeta = columns.find((c) => c.key === cell.column.id);
                      const label = colMeta?.label ?? cell.column.id;
                      if (cellIdx === 0) {
                        return (
                          <th
                            key={cell.id}
                            scope="row"
                            data-label={label}
                            className="font-medium text-left"
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </th>
                        );
                      }
                      return (
                        <td key={cell.id} data-label={label}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>

            {totalsRow && rows.length > 0 && (
              <tfoot>
                <tr>
                  {columns.map((col, idx) => {
                    if (idx === 0) {
                      return (
                        <td key={col.key} data-label="Summary">
                          Totals ({rows.length.toLocaleString()})
                        </td>
                      );
                    }
                    const val = totalsRow[col.key];
                    return (
                      <td
                        key={col.key}
                        data-label={val !== undefined ? col.label : undefined}
                        className="text-right font-mono tabular-nums"
                      >
                        {val !== undefined
                          ? formatValue(val, col.type, currency)
                          : ""}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Pagination Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center justify-between sm:justify-start gap-2">
          <span>
            Showing{" "}
            <strong className="text-[var(--text-primary)]">
              {table.getRowModel().rows.length}
            </strong>{" "}
            of{" "}
            <strong className="text-[var(--text-primary)]">
              {rows.length.toLocaleString()}
            </strong>{" "}
            rows
          </span>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              const next = Number(e.target.value);
              setPageSize(next);
              table.setPageSize(next);
            }}
            className="h-9 sm:h-7 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
          >
            {[25, 50, 100, 250, 1000].map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1.5">
          <button
            type="button"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
            className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:opacity-40 hover:bg-[var(--bg-elevated)] cursor-pointer disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <span className="px-2">
            Page {table.getState().pagination.pageIndex + 1} of{" "}
            {Math.max(1, table.getPageCount())}
          </span>
          <button
            type="button"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
            className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:opacity-40 hover:bg-[var(--bg-elevated)] cursor-pointer disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
