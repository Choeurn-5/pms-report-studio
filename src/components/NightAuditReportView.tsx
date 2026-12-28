"use client";

import { useMemo, useState } from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  BedDouble,
  Calendar,
  Pencil,
  Check,
  X,
} from "lucide-react";
import type { NormalizedRow } from "@/types/pms";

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

export function formatNaDateSlash(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function formatNaDateShort(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  const mon = SHORT_MONTHS[Number(m[2]) - 1] ?? m[2];
  return `${m[3]} ${mon} ${m[1]}`;
}

export function formatNaMoney(val: number, decimals = 2): string {
  const n = Number.isFinite(val) ? val : 0;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatNaNumber(val: number): string {
  const n = Number.isFinite(val) ? val : 0;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
}

export interface NightAuditParsedData {
  periodStart: string;
  periodEnd: string;
  periodNights: number;
  detectedRooms: number;
  rentedRooms: number;
  blockedRooms: number;
  inHouseCount: number;
  arrivalsCount: number;
  departuresCount: number;
  revenue: number;
  roomCharges: number;
  adr: number;
  cancelNoShowCount: number;
  cancelNoShowRev: number;
  newResCount: number;
  newResRev: number;
  dailyStats: { label: string; amount: number }[];
  dailyStatsTotal: number;
  cashierRows: { type: string; amount: number }[];
  cashierTotal: number;
  depositRows: { type: string; amount: number }[];
  depositTotal: number;
  itemSales: { product: string; category: string; qty: number; amount: number }[];
  itemSalesTotalQty: number;
  itemSalesTotalAmt: number;
  extraCharges: { product: string; category: string; qty: number; amount: number }[];
  extraChargesTotalQty: number;
  extraChargesTotalAmt: number;
  inHouseGuests: NormalizedRow[];
  nextArrivals: NormalizedRow[];
  nextDepartures: NormalizedRow[];
  cancelNoShows: NormalizedRow[];
  newReservations: NormalizedRow[];
}

export function parseNightAuditRows(rows: NormalizedRow[]): NightAuditParsedData {
  const first = rows[0] ?? {};
  const dailyStats: { label: string; amount: number }[] = [];
  const cashierRows: { type: string; amount: number }[] = [];
  const depositRows: { type: string; amount: number }[] = [];
  const itemSales: { product: string; category: string; qty: number; amount: number }[] = [];
  const extraCharges: { product: string; category: string; qty: number; amount: number }[] = [];
  const inHouseGuests: NormalizedRow[] = [];
  const nextArrivals: NormalizedRow[] = [];
  const nextDepartures: NormalizedRow[] = [];
  const cancelNoShows: NormalizedRow[] = [];
  const newReservations: NormalizedRow[] = [];

  for (const r of rows) {
    const sec = String(r.section ?? "");
    if (sec === "Daily Stat") {
      dailyStats.push({
        label: String(r.stat_label ?? "RENT"),
        amount: Number(r.amount ?? 0),
      });
    } else if (sec === "Cashier") {
      cashierRows.push({
        type: String(r.stat_label || r.payment_method || "Unspecified"),
        amount: Number(r.amount ?? 0),
      });
    } else if (sec === "Deposit") {
      depositRows.push({
        type: String(r.stat_label || r.payment_method || "Unspecified"),
        amount: Number(r.amount ?? 0),
      });
    } else if (sec === "Item Sale") {
      itemSales.push({
        product: String(r.product || r.stat_label || "Item"),
        category: String(r.category_name || "POS"),
        qty: Number(r.qty ?? 0),
        amount: Number(r.amount ?? 0),
      });
    } else if (sec === "Extra Charge") {
      extraCharges.push({
        product: String(r.product || r.stat_label || "Extra Charge"),
        category: String(r.category_name || "Add-on"),
        qty: Number(r.qty ?? 0),
        amount: Number(r.amount ?? 0),
      });
    } else if (sec === "In-House Guest") {
      inHouseGuests.push(r);
    } else if (sec === "Next Day Arrival") {
      nextArrivals.push(r);
    } else if (sec === "Next Day Departure") {
      nextDepartures.push(r);
    } else if (sec === "Cancel / No-Show") {
      cancelNoShows.push(r);
    } else if (sec === "New Reservation") {
      newReservations.push(r);
    }
  }

  if (dailyStats.length === 0) {
    dailyStats.push({ label: "RENT", amount: Number(first.room_charges ?? 0) });
  }

  const dailyStatsTotal = Number(
    dailyStats.reduce((s, d) => s + d.amount, 0).toFixed(2)
  );
  const cashierTotal = Number(
    cashierRows.reduce((s, c) => s + c.amount, 0).toFixed(2)
  );
  const depositTotal = Number(
    depositRows.reduce((s, d) => s + d.amount, 0).toFixed(2)
  );
  const itemSalesTotalQty = Number(
    itemSales.reduce((s, i) => s + i.qty, 0).toFixed(2)
  );
  const itemSalesTotalAmt = Number(
    itemSales.reduce((s, i) => s + i.amount, 0).toFixed(2)
  );
  const extraChargesTotalQty = Number(
    extraCharges.reduce((s, i) => s + i.qty, 0).toFixed(2)
  );
  const extraChargesTotalAmt = Number(
    extraCharges.reduce((s, i) => s + i.amount, 0).toFixed(2)
  );

  return {
    periodStart: String(first.period_start ?? first.audit_date ?? ""),
    periodEnd: String(first.period_end ?? first.audit_date ?? ""),
    periodNights: Math.max(1, Number(first.period_nights ?? 1)),
    detectedRooms: Math.max(0, Number(first.room_capacity ?? 0)),
    rentedRooms: Math.max(0, Number(first.rented_rooms ?? inHouseGuests.length)),
    blockedRooms: Math.max(0, Number(first.blocked_rooms ?? 0)),
    inHouseCount: Number(first.in_house_count ?? inHouseGuests.length),
    arrivalsCount: Number(first.arrivals_count ?? 0),
    departuresCount: Number(first.departures_count ?? 0),
    revenue: Number(first.total_revenue ?? dailyStatsTotal),
    roomCharges: Number(first.room_charges ?? 0),
    adr: Number(first.adr ?? 0),
    cancelNoShowCount: Number(first.cancel_noshow_count ?? cancelNoShows.length),
    cancelNoShowRev: Number(first.cancel_noshow_rev ?? 0),
    newResCount: Number(first.new_res_count ?? newReservations.length),
    newResRev: Number(first.new_res_rev ?? 0),
    dailyStats,
    dailyStatsTotal,
    cashierRows,
    cashierTotal,
    depositRows,
    depositTotal,
    itemSales,
    itemSalesTotalQty,
    itemSalesTotalAmt,
    extraCharges,
    extraChargesTotalQty,
    extraChargesTotalAmt,
    inHouseGuests,
    nextArrivals,
    nextDepartures,
    cancelNoShows,
    newReservations,
  };
}

function GuestMovementTable({
  title,
  rows,
  headerClass,
  showRoomType = false,
  showIdCols = true,
  emptyText,
}: {
  title: string;
  rows: NormalizedRow[];
  headerClass: string;
  showRoomType?: boolean;
  showIdCols?: boolean;
  emptyText: string;
}) {
  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm sm:text-base font-bold tracking-tight text-[var(--text-primary)]">
          {title}
          <span className="ml-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-mono font-semibold text-[var(--text-secondary)]">
            {rows.length}
          </span>
        </h3>
      </div>

      <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-xs">
            <thead>
              <tr className={`${headerClass} text-left`}>
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                  First Name
                </th>
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                  Last Name
                </th>
                {showRoomType && (
                  <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                    Room Type
                  </th>
                )}
                {showIdCols && (
                  <>
                    <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                      ID Type
                    </th>
                    <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                      ID No
                    </th>
                  </>
                )}
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                  Room
                </th>
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold text-right">
                  Total
                </th>
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold text-right">
                  Rate
                </th>
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold text-center">
                  Occ.
                </th>
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                  Arrival
                </th>
                <th className="py-2 px-2.5 border-r border-black/15 dark:border-white/15 font-bold">
                  Departure
                </th>
                <th className="py-2 px-2.5 font-bold">Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={showRoomType ? (showIdCols ? 12 : 10) : showIdCols ? 11 : 9}
                    className="py-4 px-3 text-center text-xs text-[var(--text-muted)]"
                  >
                    {emptyText}
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr
                    key={`${title}-${r.reservation_id ?? i}-${i}`}
                    className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/40"
                  >
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] font-medium text-[var(--accent)]">
                      {String(r.firstname || "—")}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] font-medium">
                      {String(r.lastname || "—")}
                    </td>
                    {showRoomType && (
                      <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)]">
                        {String(r.roomtype || "—")}
                      </td>
                    )}
                    {showIdCols && (
                      <>
                        <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          {String(r.id_type || "") || "—"}
                        </td>
                        <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] font-mono text-[var(--text-secondary)]">
                          {String(r.id_no || "") || "—"}
                        </td>
                      </>
                    )}
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] font-mono font-semibold whitespace-nowrap">
                      {String(r.roomno || "-")}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums whitespace-nowrap">
                      {formatNaMoney(Number(r.total_amount ?? 0), 2)}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums whitespace-nowrap">
                      {formatNaMoney(Number(r.rate ?? 0), 2)}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] text-center font-mono tabular-nums">
                      {formatNaNumber(Number(r.occupancy ?? 0))}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] font-mono whitespace-nowrap">
                      {formatNaDateShort(String(r.cindate ?? ""))}
                    </td>
                    <td className="py-1.5 px-2.5 border-r border-[var(--border-subtle)] font-mono whitespace-nowrap">
                      {formatNaDateShort(String(r.coutdate ?? ""))}
                    </td>
                    <td className="py-1.5 px-2.5">{String(r.source || "Direct")}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

