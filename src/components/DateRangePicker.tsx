"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import {
  addDaysYmd,
  diffDaysYmd,
  formatYmd,
  getTodayYmd,
  parseYmd,
  resolveDatePreset,
} from "@/lib/dates";
import type { DatePreset } from "@/types/pms";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatPrettyDate(ymd: string): string {
  const p = parseYmd(ymd);
  if (!p) return "Select date";
  return `${SHORT_MONTHS[p.month - 1]} ${p.day}, ${p.year}`;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function getFirstWeekday(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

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
  onChange: (next: {
    preset: DatePreset;
    startDate: string;
    endDate: string;
  }) => void;
  onDateFieldChange?: (field: string) => void;
}) {
  const todayYmd = useMemo(() => getTodayYmd(timeZone), [timeZone]);
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState<string>(startDate || todayYmd);
  const [draftEnd, setDraftEnd] = useState<string>(endDate || startDate || todayYmd);
  const [pickingEnd, setPickingEnd] = useState(false);

  const initialAnchor = parseYmd(startDate || todayYmd) ?? {
    year: 2026,
    month: 12,
    day: 1,
  };
  const [viewYear, setViewYear] = useState(initialAnchor.year);
  const [viewMonth, setViewMonth] = useState(initialAnchor.month);
  const containerRef = useRef<HTMLDivElement>(null);

  const isTodaySelected =
    preset === "today" ||
    (startDate === todayYmd && endDate === todayYmd);

  const openPopover = () => {
    const s = startDate || todayYmd;
    const e = endDate || s;
    setDraftStart(s);
    setDraftEnd(e);
    setPickingEnd(false);
    const parsed = parseYmd(s) ?? parseYmd(todayYmd);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
    setOpen((v) => !v);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selectToday = () => {
    const resolved = resolveDatePreset("today", timeZone);
    onChange({
      preset: "today",
      startDate: resolved.startDate,
      endDate: resolved.endDate,
    });
    setOpen(false);
  };

  const shiftWindow = (direction: -1 | 1) => {
    const baseStart = startDate || todayYmd;
    const baseEnd = endDate || baseStart;
    const span = Math.max(1, (diffDaysYmd(baseStart, baseEnd) ?? 0) + 1);
    const nextStart = addDaysYmd(baseStart, direction * span);
    const nextEnd = addDaysYmd(baseEnd, direction * span);
    onChange({
      preset:
        nextStart === todayYmd && nextEnd === todayYmd ? "today" : "custom",
      startDate: nextStart,
      endDate: nextEnd,
    });
  };

  const stepMonth = (delta: -1 | 1) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const handleDayClick = (ymd: string) => {
    if (!pickingEnd) {
      setDraftStart(ymd);
      setDraftEnd(ymd);
      setPickingEnd(true);
    } else {
      if (ymd < draftStart) {
        setDraftEnd(draftStart);
        setDraftStart(ymd);
      } else {
        setDraftEnd(ymd);
      }
      setPickingEnd(false);
    }
  };

  const applyDraft = () => {
    const s = draftStart || todayYmd;
    const e = draftEnd || s;
    const finalStart = s <= e ? s : e;
    const finalEnd = s <= e ? e : s;
    onChange({
      preset:
        finalStart === todayYmd && finalEnd === todayYmd ? "today" : "custom",
      startDate: finalStart,
      endDate: finalEnd,
    });
    setOpen(false);
  };

  const calendarCells = useMemo(() => {
    const firstWeekday = getFirstWeekday(viewYear, viewMonth);
    const daysCount = getDaysInMonth(viewYear, viewMonth);
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysCount; d++) {
      cells.push(formatYmd({ year: viewYear, month: viewMonth, day: d }));
    }
    return cells;
  }, [viewYear, viewMonth]);

  const spanDays =
    startDate && endDate
      ? Math.max(1, (diffDaysYmd(startDate, endDate) ?? 0) + 1)
      : 0;

  const isSingleDay = Boolean(startDate && endDate && startDate === endDate);

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto"
    >
      {dateFields.length > 1 && onDateFieldChange && (
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] w-full sm:w-auto">
          <span className="sr-only">Date field</span>
          <select
            aria-label="Date field to filter"
            value={dateField}
            onChange={(e) => onDateFieldChange(e.target.value)}
            className="w-full sm:w-auto h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            {dateFields.map((df) => (
              <option key={df.key} value={df.key}>
                By: {df.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* Compact Today Quick Button */}
      <button
        type="button"
        onClick={selectToday}
        aria-pressed={isTodaySelected}
        className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
          isTodaySelected
            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs"
            : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
        }`}
      >
        <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Today</span>
      </button>

      {/* Redesigned Date Range Picker Widget */}
      <div className="inline-flex items-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xs overflow-hidden w-full sm:w-auto">
        <button
          type="button"
          title="Previous day / period"
          aria-label="Previous day or period"
          onClick={() => shiftWindow(-1)}
          className="h-9 px-2.5 border-r border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer shrink-0"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={openPopover}
          className="flex-1 sm:flex-none h-9 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/70 transition-colors cursor-pointer min-w-0"
        >
          <Calendar
            className="h-3.5 w-3.5 text-[var(--accent)] shrink-0"
            aria-hidden="true"
          />
          <span className="truncate font-semibold tabular-nums">
            {!startDate && !endDate
              ? "Select dates"
              : isSingleDay
                ? formatPrettyDate(startDate)
                : `${formatPrettyDate(startDate)} → ${formatPrettyDate(endDate)}`}
          </span>
          {spanDays > 1 && (
            <span className="rounded-md bg-[var(--accent-soft)] text-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold shrink-0">
              {spanDays}d
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 text-[var(--text-muted)] shrink-0 transition-transform ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          title="Next day / period"
          aria-label="Next day or period"
          onClick={() => shiftWindow(1)}
          className="h-9 px-2.5 border-l border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer shrink-0"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Interactive Calendar Range Popover */}
      {open && (
        <div
          role="dialog"
          aria-label="Choose date or date range"
          className="absolute left-0 top-[calc(100%+8px)] z-50 w-full sm:w-[320px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl p-3.5 space-y-3"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => stepMonth(-1)}
              className="h-8 w-8 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="text-xs font-bold tracking-tight text-[var(--text-primary)]">
              {MONTH_NAMES[viewMonth - 1]} {viewYear}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Next month"
                onClick={() => stepMonth(1)}
                className="h-8 w-8 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Close calendar"
                onClick={() => setOpen(false)}
                className="h-8 w-8 rounded-lg hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Selection Status Hint */}
          <div className="flex items-center justify-between rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px]">
            <span className="text-[var(--text-muted)]">
              {pickingEnd ? "Click end date (or Apply single day)" : "Selected:"}
            </span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {draftStart === draftEnd
                ? formatPrettyDate(draftStart)
                : `${formatPrettyDate(draftStart)} – ${formatPrettyDate(draftEnd)}`}
            </span>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-semibold text-[var(--text-muted)]">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((ymd, idx) => {
              if (!ymd) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }
              const rangeLow = draftStart <= draftEnd ? draftStart : draftEnd;
              const rangeHigh = draftStart <= draftEnd ? draftEnd : draftStart;
              const isEndpoint = ymd === rangeLow || ymd === rangeHigh;
              const inRange = ymd > rangeLow && ymd < rangeHigh;
              const isToday = ymd === todayYmd;
              const dayNum = Number(ymd.slice(8, 10));

              return (
                <button
                  key={ymd}
                  type="button"
                  onClick={() => handleDayClick(ymd)}
                  className={`h-8 rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    isEndpoint
                      ? "bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs"
                      : inRange
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  } ${
                    isToday && !isEndpoint
                      ? "ring-1 ring-[var(--accent)] font-semibold"
                      : ""
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Direct Inputs + Footer Actions */}
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                  From
                </span>
                <input
                  type="date"
                  value={draftStart}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDraftStart(v);
                    if (v && draftEnd && v > draftEnd) setDraftEnd(v);
                    setPickingEnd(false);
                  }}
                  className="w-full h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-[11px] font-mono text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-semibold uppercase text-[var(--text-muted)] block">
                  To
                </span>
                <input
                  type="date"
                  value={draftEnd}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDraftEnd(v);
                    if (v && draftStart && v < draftStart) setDraftStart(v);
                    setPickingEnd(false);
                  }}
                  className="w-full h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-[11px] font-mono text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={selectToday}
                className="h-8 px-2.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                Jump to Today
              </button>
              <button
                type="button"
                onClick={applyDraft}
                className="h-8 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                Apply Date
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
