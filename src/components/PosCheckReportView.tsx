"use client";

import { Fragment, useMemo, useState } from "react";
import { CalendarDays, Receipt } from "lucide-react";
import type { NormalizedRow } from "@/types/pms";

export interface PosCheckGroup {
  displayCheckNo: number;
  dailyCheckNo: number;
  folioId: number;
  checkDate: string;
  checkTime: string;
  employee: string;
  guestCount: number;
  roomNo: string;
  billType: string;
  settlementMethod: string;
  checkTotal: number;
  itemQty: number;
  lines: NormalizedRow[];
}

export interface PosDailySummary {
  date: string;
  checkCount: number;
  itemQty: number;
  totalSales: number;
  roomBilledCount: number;
  directPaidCount: number;
}

export function formatUsDate(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  return `${m[2]}/${m[3]}/${m[1]}`;
}

export function formatMoneyPlain(val: number): string {
  const n = Number.isFinite(val) ? val : 0;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatQtyPlain(val: number): string {
  const n = Number.isFinite(val) ? val : 0;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function groupRowsIntoPosChecks(rows: NormalizedRow[]): {
  checks: PosCheckGroup[];
  dailySummaries: PosDailySummary[];
  totalChecks: number;
  totalGuests: number;
  totalSales: number;
} {
  const byFolio = new Map<number, NormalizedRow[]>();
  const folioOrder: number[] = [];

  for (const row of rows) {
    const fid = Number(row.folio_id ?? 0);
    if (!byFolio.has(fid)) {
      byFolio.set(fid, []);
      folioOrder.push(fid);
    }
    byFolio.get(fid)!.push(row);
  }

  const rawChecks: PosCheckGroup[] = folioOrder.map((fid) => {
    const lines = byFolio.get(fid) ?? [];
    const first = lines[0] ?? {};
    const itemLines = lines.filter((l) => l.line_type !== "Settlement");
    const checkTotal = Number(
      itemLines
        .reduce((sum, l) => sum + Number(l.extended_amt ?? 0), 0)
        .toFixed(2)
    );
    const itemQty = Number(
      itemLines.reduce((sum, l) => sum + Number(l.qty ?? 0), 0).toFixed(2)
    );
    const roomRaw = String(first.room_no ?? "").trim();

    return {
      displayCheckNo: Number(first.check_no ?? 0),
      dailyCheckNo: Number(first.daily_check_no ?? 0),
      folioId: fid,
      checkDate: String(first.check_date ?? ""),
      checkTime: String(first.check_time ?? ""),
      employee: String(first.employee ?? "—"),
      guestCount: Number(first.guest_count ?? 0),
      roomNo: roomRaw && roomRaw !== "—" ? roomRaw : "",
      billType: String(first.bill_type ?? "POS Walk-In"),
      settlementMethod: String(first.settlement_method ?? ""),
      checkTotal,
      itemQty,
      lines,
    };
  });

  // Ensure chronological order & clean sequential numbering 1..N
  rawChecks.sort((a, b) => {
    const dCmp = a.checkDate.localeCompare(b.checkDate);
    if (dCmp !== 0) return dCmp;
    const tCmp = a.checkTime.localeCompare(b.checkTime);
    if (tCmp !== 0) return tCmp;
    return a.folioId - b.folioId;
  });

  const dayMap = new Map<string, PosDailySummary>();
  const dayCheckCounter = new Map<string, number>();

  rawChecks.forEach((chk, idx) => {
    chk.displayCheckNo = idx + 1;
    const dNo = (dayCheckCounter.get(chk.checkDate) ?? 0) + 1;
    dayCheckCounter.set(chk.checkDate, dNo);
    chk.dailyCheckNo = dNo;

    const ds = dayMap.get(chk.checkDate) ?? {
      date: chk.checkDate,
      checkCount: 0,
      itemQty: 0,
      totalSales: 0,
      roomBilledCount: 0,
      directPaidCount: 0,
    };
    ds.checkCount += 1;
    ds.itemQty = Number((ds.itemQty + chk.itemQty).toFixed(2));
    ds.totalSales = Number((ds.totalSales + chk.checkTotal).toFixed(2));
    if (chk.billType === "Bill to Room") ds.roomBilledCount += 1;
    else ds.directPaidCount += 1;
    dayMap.set(chk.checkDate, ds);
  });

  const dailySummaries = Array.from(dayMap.values()).sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const totalChecks = rawChecks.length;
  const totalGuests = rawChecks.reduce((s, c) => s + (c.guestCount > 0 ? c.guestCount : 0), 0);
  const totalSales = Number(
    rawChecks.reduce((s, c) => s + c.checkTotal, 0).toFixed(2)
  );

  return {
    checks: rawChecks,
    dailySummaries,
    totalChecks,
    totalGuests,
    totalSales,
  };
}

export function PosCheckReportView({
  rows,
  currency,
}: {
  rows: NormalizedRow[];
  currency: string;
}) {
  const [selectedDay, setSelectedDay] = useState<string>("");

  const allGrouped = useMemo(() => groupRowsIntoPosChecks(rows), [rows]);

  const activeData = useMemo(() => {
    if (!selectedDay) return allGrouped;
    const dayRows = rows.filter((r) => String(r.check_date ?? "") === selectedDay);
    return groupRowsIntoPosChecks(dayRows);
  }, [rows, selectedDay, allGrouped]);

  const currencyPrefix = currency && currency !== "USD" ? `${currency} ` : "";

  if (allGrouped.totalChecks === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-14 px-6 text-center space-y-2">
        <Receipt className="h-7 w-7 mx-auto text-[var(--text-muted)]" />
        <p className="text-sm font-semibold">No POS checks found for this date range</p>
        <p className="text-xs text-[var(--text-secondary)]">
          Try selecting a wider date range (30D, YTD, or All) or increasing Fetch Depth.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Daily Bills Count Summary Strip */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>
              POS Bills per Day ({allGrouped.dailySummaries.length}{" "}
              {allGrouped.dailySummaries.length === 1 ? "day" : "days"} ·{" "}
              {allGrouped.totalChecks} total{" "}
              {allGrouped.totalChecks === 1 ? "check" : "checks"})
            </span>
          </div>
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay("")}
              className="no-print text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Show All Days ({allGrouped.totalChecks} checks)
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {allGrouped.dailySummaries.map((d) => {
            const active = selectedDay === d.date;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDay(active ? "" : d.date)}
                className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                }`}
              >
                <div className="font-mono font-semibold text-[11px]">
                  {formatUsDate(d.date)}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">{d.checkCount}</strong>{" "}
                  {d.checkCount === 1 ? "bill" : "bills"} ·{" "}
                  <span className="font-mono tabular-nums">
                    {currencyPrefix}${formatMoneyPlain(d.totalSales)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Exact POS Check Detail Sheet (matches legacy POS check template) */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-xs sm:text-[13px] text-[var(--text-primary)]">
            <thead>
              <tr className="border-b-2 border-[var(--border-strong)] bg-[var(--bg-elevated)]/60">
                <th className="py-2.5 pl-4 pr-2 text-left font-bold underline underline-offset-4 w-[11%]">
                  Item
                </th>
                <th className="py-2.5 px-2 text-left font-bold underline underline-offset-4 w-[31%]">
                  Description
                </th>
                <th className="py-2.5 px-2 text-left font-bold underline underline-offset-4 w-[12%]">
                  Date
                </th>
                <th className="py-2.5 px-2 text-left font-bold underline underline-offset-4 w-[10%]">
                  Time
                </th>
                <th className="py-2.5 px-2 text-right font-bold underline underline-offset-4 w-[8%]">
                  Quantity
                </th>
                <th className="py-2.5 px-2 text-right font-bold underline underline-offset-4 w-[9%]">
                  Price
                </th>
                <th className="py-2.5 px-2 text-right font-bold underline underline-offset-4 w-[9%]">
                  Discounts
                </th>
                <th className="py-2.5 pl-2 pr-4 text-right font-bold underline underline-offset-4 w-[10%]">
                  Extended Amt
                </th>
              </tr>
            </thead>

            <tbody>
              {activeData.checks.map((chk) => (
                <Fragment key={chk.folioId}>
                  {/* Check Header Row */}
                  <tr className="bg-[var(--bg-canvas)]/70 font-semibold">
                    <td className="pt-3 pb-1.5 pl-4 pr-2 whitespace-nowrap">
                      <span>Check: {chk.displayCheckNo}</span>
                    </td>
                    <td className="pt-3 pb-1.5 px-2 whitespace-nowrap" colSpan={2}>
                      <span>Employee: {chk.employee}</span>
                      <span className="ml-2 text-[11px] font-normal text-[var(--text-muted)] font-mono">
                        (Folio #{chk.folioId})
                      </span>
                    </td>
                    <td className="pt-3 pb-1.5 px-2 text-right whitespace-nowrap" colSpan={2}>
                      <span>Guest Count:</span>
                      <span className="ml-2 font-mono tabular-nums">
                        {chk.guestCount > 0 ? chk.guestCount : chk.roomNo ? `Rm ${chk.roomNo}` : ""}
                      </span>
                    </td>
                    <td className="pt-3 pb-1.5 px-2 text-right whitespace-nowrap" colSpan={2}>
                      <span>Check Total:</span>
                    </td>
                    <td className="pt-3 pb-1.5 pl-2 pr-4 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatMoneyPlain(chk.checkTotal)}
                    </td>
                  </tr>

                  {/* Item & Settlement Detail Lines */}
                  {chk.lines.map((line, lIdx) => {
                    const isSettlement = line.line_type === "Settlement";
                    const isLastLine = lIdx === chk.lines.length - 1;
                    const extVal = Number(line.extended_amt ?? 0);
                    return (
                      <tr
                        key={`${chk.folioId}-${lIdx}`}
                        className={`${
                          isLastLine
                            ? "border-b border-[var(--border-strong)]"
                            : ""
                        } ${
                          isSettlement
                            ? "text-[var(--text-secondary)]"
                            : "hover:bg-[var(--bg-elevated)]/40"
                        }`}
                      >
                        <td
                          className={`py-1 pl-4 pr-2 font-mono whitespace-nowrap ${
                            isLastLine ? "pb-2.5" : ""
                          }`}
                        >
                          {String(line.item_code ?? "")}
                        </td>
                        <td
                          className={`py-1 px-2 ${isLastLine ? "pb-2.5" : ""}`}
                        >
                          {String(line.description ?? "")}
                        </td>
                        <td
                          className={`py-1 px-2 font-mono tabular-nums whitespace-nowrap ${
                            isLastLine ? "pb-2.5" : ""
                          }`}
                        >
                          {formatUsDate(String(line.check_date ?? ""))}
                        </td>
                        <td
                          className={`py-1 px-2 font-mono tabular-nums whitespace-nowrap ${
                            isLastLine ? "pb-2.5" : ""
                          }`}
                        >
                          {String(line.check_time ?? "")}
                        </td>
                        <td
                          className={`py-1 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                            isLastLine ? "pb-2.5" : ""
                          }`}
                        >
                          {formatQtyPlain(Number(line.qty ?? 0))}
                        </td>
                        <td
                          className={`py-1 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                            isLastLine ? "pb-2.5" : ""
                          }`}
                        >
                          {formatMoneyPlain(Number(line.unit_price ?? 0))}
                        </td>
                        <td
                          className={`py-1 px-2 text-right font-mono tabular-nums whitespace-nowrap ${
                            isLastLine ? "pb-2.5" : ""
                          }`}
                        >
                          {formatMoneyPlain(Number(line.discounts ?? 0))}
                        </td>
                        <td
                          className={`py-1 pl-2 pr-4 text-right font-mono tabular-nums whitespace-nowrap ${
                            isLastLine ? "pb-2.5" : ""
                          }`}
                        >
                          {formatMoneyPlain(extVal)}
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {/* Boxed Grand Total Footer (matches bottom bar of template) */}
        <div className="p-3 sm:p-4 bg-[var(--bg-surface)]">
          <div className="rounded-lg border-2 border-[var(--border-strong)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm font-bold">
            <div className="flex items-center gap-3">
              <span>Total Checks:</span>
              <span className="font-mono tabular-nums">
                {activeData.totalChecks}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span>Total Guests:</span>
              <span className="font-mono tabular-nums">
                {activeData.totalGuests > 0 ? activeData.totalGuests : "—"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span>Total Sales:</span>
              <span className="font-mono tabular-nums">
                {currencyPrefix}
                {formatMoneyPlain(activeData.totalSales)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
