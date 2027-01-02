"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, ChevronDown } from "lucide-react";
import {
  formatHfMmDdYy,
  parseHistoryForecastRows,
  type HistoryForecastDayItem,
  type HistoryForecastTotals,
} from "@/lib/history-forecast";
import type { NormalizedRow } from "@/types/pms";

function fmtMoney(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtPct(p: number): string {
  return `${p.toFixed(2)}%`;
}

const TERM_GLOSSARY: { term: string; meaning: string }[] = [
  {
    term: "History vs Forecast",
    meaning:
      "History = past stay dates before today (actual rooms & revenue). Forecast = today and future dates (on-the-books confirmed reservations).",
  },
  {
    term: "Total Occ.",
    meaning:
      "Total Occupied Rooms = Deduct Indiv. + Non-Ded. Indiv. + Deduct Group + Non-Ded. Group (excluding Day Use and No-Show).",
  },
  {
    term: "Arr. Rooms / Dep. Rooms",
    meaning:
      "Arrivals = rooms checking IN on that date. Departures = rooms checking OUT on that date.",
  },
  {
    term: "Comp. Rooms & House Use",
    meaning:
      "Comp = free guest rooms (VIP/agent/compensation). House Use = internal staff/owner stays. Both are included in Occ.% here.",
  },
  {
    term: "Deduct vs Non-Deduct (Indiv. / Group)",
    meaning:
      "Deduct = confirmed bookings that reduce available rooms. Non-Deduct = tentative/waitlist inquiries that do not block rooms (always 0 in InnGenius since all active reservations are Deduct). Group = InnGenius party bookings.",
  },
  {
    term: "Occ.%",
    meaning:
      "Occupancy % = Total Occ. ÷ (Physical Rooms − OOO Rooms) × 100. Blocked maintenance (OOO) rooms are excluded from capacity.",
  },
  {
    term: "Room Revenue (Net) & Average Rate (ADR)",
    meaning:
      "Net Room Revenue excludes room taxes/service charges and Day Use. Average Rate (ADR) = Room Revenue ÷ Total Occ.",
  },
  {
    term: "Day Use / No Show / OOO Rooms / Adl. & Chl.",
    meaning:
      "Day Use = same-day check-in & check-out. No Show = booked guest never arrived. OOO = Out-of-Order / Blocked room. Adl. & Chl. = total Adults + Children staying that night.",
  },
];

function SummaryRow({
  label,
  totals,
  isGrand = false,
}: {
  label: string;
  totals: HistoryForecastTotals;
  isGrand?: boolean;
}) {
  return (
    <tr
      className={
        isGrand
          ? "border-t-2 border-b-2 border-[var(--border-strong)] bg-[var(--bg-canvas)]/90 font-bold text-[var(--text-primary)]"
          : "border-t border-b border-[var(--border-strong)]/70 bg-[var(--bg-canvas)]/55 font-bold text-[var(--text-primary)]"
      }
    >
      <td className="px-2 py-2 whitespace-nowrap">{label}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.totalOcc}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.arrRooms}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.compRooms}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.houseUse}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.deductIndiv}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.nonDedIndiv}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.deductGroup}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.nonDedGroup}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{fmtPct(totals.occPct)}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{fmtMoney(totals.roomRevenue)}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{fmtMoney(totals.adr)}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.depRooms}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.dayUseRooms}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.noShowRooms}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.oooRooms}</td>
      <td className="px-2 py-2 text-right font-mono tabular-nums">{totals.adlChl}</td>
    </tr>
  );
}

