"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  EyeOff,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Square,
  X,
} from "lucide-react";
import type { RevenueSyncProgress } from "@/lib/revenue-sync";
import type { NormalizedRow } from "@/types/pms";

interface ScannedRoomType {
  roomType: string;
  roomCount: number;
  rooms: string[];
  reservationCount: number;
  hidden: boolean;
  defaultHidden: boolean;
}

export interface RoomTypeAnalysisItem {
  roomType: string;
  roomsCount: number;
  totalRoom: number;
  rented: number;
  available: number;
  revenue: number;
  adr: number;
  ocp: number;
  revpar: number;
}

export interface DailyAnalysisItem {
  dateYmd: string;
  dateSlash: string;
  dayName: string;
  totalRoom: number;
  rented: number;
  available: number;
  revenue: number;
  adr: number;
  ocp: number;
  revpar: number;
}

export interface RevenueAnalysisTotals {
  totalRoom: number;
  rented: number;
  available: number;
  revenue: number;
  adr: number;
  ocp: number;
  revpar: number;
}

export interface RevenueAnalysisParsed {
  periodStart: string;
  periodEnd: string;
  nights: number;
  physicalRooms: number;
  roomTypes: RoomTypeAnalysisItem[];
  roomTypeTotals: RevenueAnalysisTotals;
  daily: DailyAnalysisItem[];
  dailyTotals: RevenueAnalysisTotals;
}

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatRevSlashDate(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function getShortWeekday(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return WEEKDAYS_SHORT[dt.getUTCDay()] ?? "";
}

function calcTotals(
  items: { totalRoom: number; rented: number; revenue: number }[]
): RevenueAnalysisTotals {
  const totalRoom = items.reduce((s, r) => s + r.totalRoom, 0);
  const rented = items.reduce((s, r) => s + r.rented, 0);
  const available = totalRoom - rented;
  const revenue = Number(items.reduce((s, r) => s + r.revenue, 0).toFixed(2));
  const adr = rented > 0 ? Number((revenue / rented).toFixed(2)) : 0;
  const ocp = totalRoom > 0 ? Number(((rented / totalRoom) * 100).toFixed(1)) : 0;
  const revpar = totalRoom > 0 ? Number((revenue / totalRoom).toFixed(2)) : 0;
  return { totalRoom, rented, available, revenue, adr, ocp, revpar };
}

export function parseRevenueAnalysisRows(
  rows: NormalizedRow[]
): RevenueAnalysisParsed {
  const first = rows[0] ?? {};
  const roomTypes: RoomTypeAnalysisItem[] = [];
  const daily: DailyAnalysisItem[] = [];

  for (const r of rows) {
    const sec = String(r.section ?? "");
    const totalRoom = Number(r.total_room ?? 0);
    const rented = Number(r.rented ?? 0);
    const available =
      r.available !== undefined ? Number(r.available) : totalRoom - rented;
    const revenue = Number(r.revenue ?? 0);
    const adr = Number(r.adr ?? (rented > 0 ? revenue / rented : 0));
    const ocp = Number(
      r.ocp ?? (totalRoom > 0 ? (rented / totalRoom) * 100 : 0)
    );
    const revpar = Number(r.revpar ?? (totalRoom > 0 ? revenue / totalRoom : 0));

    if (sec === "Room Type Analysis") {
      roomTypes.push({
        roomType: String(r.room_type || "Standard"),
        roomsCount: Number(r.rooms_count ?? 0),
        totalRoom,
        rented,
        available,
        revenue: Number(revenue.toFixed(2)),
        adr: Number(adr.toFixed(2)),
        ocp: Number(ocp.toFixed(1)),
        revpar: Number(revpar.toFixed(2)),
      });
    } else if (sec === "Daily Analysis") {
      const ymd = String(r.date ?? "");
      daily.push({
        dateYmd: ymd,
        dateSlash: formatRevSlashDate(ymd),
        dayName: String(r.day_name || getShortWeekday(ymd)),
        totalRoom,
        rented,
        available,
        revenue: Number(revenue.toFixed(2)),
        adr: Number(adr.toFixed(2)),
        ocp: Number(ocp.toFixed(1)),
        revpar: Number(revpar.toFixed(2)),
      });
    }
  }

  return {
    periodStart: String(first.period_start ?? ""),
    periodEnd: String(first.period_end ?? ""),
    nights: Math.max(1, Number(first.nights ?? (daily.length || 1))),
    physicalRooms: Number(
      first.physical_rooms ?? (daily[0]?.totalRoom ?? 0)
    ),
    roomTypes,
    roomTypeTotals: calcTotals(roomTypes),
    daily,
    dailyTotals: calcTotals(daily),
  };
}

function fmtMoney(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtOcp(pct: number): string {
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

export function RevenueAnalysisView({
  rows,
  propertyId,
  sealedToken,
  propertyName,
  currency,
  isAdmin = false,
  truncated = false,
  pagesFetched,
  syncProgress,
  onSyncOlder,
  onFullResync,
  onStopSync,
  onRoomTypesSaved,
}: {
  rows: NormalizedRow[];
  propertyId?: string;
  sealedToken?: string;
  propertyName: string;
  currency: string;
  isAdmin?: boolean;
  truncated?: boolean;
  pagesFetched?: number;
  syncProgress?: RevenueSyncProgress | null;
  onSyncOlder?: () => void;
  onFullResync?: () => void;
  onStopSync?: () => void;
  onRoomTypesSaved?: (nextHiddenRoomTypes?: string[]) => void;
}) {
  const data = useMemo(() => parseRevenueAnalysisRows(rows), [rows]);
  const [roomPickerOpen, setRoomPickerOpen] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [savingRooms, setSavingRooms] = useState(false);
  const [scannedTypes, setScannedTypes] = useState<ScannedRoomType[]>([]);
  const [hiddenDraft, setHiddenDraft] = useState<string[]>([]);
  const [pickerErr, setPickerErr] = useState<string | null>(null);

  const openRoomTypePicker = async () => {
    if (!propertyId && !sealedToken) return;
    setRoomPickerOpen(true);
    setLoadingRooms(true);
    setPickerErr(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const storedPass = sessionStorage.getItem("studio_admin_passcode");
      if (storedPass) headers["x-admin-password"] = storedPass;

      const res = await fetch("/api/properties/room-types", {
        method: "POST",
        headers,
        body: JSON.stringify({ propertyId, sealedToken, action: "scan" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load room types");
      const list = (json.roomTypes ?? []) as ScannedRoomType[];
      setScannedTypes(list);
      setHiddenDraft(list.filter((r) => r.hidden).map((r) => r.roomType));
    } catch (err) {
      setPickerErr(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setLoadingRooms(false);
    }
  };

  const saveRoomTypeVisibility = async () => {
    if (!propertyId && !sealedToken) return;
    setSavingRooms(true);
    setPickerErr(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const storedPass = sessionStorage.getItem("studio_admin_passcode");
      if (storedPass) headers["x-admin-password"] = storedPass;

      const res = await fetch("/api/properties/room-types", {
        method: "POST",
        headers,
        body: JSON.stringify({
          propertyId,
          sealedToken,
          action: "save",
          hiddenRoomTypes: hiddenDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save room types");
      setRoomPickerOpen(false);
      onRoomTypesSaved?.(hiddenDraft);
    } catch (err) {
      setPickerErr(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingRooms(false);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden shadow-xs p-4 sm:p-7 space-y-6">
      {/* Live Incremental Sync Status Bar (works for all properties & all dates via browser IndexedDB) */}
      {syncProgress && (
        <div
          className={`no-print rounded-lg border px-3.5 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
            syncProgress.error
              ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
              : syncProgress.syncing
              ? "border-[var(--accent)]/35 bg-[var(--accent)]/5 text-[var(--text-primary)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {syncProgress.syncing ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent)]" />
            ) : syncProgress.error ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <span className="truncate">
              <strong className="text-[var(--text-primary)]">{syncProgress.message}</strong>
              {syncProgress.resCount > 0 || syncProgress.chgCount > 0 ? (
                <span className="text-[var(--text-muted)] font-mono ml-1.5">
                  ({syncProgress.resCount.toLocaleString()} bookings ·{" "}
                  {syncProgress.chgCount.toLocaleString()} room-rate lines)
                </span>
              ) : null}
              {syncProgress.error ? (
                <span className="ml-1.5 text-amber-700 dark:text-amber-300">
                  ({syncProgress.error})
                </span>
              ) : null}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {syncProgress.syncing && onStopSync && (
              <button
                type="button"
                onClick={onStopSync}
                className="h-6 px-2 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Square className="h-2.5 w-2.5" />
                <span>Stop</span>
              </button>
            )}
            {!syncProgress.syncing &&
              (!syncProgress.resReachedEnd || !syncProgress.chgReachedEnd) &&
              onSyncOlder && (
                <button
                  type="button"
                  onClick={onSyncOlder}
                  title="Continue loading older PMS history into local browser cache"
                  className="h-6 px-2 rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 text-[11px] font-semibold text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Database className="h-3 w-3" />
                  <span>Sync Older History</span>
                </button>
              )}
            {!syncProgress.syncing && onFullResync && (
              <button
                type="button"
                onClick={onFullResync}
                title="Re-scan reservations and charges from PMS (picks up edits/cancellations on older bookings)"
                className="h-6 px-2 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Full Re-sync</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Header matching InnGenius Revenue Analysis PDF */}
      {!syncProgress && truncated && (
        <div className="no-print rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            {pagesFetched === 0 ? (
              <>
                <strong>Background MySQL sync still in progress.</strong>{" "}
                Older reservations and <code className="font-mono">roomRates</code> charges for this hotel are still being backfilled by cron — past dates will match InnGenius completely once syncing reaches the end of history.
              </>
            ) : (
              <>
                <strong>Partial PMS history loaded</strong>
                {typeof pagesFetched === "number" ? ` (${pagesFetched} pages fetched)` : ""}.
                InnGenius&apos;s API has no date filter and returns newest records first, so older bookings and{" "}
                <code className="font-mono">roomRates</code> charges for this date range fell beyond the live page cap.
                Totals may be lower than InnGenius for past months on high-volume hotels.
              </>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-[var(--text-primary)]">
            {propertyName || "Property"}{" "}
            <span className="text-xs font-mono font-normal text-[var(--text-muted)]">
              ({currency})
            </span>
          </h2>
          <div className="text-xs text-[var(--text-secondary)] space-y-0.5 font-mono tabular-nums">
            <div>
              <span className="inline-block w-28 text-[var(--text-muted)] font-sans">
                Starting Date:
              </span>
              {formatRevSlashDate(data.periodStart)}
            </div>
            <div>
              <span className="inline-block w-28 text-[var(--text-muted)] font-sans">
                Ending Date:
              </span>
              {formatRevSlashDate(data.periodEnd)}
            </div>
            <div>
              <span className="inline-block w-28 text-[var(--text-muted)] font-sans">
                Nights:
              </span>
              {data.nights}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-1.5">
          <div className="bg-sky-500 text-white font-bold text-sm sm:text-base px-5 py-1.5 rounded-sm tracking-tight sm:min-w-[240px] text-right shadow-xs">
            Revenue Analysis
          </div>
          <div className="flex flex-wrap items-center sm:justify-end gap-x-3 gap-y-1.5 text-[11px] text-[var(--text-muted)] font-mono">
            <span className="sm:text-right">
              Inventory: <strong>{data.physicalRooms}</strong> rooms/night ·{" "}
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                Available = Total Room − Rented
              </span>{" "}
              · Excl. Cancel, No-Show &amp; Blocked
            </span>
            {isAdmin && (propertyId || sealedToken) && (
              <button
                type="button"
                onClick={openRoomTypePicker}
                title="Hide non-rental room types (Desk Folio, Connecting, Meeting Room, etc.) matching InnGenius"
                className="no-print h-6 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[11px] font-sans font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3 text-[var(--accent)]" />
                <span>Room Types Filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Admin Room Type Exclusion Drawer (Hide from room reports) */}
      {isAdmin && roomPickerOpen && (
        <div className="no-print rounded-xl border border-[var(--accent)]/35 bg-[var(--bg-canvas)] p-3.5 text-xs space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <EyeOff className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Hide Room Types from Reports (Other Rentals)</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Match InnGenius&apos;s <em>&ldquo;Hide from room reports (other rentals)&rdquo;</em>{" "}
                checkbox for this hotel. Checked room types are excluded from Room Type
                Analysis, Daily Analysis, Night Audit &amp; Breakfast.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close room type filter"
              onClick={() => setRoomPickerOpen(false)}
              className="p-1 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {pickerErr && (
            <div className="rounded-lg bg-rose-500/10 text-[var(--danger)] px-3 py-2 text-[11px]">
              {pickerErr}
            </div>
          )}

          {loadingRooms ? (
            <div className="py-5 flex items-center justify-center gap-2 text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
              <span>Scanning room types from InnGenius PMS...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {scannedTypes.map((item) => {
                const isHidden = hiddenDraft.some(
                  (h) => h.toLowerCase() === item.roomType.toLowerCase()
                );
                return (
                  <label
                    key={item.roomType}
                    className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                      isHidden
                        ? "border-amber-500/40 bg-amber-500/10 text-[var(--text-muted)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                    }`}
                  >
                    <span className="flex items-start gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isHidden}
                        onChange={(e) => {
                          setHiddenDraft((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, item.roomType]))
                              : prev.filter(
                                  (x) => x.toLowerCase() !== item.roomType.toLowerCase()
                                )
                          );
                        }}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold text-[var(--text-primary)] truncate">
                          {item.roomType}
                        </span>
                        <span className="block text-[10px] text-[var(--text-muted)] truncate">
                          {item.roomCount} room(s)
                          {item.rooms.length > 0
                            ? `: ${item.rooms.slice(0, 4).join(", ")}${
                                item.rooms.length > 4 ? "…" : ""
                              }`
                            : ""}{" "}
                          · {item.reservationCount} bookings
                        </span>
                      </span>
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        isHidden
                          ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-500/10 text-[var(--success)]"
                      }`}
                    >
                      {isHidden ? "Hidden" : "Shown"}
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRoomPickerOpen(false)}
              className="h-8 px-3 rounded-lg border border-[var(--border-strong)] text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={savingRooms || loadingRooms}
              onClick={saveRoomTypeVisibility}
              className="h-8 px-3.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingRooms ? "Saving..." : "Apply & Save for Hotel"}
            </button>
          </div>
        </div>
      )}

      {/* Section 1: Room Type Analysis */}
      <section className="space-y-2">
        <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
          Room Type Analysis
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b-2 border-[var(--border-strong)] text-[var(--text-primary)]">
                <th className="py-2 pr-3 text-left font-bold">Room Type</th>
                <th className="py-2 px-3 text-center font-bold">Total Room</th>
                <th className="py-2 px-3 text-center font-bold">Rented</th>
                <th className="py-2 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400">
                  Available
                </th>
                <th className="py-2 px-3 text-right font-bold">Revenue</th>
                <th className="py-2 px-3 text-right font-bold">ADR</th>
                <th className="py-2 px-3 text-right font-bold">Ocp</th>
                <th className="py-2 pl-3 text-right font-bold">RevPar</th>
              </tr>
            </thead>
            <tbody>
              {data.roomTypes.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-6 text-center text-xs text-[var(--text-muted)]"
                  >
                    No room types or bookings found in this range.
                  </td>
                </tr>
              ) : (
                data.roomTypes.map((rt) => (
                  <tr
                    key={rt.roomType}
                    className="border-b border-[var(--border-subtle)]/60 hover:bg-[var(--bg-elevated)]/40"
                  >
                    <td className="py-1.5 pr-3 font-medium text-[var(--text-primary)]">
                      {rt.roomType}
                    </td>
                    <td className="py-1.5 px-3 text-center font-mono tabular-nums">
                      {rt.totalRoom}
                    </td>
                    <td className="py-1.5 px-3 text-center font-mono tabular-nums">
                      {rt.rented}
                    </td>
                    <td className="py-1.5 px-3 text-center font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {rt.available}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                      {fmtMoney(rt.revenue)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                      {fmtMoney(rt.adr)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                      {fmtOcp(rt.ocp)}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono tabular-nums">
                      {fmtMoney(rt.revpar)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {data.roomTypes.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[var(--border-strong)] font-extrabold text-[var(--text-primary)] bg-[var(--bg-elevated)]/55">
                  <td className="py-2 pr-3">Total</td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums">
                    {data.roomTypeTotals.totalRoom}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums">
                    {data.roomTypeTotals.rented}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {data.roomTypeTotals.available}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {fmtMoney(data.roomTypeTotals.revenue)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {fmtMoney(data.roomTypeTotals.adr)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {fmtOcp(data.roomTypeTotals.ocp)}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums">
                    {fmtMoney(data.roomTypeTotals.revpar)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Section 2: Daily Analysis */}
      <section className="space-y-2 pt-2">
        <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
          Daily Analysis
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b-2 border-[var(--border-strong)] text-[var(--text-primary)]">
                <th className="py-2 pr-2 text-left font-bold">Date</th>
                <th className="py-2 px-2 text-left font-bold">Day</th>
                <th className="py-2 px-3 text-center font-bold">Total Room</th>
                <th className="py-2 px-3 text-center font-bold">Rented</th>
                <th className="py-2 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400">
                  Available
                </th>
                <th className="py-2 px-3 text-right font-bold">Revenue</th>
                <th className="py-2 px-3 text-right font-bold">ADR</th>
                <th className="py-2 px-3 text-right font-bold">Ocp</th>
                <th className="py-2 pl-3 text-right font-bold">RevPAR</th>
              </tr>
            </thead>
            <tbody>
              {data.daily.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-6 text-center text-xs text-[var(--text-muted)]"
                  >
                    No daily records available for this range.
                  </td>
                </tr>
              ) : (
                data.daily.map((d) => (
                  <tr
                    key={d.dateYmd}
                    className="border-b border-[var(--border-subtle)]/60 hover:bg-[var(--bg-elevated)]/40"
                  >
                    <td className="py-1.5 pr-2 font-mono tabular-nums text-[var(--text-primary)]">
                      {d.dateSlash}
                    </td>
                    <td className="py-1.5 px-2 text-[var(--text-secondary)]">
                      {d.dayName}
                    </td>
                    <td className="py-1.5 px-3 text-center font-mono tabular-nums">
                      {d.totalRoom}
                    </td>
                    <td className="py-1.5 px-3 text-center font-mono tabular-nums">
                      {d.rented}
                    </td>
                    <td className="py-1.5 px-3 text-center font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {d.available}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                      {fmtMoney(d.revenue)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                      {fmtMoney(d.adr)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                      {fmtOcp(d.ocp)}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono tabular-nums">
                      {fmtMoney(d.revpar)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {data.daily.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-[var(--border-strong)] font-extrabold text-[var(--text-primary)] bg-[var(--bg-elevated)]/55">
                  <td colSpan={2} className="py-2 pr-3">
                    Total ({data.nights} Night{data.nights === 1 ? "" : "s"})
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums">
                    {data.dailyTotals.totalRoom}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums">
                    {data.dailyTotals.rented}
                  </td>
                  <td className="py-2 px-3 text-center font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {data.dailyTotals.available}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {fmtMoney(data.dailyTotals.revenue)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {fmtMoney(data.dailyTotals.adr)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums">
                    {fmtOcp(data.dailyTotals.ocp)}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums">
                    {fmtMoney(data.dailyTotals.revpar)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
