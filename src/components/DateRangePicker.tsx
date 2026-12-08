"use client";

import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { addDaysYmd, diffDaysYmd, resolveDatePreset } from "@/lib/dates";
import type { DatePreset } from "@/types/pms";

const PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last_7_days", label: "7D" },
  { id: "last_30_days", label: "30D" },
  { id: "this_month", label: "MTD" },
  { id: "last_month", label: "Last Mo" },
  { id: "this_year", label: "YTD" },
  { id: "all", label: "All" },
];

export function DateRangePicker({
  preset,
  startDate,
  endDate,
  dateField,
  dateFields,
  timeZone,
  onChange,
  onDateFieldChange,
}: {
  preset: DatePreset;
  startDate: string;
  endDate: string;
  dateField: string;
  dateFields: { key: string; label: string }[];
  timeZone?: string;
  onChange: (next: { preset: DatePreset; startDate: string; endDate: string }) => void;
  onDateFieldChange?: (field: string) => void;
}) {
  const selectPreset = (nextPreset: DatePreset) => {
    const resolved = resolveDatePreset(nextPreset, timeZone);
    onChange({
      preset: nextPreset,
      startDate: resolved.startDate,
      endDate: resolved.endDate,
    });
  };

  const shiftWindow = (direction: -1 | 1) => {
    if (!startDate || !endDate) return;
    const span = Math.max(1, (diffDaysYmd(startDate, endDate) ?? 0) + 1);
    onChange({
      preset: "custom",
      startDate: addDaysYmd(startDate, direction * span),
      endDate: addDaysYmd(endDate, direction * span),
    });
  };

  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
      {dateFields.length > 1 && onDateFieldChange && (
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] w-full sm:w-auto">
          <span className="sr-only">Date field</span>
          <select
            aria-label="Date field to filter"
            value={dateField}
            onChange={(e) => onDateFieldChange(e.target.value)}
            className="w-full sm:w-auto h-9 sm:h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            {dateFields.map((df) => (
              <option key={df.key} value={df.key}>
                By: {df.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <div
        role="group"
        aria-label="Date range presets"
        className="grid grid-cols-4 sm:inline-flex sm:flex-wrap items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5 gap-0.5 w-full sm:w-auto"
      >
        {PRESETS.map((p) => {
          const active = preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPreset(p.id)}
              aria-pressed={active}
              className={`text-center whitespace-nowrap rounded-md px-1.5 sm:px-2 py-1.5 sm:py-1 text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs border border-[var(--border-subtle)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="flex sm:inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 min-h-9 sm:h-8 w-full sm:w-auto">
        <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        <input
          type="date"
          aria-label="Start date"
          value={startDate}
          onChange={(e) =>
            onChange({
              preset: "custom",
              startDate: e.target.value,
              endDate,
            })
          }
          className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none flex-1 min-w-0 sm:flex-none sm:w-[114px]"
        />
        <span className="text-xs text-[var(--text-muted)] shrink-0">→</span>
        <input
          type="date"
          aria-label="End date"
          value={endDate}
          onChange={(e) =>
            onChange({
              preset: "custom",
              startDate,
              endDate: e.target.value,
            })
          }
          className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none flex-1 min-w-0 sm:flex-none sm:w-[114px]"
        />
        {startDate && endDate && (
          <div className="flex items-center border-l border-[var(--border-subtle)] pl-1 ml-0.5 shrink-0">
            <button
              type="button"
              title="Previous period"
              aria-label="Previous period"
              onClick={() => shiftWindow(-1)}
              className="p-1 sm:p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Next period"
              aria-label="Next period"
              onClick={() => shiftWindow(1)}
              className="p-1 sm:p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