const AVAIL_COLORS = {
  available: "#22d3ee", // bright cyan matching PDF
  rented: "#fbbf24", // warm amber/gold
  blocked: "#fef08a", // soft yellow
};

export function NightAuditReportView({
  rows,
  propertyId,
  propertyName,
  currency,
}: {
  rows: NormalizedRow[];
  propertyId?: string;
  propertyName: string;
  currency: string;
}) {
  const storageKey = `na_total_rooms_${propertyId || "default"}`;
  const [customRooms, setCustomRooms] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(storageKey);
      const n = raw ? Number(raw) : 0;
      return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
    } catch {
      return null;
    }
  });
  const [editingRooms, setEditingRooms] = useState(false);
  const [draftRooms, setDraftRooms] = useState("");

  const data = useMemo(() => parseNightAuditRows(rows), [rows]);

  // Dynamic room capacity & derived KPIs (updates instantaneously when admin sets room count)
  const totalRooms = Math.max(
    customRooms ?? data.detectedRooms,
    data.rentedRooms + data.blockedRooms
  );
  const roomXNights = totalRooms * data.periodNights;
  const availableRooms = Math.max(
    0,
    totalRooms - data.rentedRooms - data.blockedRooms
  );
  const revparBase = data.roomCharges > 0 ? data.roomCharges : data.revenue;
  const revpar =
    roomXNights > 0 ? Number((revparBase / roomXNights).toFixed(2)) : 0;

  const pieTotal = Math.max(1, availableRooms + data.rentedRooms + data.blockedRooms);
  const availPct = Math.round((availableRooms / pieTotal) * 100);
  const rentedPct = Math.round((data.rentedRooms / pieTotal) * 100);
  const blockedPct = Math.max(0, 100 - availPct - rentedPct);

  const pieData = [
    { name: "Available", value: availableRooms, pct: availPct, color: AVAIL_COLORS.available },
    { name: "Rented", value: data.rentedRooms, pct: rentedPct, color: AVAIL_COLORS.rented },
    { name: "Blocked", value: data.blockedRooms, pct: blockedPct, color: AVAIL_COLORS.blocked },
  ];

  const currencySymbol = currency === "USD" ? "$" : `${currency} `;

  const saveCustomRooms = () => {
    const parsed = Number(draftRooms);
    if (Number.isFinite(parsed) && parsed > 0) {
      const rounded = Math.round(parsed);
      setCustomRooms(rounded);
      try {
        localStorage.setItem(storageKey, String(rounded));
      } catch {
        // ignore storage failure
      }
    } else {
      setCustomRooms(null);
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore storage failure
      }
    }
    setEditingRooms(false);
  };

  const kpiCards = [
    { label: "In House", value: formatNaNumber(data.inHouseCount) },
    { label: "Arrivals", value: formatNaNumber(data.arrivalsCount) },
    { label: "Departures", value: formatNaNumber(data.departuresCount) },
    { label: "Revenue", value: `${currencySymbol}${formatNaMoney(data.revenue, 2)}` },
    { label: "ADR", value: `${currencySymbol}${formatNaMoney(data.adr, 2)}` },
    { label: "REVPAR", value: `${currencySymbol}${formatNaMoney(revpar, 2)}` },
    {
      label: "Room Charges",
      value: `${currencySymbol}${formatNaMoney(data.roomCharges, 2)}`,
    },
    { label: "Room X Nights", value: formatNaNumber(roomXNights) },
    { label: "Cancel/NoShow count", value: formatNaNumber(data.cancelNoShowCount) },
    {
      label: "Cancel/NoShow Rev.",
      value:
        data.cancelNoShowRev > 0
          ? `${currencySymbol}${formatNaMoney(data.cancelNoShowRev, 2)}`
          : "0.00",
    },
    { label: "New Res. count", value: formatNaNumber(data.newResCount) },
    {
      label: "New Res. Revenue",
      value: `${currencySymbol}${formatNaMoney(data.newResRev, 2)}`,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Executive Header Banner (mirrors Night Audit PDF header) */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xs">
        <div className="bg-sky-500 text-white px-4 sm:px-5 py-2 flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide opacity-90">
            {propertyName} ({currency})
          </span>
          <span className="text-sm sm:text-base font-bold tracking-tight">
            Night Audit Report
          </span>
        </div>

        <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5 text-xs sm:text-sm">
            <div className="flex items-center gap-2 text-[var(--text-secondary)]">
              <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>
                Starting Date:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {formatNaDateSlash(data.periodStart)}
                </strong>
              </span>
              <span className="mx-1">·</span>
              <span>
                Ending Date:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {formatNaDateSlash(data.periodEnd)}
                </strong>
              </span>
            </div>
            <div className="text-xs text-[var(--text-muted)] pl-5">
              Nights:{" "}
              <strong className="font-mono text-[var(--text-primary)]">
                {data.periodNights}
              </strong>
            </div>
          </div>

          {/* Dynamic Total Room Capacity Override */}
          <div className="no-print flex items-center gap-2 text-xs">
            <BedDouble className="h-4 w-4 text-[var(--text-muted)]" />
            {editingRooms ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  placeholder={String(data.detectedRooms || 15)}
                  value={draftRooms}
                  onChange={(e) => setDraftRooms(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveCustomRooms();
                    if (e.key === "Escape") setEditingRooms(false);
                  }}
                  className="h-8 w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs font-mono"
                />
                <button
                  type="button"
                  aria-label="Save total rooms"
                  onClick={saveCustomRooms}
                  className="h-8 px-2 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Cancel"
                  onClick={() => setEditingRooms(false)}
                  className="h-8 px-2 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftRooms(String(customRooms ?? data.detectedRooms ?? ""));
                  setEditingRooms(true);
                }}
                className="h-8 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1.5 font-medium cursor-pointer"
                title="Click to override total room count for exact REVPAR & Room x Nights"
              >
                <span>
                  Total Rooms:{" "}
                  <strong className="font-mono">{totalRooms}</strong>
                  {customRooms ? " (custom)" : " (auto)"}
                </span>
                <Pencil className="h-3 w-3 text-[var(--text-muted)]" />
              </button>
            )}
          </div>
        </div>

        {/* 12 Red-Bordered Signature KPI Cards (2 rows x 6 on desktop) */}
        <div className="px-4 pb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {kpiCards.map((k) => (
            <div
              key={k.label}
              className="border-2 border-red-500/85 dark:border-red-400/75 rounded-md overflow-hidden bg-[var(--bg-surface)] text-center flex flex-col"
            >
              <div className="px-2 py-2 border-b border-red-500/85 dark:border-red-400/75 text-[11px] sm:text-xs font-bold leading-tight text-[var(--text-primary)] min-h-[38px] flex items-center justify-center">
                {k.label}
              </div>
              <div className="px-2 py-2.5 text-sm sm:text-base font-extrabold font-mono tabular-nums text-[var(--text-primary)]">
                {k.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Room Availability Chart + Daily Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="text-sm sm:text-base font-bold tracking-tight">
            Room availability status
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-7 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData.filter((d) => d.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={82}
                    innerRadius={28}
                    paddingAngle={1.5}
                  >
                    {pieData
                      .filter((d) => d.value > 0)
                      .map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={entry.color}
                          stroke="rgba(15,23,42,0.18)"
                        />
                      ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, name) => [
                      `${val} room${Number(val) === 1 ? "" : "s"}`,
                      String(name),
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="sm:col-span-5 space-y-2">
              {pieData.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: d.color }}
                    />
                    <span>
                      {d.value} {d.name}
                    </span>
                  </span>
                  <span className="font-mono font-bold tabular-nums">{d.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Daily Statistics */}
        <div className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="text-sm sm:text-base font-bold tracking-tight">
            Daily Statistics
          </h3>
          <div className="rounded-lg border border-[var(--border-strong)] overflow-hidden">
            <table className="w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-sky-100 dark:bg-sky-900/40 text-[var(--text-primary)]">
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] text-left font-bold">
                    Category
                  </th>
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] text-right font-bold">
                    Revenue
                  </th>
                  <th className="py-2 px-3 text-right font-bold">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.dailyStats.map((ds) => (
                  <tr
                    key={ds.label}
                    className="border-t border-[var(--border-subtle)]"
                  >
                    <td className="py-2 px-3 border-r border-[var(--border-subtle)] font-bold bg-sky-50/70 dark:bg-sky-950/25">
                      {ds.label}
                    </td>
                    <td className="py-2 px-3 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums">
                      {formatNaMoney(ds.amount, 2)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {formatNaMoney(ds.amount, 2)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-[var(--border-strong)] font-bold bg-sky-100/90 dark:bg-sky-900/45">
                  <td className="py-2 px-3 border-r border-[var(--border-subtle)]">
                    Total
                  </td>
                  <td className="py-2 px-3 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums">
                    {formatNaMoney(data.dailyStatsTotal, 2)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {formatNaMoney(data.dailyStatsTotal, 2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Cashier Report & Deposits Taken (Side-by-Side) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <h3 className="text-sm sm:text-base font-bold tracking-tight">
            Cashier Report
          </h3>
          <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-indigo-200 dark:bg-indigo-900/55 text-[var(--text-primary)]">
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] text-left font-bold">
                    Type
                  </th>
                  <th className="py-2 px-3 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.cashierRows.length === 0 ? (
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td
                      colSpan={2}
                      className="py-4 px-3 text-center text-[var(--text-muted)]"
                    >
                      No cashier transactions for this period
                    </td>
                  </tr>
                ) : (
                  data.cashierRows.map((c, i) => (
                    <tr
                      key={c.type}
                      className={`border-t border-[var(--border-subtle)] ${
                        i % 2 === 1 ? "bg-indigo-50/60 dark:bg-indigo-950/20" : ""
                      }`}
                    >
                      <td className="py-1.5 px-3 border-r border-[var(--border-subtle)]">
                        {c.type}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                        {formatNaMoney(c.amount, 2)}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="border-t-2 border-[var(--border-strong)] font-bold bg-indigo-200/90 dark:bg-indigo-900/60">
                  <td className="py-2 px-3 border-r border-[var(--border-subtle)]">
                    Total
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {formatNaMoney(data.cashierTotal, 2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-sm sm:text-base font-bold tracking-tight">
            Deposits Taken
          </h3>
          <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-indigo-200 dark:bg-indigo-900/55 text-[var(--text-primary)]">
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] text-left font-bold">
                    Type
                  </th>
                  <th className="py-2 px-3 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.depositRows.length === 0 ? (
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td
                      colSpan={2}
                      className="py-4 px-3 text-center text-[var(--text-muted)]"
                    >
                      No deposits recorded for this period
                    </td>
                  </tr>
                ) : (
                  data.depositRows.map((d, i) => (
                    <tr
                      key={d.type}
                      className={`border-t border-[var(--border-subtle)] ${
                        i % 2 === 1 ? "bg-indigo-50/60 dark:bg-indigo-950/20" : ""
                      }`}
                    >
                      <td className="py-1.5 px-3 border-r border-[var(--border-subtle)]">
                        {d.type}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                        {formatNaMoney(d.amount, 2)}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="border-t-2 border-[var(--border-strong)] font-bold bg-indigo-200/90 dark:bg-indigo-900/60">
                  <td className="py-2 px-3 border-r border-[var(--border-subtle)]">
                    Total
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {formatNaMoney(data.depositTotal, 2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Item Sales (POS / F&B) */}
      <section className="space-y-1.5">
        <h3 className="text-sm sm:text-base font-bold tracking-tight">
          Item Sales
          <span className="ml-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-mono font-semibold text-[var(--text-secondary)]">
            {data.itemSales.length}
          </span>
        </h3>
        <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--bg-elevated)] text-left">
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] font-bold">
                    Product / Item
                  </th>
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] font-bold">
                    Category
                  </th>
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] text-right font-bold">
                    Qty
                  </th>
                  <th className="py-2 px-3 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.itemSales.length === 0 ? (
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td
                      colSpan={4}
                      className="py-4 px-3 text-center text-[var(--text-muted)]"
                    >
                      No POS item sales posted for this period
                    </td>
                  </tr>
                ) : (
                  <>
                    {data.itemSales.map((it) => (
                      <tr
                        key={`${it.product}-${it.category}`}
                        className="border-t border-[var(--border-subtle)]"
                      >
                        <td className="py-1.5 px-3 border-r border-[var(--border-subtle)] font-medium">
                          {it.product}
                        </td>
                        <td className="py-1.5 px-3 border-r border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          {it.category}
                        </td>
                        <td className="py-1.5 px-3 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums">
                          {formatNaNumber(it.qty)}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                          {formatNaMoney(it.amount, 2)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-[var(--border-strong)] font-bold bg-[var(--bg-elevated)]">
                      <td
                        colSpan={2}
                        className="py-2 px-3 border-r border-[var(--border-subtle)]"
                      >
                        Total Item Sales
                      </td>
                      <td className="py-2 px-3 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums">
                        {formatNaNumber(data.itemSalesTotalQty)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {formatNaMoney(data.itemSalesTotalAmt, 2)}
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Extra Charge (Add-ons & Other Non-POS Charges) */}
      <section className="space-y-1.5">
        <h3 className="text-sm sm:text-base font-bold tracking-tight">
          Extra Charge
          <span className="ml-2 rounded-full bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-300">
            {data.extraCharges.length}
          </span>
        </h3>
        <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-amber-100/80 dark:bg-amber-900/35 text-left">
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] font-bold">
                    Charge / Description
                  </th>
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] font-bold">
                    Category / Type
                  </th>
                  <th className="py-2 px-3 border-r border-[var(--border-subtle)] text-right font-bold">
                    Qty
                  </th>
                  <th className="py-2 px-3 text-right font-bold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.extraCharges.length === 0 ? (
                  <tr className="border-t border-[var(--border-subtle)]">
                    <td
                      colSpan={4}
                      className="py-4 px-3 text-center text-[var(--text-muted)]"
                    >
                      No extra charges or add-ons posted for this period
                    </td>
                  </tr>
                ) : (
                  <>
                    {data.extraCharges.map((ex) => (
                      <tr
                        key={`${ex.product}-${ex.category}`}
                        className="border-t border-[var(--border-subtle)]"
                      >
                        <td className="py-1.5 px-3 border-r border-[var(--border-subtle)] font-medium">
                          {ex.product}
                        </td>
                        <td className="py-1.5 px-3 border-r border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          {ex.category}
                        </td>
                        <td className="py-1.5 px-3 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums">
                          {formatNaNumber(ex.qty)}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                          {formatNaMoney(ex.amount, 2)}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t-2 border-[var(--border-strong)] font-bold bg-amber-100/60 dark:bg-amber-900/30">
                      <td
                        colSpan={2}
                        className="py-2 px-3 border-r border-[var(--border-subtle)]"
                      >
                        Total Extra Charges
                      </td>
                      <td className="py-2 px-3 border-r border-[var(--border-subtle)] text-right font-mono tabular-nums">
                        {formatNaNumber(data.extraChargesTotalQty)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {formatNaMoney(data.extraChargesTotalAmt, 2)}
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5 Guest Movement Lists (color-coded exactly like the PDF template) */}
      <GuestMovementTable
        title="In-House guest list"
        rows={data.inHouseGuests}
        headerClass="bg-indigo-200 dark:bg-indigo-900/55 text-[var(--text-primary)]"
        emptyText="No in-house guests for this date range"
      />

      <GuestMovementTable
        title="Next Days Arrivals"
        rows={data.nextArrivals}
        headerClass="bg-emerald-300 dark:bg-emerald-900/55 text-[var(--text-primary)]"
        emptyText="No arrivals scheduled for the next day"
      />

      <GuestMovementTable
        title="Next Days Departures"
        rows={data.nextDepartures}
        headerClass="bg-rose-300 dark:bg-rose-900/55 text-[var(--text-primary)]"
        emptyText="No departures scheduled for the next day"
      />

      <GuestMovementTable
        title="Cancellations & NoShows"
        rows={data.cancelNoShows}
        headerClass="bg-amber-200 dark:bg-amber-900/50 text-[var(--text-primary)]"
        emptyText="No cancellations or no-shows in this period"
      />

      <GuestMovementTable
        title="New Reservations"
        rows={data.newReservations}
        headerClass="bg-rose-300/90 dark:bg-rose-950/65 text-[var(--text-primary)]"
        showRoomType
        showIdCols={false}
        emptyText="No new reservations created in this period"
      />
    </div>
  );
}