function DayDataRow({
  item,
  isToday,
  isForecast,
}: {
  item: HistoryForecastDayItem;
  isToday: boolean;
  isForecast: boolean;
}) {
  return (
    <tr
      className={`border-b border-[var(--border-subtle)]/55 transition-colors hover:bg-[var(--bg-elevated)]/45 ${
        isToday ? "bg-[var(--accent-soft)]/45 font-medium" : ""
      }`}
    >
      <td className="px-2 py-1.5 font-mono tabular-nums whitespace-nowrap text-[var(--text-primary)]">
        <span>{item.dateShort}</span>{" "}
        <span className="text-[var(--text-muted)]">{item.dayName}</span>
        {isToday && (
          <span className="ml-1.5 rounded bg-[var(--accent)] px-1 py-0.2 text-[9px] font-sans font-bold text-[var(--accent-fg)] uppercase">
            Today
          </span>
        )}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums font-semibold">
        {item.totalOcc}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.arrRooms}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.compRooms}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.houseUse}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.deductIndiv}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[var(--text-muted)]">
        {item.nonDedIndiv}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.deductGroup}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[var(--text-muted)]">
        {item.nonDedGroup}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">
        {fmtPct(item.occPct)}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums font-medium">
        {fmtMoney(item.roomRevenue)}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">
        {fmtMoney(item.adr)}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.depRooms}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.dayUseRooms}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">
        {isForecast && item.noShowRooms === 0 ? "" : item.noShowRooms}
      </td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.oooRooms}</td>
      <td className="px-2 py-1.5 text-right font-mono tabular-nums">{item.adlChl}</td>
    </tr>
  );
}

