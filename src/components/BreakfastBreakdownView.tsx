"use client";

import { useMemo, useState } from "react";
import { Coffee, Eye, EyeOff, Users } from "lucide-react";
import type { NormalizedRow } from "@/types/pms";

const LONG_MONTHS = [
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

export function formatBfTitleDate(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "";
  return `${Number(m[3])} ${LONG_MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

export function formatBfCheckout(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  return `${m[3]}-${SHORT_MONTHS[Number(m[2]) - 1] ?? m[2]}-${m[1].slice(2)}`;
}

export function BreakfastBreakdownView({
  rows,
}: {
  rows: NormalizedRow[];
}) {
  const [showVacant, setShowVacant] = useState(true);
  const [overrides, setOverrides] = useState<
    Record<string, { bfAdult: number; bfKid: number }>
  >({});

  const breakfastDate = String(rows[0]?.breakfast_date ?? "");

  const displayRows = useMemo(() => {
    return showVacant
      ? rows
      : rows.filter((r) => Boolean(r.is_occupied));
  }, [rows, showVacant]);

  const totals = useMemo(() => {
    let occupiedCount = 0;
    let checkingOutCount = 0;
    let realAdult = 0;
    let realKid = 0;
    let bfAdult = 0;
    let bfKid = 0;

    for (const r of rows) {
      if (!r.is_occupied) continue;
      occupiedCount += 1;
      if (r.is_checking_out) checkingOutCount += 1;
      const key = `${r.roomno}-${r.reservation_id}`;
      const ov = overrides[key];
      realAdult += Number(r.real_adult ?? 0);
      realKid += Number(r.real_kid ?? 0);
      bfAdult += ov ? ov.bfAdult : Number(r.bf_adult ?? 0);
      bfKid += ov ? ov.bfKid : Number(r.bf_kid ?? 0);
    }
    return {
      occupiedCount,
      checkingOutCount,
      realAdult,
      realKid,
      bfAdult,
      bfKid,
    };
  }, [rows, overrides]);

  const toggleRoomBreakfast = (row: NormalizedRow) => {
    if (!row.is_occupied) return;
    const key = `${row.roomno}-${row.reservation_id}`;
    const cur = overrides[key];
    const curAdult = cur ? cur.bfAdult : Number(row.bf_adult ?? 0);
    const curKid = cur ? cur.bfKid : Number(row.bf_kid ?? 0);
    const isIncluded = curAdult > 0 || curKid > 0;
    setOverrides((prev) => ({
      ...prev,
      [key]: isIncluded
        ? { bfAdult: 0, bfKid: 0 }
        : {
            bfAdult: Number(row.real_adult ?? 0),
            bfKid: Number(row.real_kid ?? 0),
          },
    }));
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Summary Strip + Vacant Toggle */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Coffee className="h-3.5 w-3.5 text-amber-500" />
            <span>
              Breakfast Total:{" "}
              <strong className="font-mono text-amber-600 dark:text-amber-400">
                {totals.bfAdult} Adult{totals.bfAdult === 1 ? "" : "s"}
                {totals.bfKid > 0
                  ? ` + ${totals.bfKid} Kid${totals.bfKid === 1 ? "" : "s"}`
                  : ""}
              </strong>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5" />
            <span>
              {totals.occupiedCount} occupied room
              {totals.occupiedCount === 1 ? "" : "s"} ·{" "}
              <strong className="text-[var(--text-primary)]">
                {totals.checkingOutCount}
              </strong>{" "}
              checking out today
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-[11px] text-[var(--text-muted)]">
            Click a room&apos;s BF Include cell to toggle Breakfast / Room Only
          </span>
          <button
            type="button"
            onClick={() => setShowVacant((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              showVacant
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
            }`}
          >
            {showVacant ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span>{showVacant ? "Showing Vacant Rooms" : "Occupied Only"}</span>
          </button>
        </div>
      </div>

      {/* Exact PDF-Style Breakfast Breakdown Sheet */}
      <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden shadow-xs p-3 sm:p-6 space-y-3">
        <h2 className="text-center text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)]">
          List Breakfast Breakdown {formatBfTitleDate(breakfastDate)}
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse border-2 border-slate-900 dark:border-slate-500 text-xs sm:text-[13px] text-[var(--text-primary)]">
            <thead>
              <tr className="bg-[var(--bg-elevated)]/65">
                <th
                  rowSpan={2}
                  className="border border-slate-800 dark:border-slate-500 py-2 px-2.5 text-center font-bold w-[22%]"
                >
                  Name
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-800 dark:border-slate-500 py-2 px-2 text-center font-bold w-[9%]"
                >
                  Room Nº
                </th>
                <th
                  colSpan={2}
                  className="border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-bold w-[14%]"
                >
                  Real of Pax
                </th>
                <th
                  colSpan={2}
                  className="border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-bold w-[16%]"
                >
                  Breakfast Include
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-800 dark:border-slate-500 py-2 px-2 text-center font-bold w-[12%]"
                >
                  Nationality
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-800 dark:border-slate-500 py-2 px-2 text-center font-bold w-[16%]"
                >
                  Company
                </th>
                <th
                  rowSpan={2}
                  className="border border-slate-800 dark:border-slate-500 py-2 px-2 text-center font-bold w-[11%]"
                >
                  Checking Out
                </th>
              </tr>
              <tr className="bg-[var(--bg-elevated)]/65">
                <th className="border border-slate-800 dark:border-slate-500 py-1 px-2 text-center font-bold text-xs w-[7%]">
                  Adult
                </th>
                <th className="border border-slate-800 dark:border-slate-500 py-1 px-2 text-center font-bold text-xs w-[7%]">
                  Kid
                </th>
                <th className="border border-slate-800 dark:border-slate-500 py-1 px-2 text-center font-bold text-xs w-[8%]">
                  Adult
                </th>
                <th className="border border-slate-800 dark:border-slate-500 py-1 px-2 text-center font-bold text-xs w-[8%]">
                  Kid
                </th>
              </tr>
            </thead>

            <tbody>
              {displayRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="border border-slate-800 dark:border-slate-500 py-8 text-center text-xs text-[var(--text-muted)]"
                  >
                    No overnight guests found for {formatBfTitleDate(breakfastDate)}.
                  </td>
                </tr>
              ) : (
                displayRows.map((row, idx) => {
                  const occ = Boolean(row.is_occupied);
                  const key = `${row.roomno}-${row.reservation_id}`;
                  const ov = overrides[key];
                  const realAdult = Number(row.real_adult ?? 0);
                  const realKid = Number(row.real_kid ?? 0);
                  const bfAdult = ov ? ov.bfAdult : Number(row.bf_adult ?? 0);
                  const bfKid = ov ? ov.bfKid : Number(row.bf_kid ?? 0);
                  const isOutToday = Boolean(row.is_checking_out);
                  const promo = String(row.promo_note ?? "").trim();

                  return (
                    <tr
                      key={`${row.roomno}-${idx}`}
                      className={
                        occ
                          ? "hover:bg-[var(--bg-elevated)]/40"
                          : "bg-[var(--bg-canvas)]/35"
                      }
                    >
                      <td className="border border-slate-800 dark:border-slate-500 py-1.5 px-2.5 text-center font-medium">
                        {occ ? String(row.guest_name ?? "") : ""}
                      </td>
                      <td className="border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-bold font-mono">
                        {String(row.roomno ?? "")}
                      </td>
                      <td className="border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-mono tabular-nums">
                        {occ && realAdult > 0 ? realAdult : ""}
                      </td>
                      <td className="border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-mono tabular-nums">
                        {occ && realKid > 0 ? realKid : ""}
                      </td>
                      <td
                        onClick={() => toggleRoomBreakfast(row)}
                        title={
                          occ
                            ? "Click to toggle Breakfast Included / Room Only"
                            : undefined
                        }
                        className={`border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-mono tabular-nums ${
                          occ
                            ? "cursor-pointer hover:bg-amber-100/60 dark:hover:bg-amber-900/30"
                            : ""
                        }`}
                      >
                        {occ ? (bfAdult > 0 ? bfAdult : bfKid === 0 ? "RO" : "") : ""}
                      </td>
                      <td
                        onClick={() => toggleRoomBreakfast(row)}
                        title={
                          occ
                            ? "Click to toggle Breakfast Included / Room Only"
                            : undefined
                        }
                        className={`border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-mono tabular-nums ${
                          occ
                            ? "cursor-pointer hover:bg-amber-100/60 dark:hover:bg-amber-900/30"
                            : ""
                        }`}
                      >
                        {occ && bfKid > 0 ? bfKid : ""}
                      </td>
                      <td className="border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center">
                        {occ ? String(row.nationality ?? "") : ""}
                      </td>
                      <td className="border border-slate-800 dark:border-slate-500 py-1 px-2 text-center leading-snug">
                        {occ && (
                          <div>
                            <div className={promo ? "font-bold" : ""}>
                              {String(row.company ?? "")}
                            </div>
                            {promo && (
                              <div className="text-[11px] font-bold">
                                {promo}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td
                        className={`border border-slate-800 dark:border-slate-500 py-1.5 px-2 text-center font-mono whitespace-nowrap ${
                          isOutToday ? "font-extrabold" : ""
                        }`}
                      >
                        {occ ? formatBfCheckout(String(row.coutdate ?? "")) : ""}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Exact Peach / Orange Highlighted Totals Bar from PDF */}
            <tfoot>
              <tr>
                <td colSpan={2} className="py-2 px-2.5 text-right font-bold text-xs text-[var(--text-muted)]">
                  Total Pax:
                </td>
                <td className="py-2 px-2 text-center font-extrabold font-mono tabular-nums bg-amber-300/75 dark:bg-amber-600/45 border border-slate-800 dark:border-slate-500">
                  {totals.realAdult}
                </td>
                <td className="py-2 px-2 text-center font-extrabold font-mono tabular-nums bg-amber-300/75 dark:bg-amber-600/45 border border-slate-800 dark:border-slate-500">
                  {totals.realKid}
                </td>
                <td className="py-2 px-2 text-center font-extrabold font-mono tabular-nums bg-amber-300/75 dark:bg-amber-600/45 border border-slate-800 dark:border-slate-500">
                  {totals.bfAdult}
                </td>
                <td className="py-2 px-2 text-center font-extrabold font-mono tabular-nums bg-amber-300/75 dark:bg-amber-600/45 border border-slate-800 dark:border-slate-500">
                  {totals.bfKid}
                </td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