export function HistoryForecastView({
  rows,
  propertyName,
  currency,
  truncated,
  pagesFetched,
}: {
  rows: NormalizedRow[];
  propertyName: string;
  currency: string;
  truncated?: boolean;
  pagesFetched?: number;
}) {
  const data = useMemo(() => parseHistoryForecastRows(rows), [rows]);
  const [glossaryOpen, setGlossaryOpen] = useState(false);

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 text-center text-xs text-[var(--text-secondary)]">
        No History &amp; Forecast rows found for this date range.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-xs space-y-5">
      {truncated && (
        <div className="no-print rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
          <div>
            {pagesFetched === 0 ? (
              <>
                <strong>Background MySQL sync still in progress.</strong>{" "}
                Reservation party/source/pax fields for this hotel are currently being updated in cPanel MySQL — History &amp; Forecast will match InnGenius completely once syncing reaches the end.
              </>
            ) : (
              <>
                <strong>Partial PMS history loaded</strong>
                {typeof pagesFetched === "number" ? ` (${pagesFetched} pages fetched)` : ""}. Older reservations or <code className="font-mono">roomRates</code> charges beyond the live fetch cap may fall outside this window on high-volume hotels.
              </>
            )}
          </div>
        </div>
      )}

      {/* Report Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <div className="text-xs font-mono text-[var(--text-muted)]">
            {propertyName || "Property"} ({currency}) · {data.physicalRooms} Physical Rooms
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)]">
            History and Forecast
          </h2>
        </div>

        <div className="text-[11px] font-mono text-[var(--text-muted)] sm:text-right">
          <div>
            From <strong className="text-[var(--text-primary)]">{formatHfMmDdYy(data.periodStart)}</strong> To{" "}
            <strong className="text-[var(--text-primary)]">{formatHfMmDdYy(data.periodEnd)}</strong> ({data.nights} nights)
          </div>
          <div>As of {data.todayYmd || "Today"} · Room Revenue: Net</div>
        </div>
      </div>

      {/* Executive Summary Cards (History vs Forecast split at a glance) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">Total Occupied Nights</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {data.grandTotals.totalOcc.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
            Hist {data.historyTotals.totalOcc} · Fcast {data.forecastTotals.totalOcc}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">Occupancy % (Excl. OOO)</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {fmtPct(data.grandTotals.occPct)}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
            Hist {fmtPct(data.historyTotals.occPct)} · Fcast {fmtPct(data.forecastTotals.occPct)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">Net Room Revenue</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {fmtMoney(data.grandTotals.roomRevenue)} {currency}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
            Hist {fmtMoney(data.historyTotals.roomRevenue)} · Fcast {fmtMoney(data.forecastTotals.roomRevenue)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
          <div className="text-[11px] font-medium text-[var(--text-muted)]">Average Rate (ADR)</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
            {fmtMoney(data.grandTotals.adr)} {currency}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-[var(--text-secondary)]">
            Hist {fmtMoney(data.historyTotals.adr)} · Fcast {fmtMoney(data.forecastTotals.adr)}
          </div>
        </div>
      </div>

      {/* Main OPERA-style History and Forecast Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-[11.5px] border-collapse">
          <thead>
            <tr className="border-b-2 border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text-secondary)]">
              <th className="px-2 py-2 text-left whitespace-nowrap">Date</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Total<br />Occ.</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Arr.<br />Rooms</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Comp.<br />Rooms</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">House<br />Use</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Deduct<br />Indiv.</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Non-Ded.<br />Indiv.</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Deduct<br />Group</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Non-Ded.<br />Group</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Occ.%</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Room Revenue</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Average Rate</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Dep.<br />Rooms</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Day Use<br />Rooms</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">No Show<br />Rooms</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">OOO<br />Rooms</th>
              <th className="px-2 py-2 text-right whitespace-nowrap">Adl. &amp;<br />Chl.</th>
            </tr>
          </thead>

          <tbody>
            {data.historyRows.length > 0 && (
              <>
                <tr>
                  <td
                    colSpan={17}
                    className="px-2 pt-2.5 pb-1 text-xs font-bold text-[var(--text-primary)]"
                  >
                    History
                  </td>
                </tr>
                {data.historyRows.map((item) => (
                  <DayDataRow
                    key={item.dateYmd}
                    item={item}
                    isToday={item.dateYmd === data.todayYmd}
                    isForecast={false}
                  />
                ))}
                <SummaryRow label="Subtotal" totals={data.historyTotals} />
              </>
            )}

            {data.forecastRows.length > 0 && (
              <>
                <tr>
                  <td
                    colSpan={17}
                    className="px-2 pt-3 pb-1 text-xs font-bold text-[var(--accent)]"
                  >
                    Forecast
                  </td>
                </tr>
                {data.forecastRows.map((item) => (
                  <DayDataRow
                    key={item.dateYmd}
                    item={item}
                    isToday={item.dateYmd === data.todayYmd}
                    isForecast={true}
                  />
                ))}
                <SummaryRow label="Subtotal" totals={data.forecastTotals} />
              </>
            )}

            <SummaryRow label="Total" totals={data.grandTotals} isGrand />
          </tbody>
        </table>
      </div>

      {/* Report Filter Spec Footer (mirrors OPERA history_forecast footer) */}
      <div className="pt-2 border-t border-[var(--border-subtle)] text-[10.5px] font-mono text-[var(--text-muted)] flex flex-wrap gap-x-5 gap-y-1">
        <span>From Date {formatHfMmDdYy(data.periodStart)}</span>
        <span>To Date {formatHfMmDdYy(data.periodEnd)}</span>
        <span>Pseudo Rooms N</span>
        <span>Include House Use in Occ.% and ADR Y</span>
        <span>Include Day Use in Occ.% and ADR N</span>
        <span>Include No Show in Occ.% and ADR N</span>
        <span>Exclude OOO from Occ.% Y</span>
        <span>Room Revenue Net</span>
      </div>

      {/* Interactive Glossary Helper */}
      <div className="no-print rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55">
        <button
          type="button"
          onClick={() => setGlossaryOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" />
            How to Read Each Column (Hospitality Glossary)
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform ${
              glossaryOpen ? "rotate-180" : ""
            }`}
          />
        </button>
        {glossaryOpen && (
          <div className="px-3.5 pb-3.5 pt-1 border-t border-[var(--border-subtle)] grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            {TERM_GLOSSARY.map((g) => (
              <div
                key={g.term}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
              >
                <div className="font-semibold text-[var(--text-primary)]">{g.term}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {g.meaning}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
