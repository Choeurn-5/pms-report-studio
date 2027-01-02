"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Download,
  Loader2,
  Printer,
  Receipt,
  Square,
  X,
} from "lucide-react";
import type { PmsPagerProgress } from "@/lib/pms-pager";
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
  guestName: string;
  outletName: string;
  billType: string;
  settlementMethod: string;
  checkTotal: number;
  subtotalExclTax: number;
  taxTotal: number;
  discountTotal: number;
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
    const subtotalExclTax = Number(
      itemLines
        .reduce((sum, l) => sum + Number(l.base_amount ?? 0), 0)
        .toFixed(2)
    );
    const taxTotal = Number(
      itemLines
        .reduce((sum, l) => sum + Number(l.tax_amount ?? 0), 0)
        .toFixed(2)
    );
    const discountTotal = Number(
      itemLines
        .reduce((sum, l) => sum + Number(l.discounts ?? 0), 0)
        .toFixed(2)
    );
    const itemQty = Number(
      itemLines.reduce((sum, l) => sum + Number(l.qty ?? 0), 0).toFixed(2)
    );
    const roomRaw = String(first.room_no ?? "").trim();
    const guestRaw = String(first.guest_name ?? "").trim();
    const outletRaw = String(
      itemLines[0]?.pos_point_name ?? first.pos_point_name ?? "POS"
    ).trim();

    return {
      displayCheckNo: Number(first.check_no ?? 0),
      dailyCheckNo: Number(first.daily_check_no ?? 0),
      folioId: fid,
      checkDate: String(first.check_date ?? ""),
      checkTime: String(first.check_time ?? ""),
      employee: String(first.employee ?? "—"),
      guestCount: Number(first.guest_count ?? 0),
      roomNo: roomRaw && roomRaw !== "—" ? roomRaw : "",
      guestName: guestRaw && guestRaw !== "—" ? guestRaw : "",
      outletName: outletRaw || "POS",
      billType: String(first.bill_type ?? "POS Walk-In"),
      settlementMethod: String(first.settlement_method ?? ""),
      checkTotal,
      subtotalExclTax,
      taxTotal,
      discountTotal,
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
  const totalGuests = rawChecks.reduce(
    (s, c) => s + (c.guestCount > 0 ? c.guestCount : 0),
    0
  );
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

function buildBarcodeBars(seed: number): number[] {
  const s = String(seed || "00000");
  const bars: number[] = [];
  for (let i = 0; i < 36; i++) {
    const code = s.charCodeAt(i % s.length) + i * 17;
    bars.push((code % 3) + 1);
  }
  return bars;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function VirtualPosTicketModal({
  ticket,
  propertyName,
  propertyCode,
  currency,
  onClose,
}: {
  ticket: PosCheckGroup;
  propertyName: string;
  propertyCode: string;
  currency: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const itemLines = ticket.lines.filter((l) => l.line_type !== "Settlement");
  const settlementLines = ticket.lines.filter((l) => l.line_type === "Settlement");
  const bars = useMemo(() => buildBarcodeBars(ticket.folioId), [ticket.folioId]);
  const currencyLabel = currency || "USD";
  const isRoomBill = ticket.billType === "Bill to Room";
  const isPaid = settlementLines.length > 0;

  const handlePrintTicket = () => {
    const win = window.open("", "_blank", "width=420,height=720");
    if (!win) return;

    const itemsHtml = itemLines
      .map((l) => {
        const desc = escapeHtml(String(l.description ?? ""));
        const code = escapeHtml(String(l.item_code ?? ""));
        const qty = formatQtyPlain(Number(l.qty ?? 0));
        const unit = formatMoneyPlain(Number(l.unit_price ?? 0));
        const ext = formatMoneyPlain(Number(l.extended_amt ?? 0));
        const tax = Number(l.tax_amount ?? 0);
        const subMeta = `${code} · ${qty} × ${unit}${tax > 0 ? ` (incl. tax ${formatMoneyPlain(tax)})` : ""}`;
        return `
          <tr>
            <td style="padding:3px 0;vertical-align:top;width:28px;">${qty}</td>
            <td style="padding:3px 4px;vertical-align:top;">
              <div style="font-weight:600;">${desc}</div>
              <div style="font-size:10px;color:#555;">${subMeta}</div>
            </td>
            <td style="padding:3px 0;vertical-align:top;text-align:right;white-space:nowrap;">${ext}</td>
          </tr>`;
      })
      .join("");

    const settleHtml = settlementLines
      .map((s) => {
        const desc = escapeHtml(String(s.description ?? ""));
        const amt = formatMoneyPlain(Math.abs(Number(s.extended_amt ?? 0)));
        return `<div style="display:flex;justify-content:space-between;margin:2px 0;"><span>${desc}</span><span>${currencyLabel} ${amt}</span></div>`;
      })
      .join("");

    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>POS Ticket — Folio #${ticket.folioId}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body { font-family: "Courier New", Courier, "Kantumruy Pro", monospace; color: #111; margin: 0; padding: 12px; max-width: 320px; margin-inline: auto; font-size: 12px; }
    .center { text-align: center; }
    .divider { border-top: 1px dashed #333; margin: 8px 0; }
    .double { border-top: 2px solid #111; border-bottom: 2px solid #111; padding: 6px 0; margin: 8px 0; font-size: 14px; font-weight: 700; display: flex; justify-content: space-between; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:15px;font-weight:700;letter-spacing:0.5px;">${escapeHtml(propertyName.toUpperCase())}</div>
    <div style="font-size:11px;color:#444;">${escapeHtml(ticket.outletName)}${propertyCode ? ` · ${escapeHtml(propertyCode)}` : ""}</div>
    <div style="font-size:10px;margin-top:3px;letter-spacing:1px;">*** POS RECEIPT ***</div>
  </div>
  <div class="divider"></div>
  <div class="row"><span>FOLIO #:</span><strong>${ticket.folioId}</strong></div>
  <div class="row"><span>DATE / TIME:</span><span>${formatUsDate(ticket.checkDate)} ${ticket.checkTime}</span></div>
  <div class="row"><span>CASHIER:</span><span>${escapeHtml(ticket.employee)}</span></div>
  ${ticket.roomNo ? `<div class="row"><span>ROOM #:</span><strong>${escapeHtml(ticket.roomNo)}</strong></div>` : ""}
  ${ticket.guestName ? `<div class="row"><span>GUEST:</span><span>${escapeHtml(ticket.guestName)}</span></div>` : ""}
  ${ticket.guestCount > 0 ? `<div class="row"><span>GUESTS:</span><span>${ticket.guestCount}</span></div>` : ""}
  <div class="divider"></div>
  <table>
    <thead>
      <tr style="border-bottom:1px dashed #333;font-size:11px;">
        <th style="text-align:left;padding-bottom:4px;">QTY</th>
        <th style="text-align:left;padding-bottom:4px;">ITEM</th>
        <th style="text-align:right;padding-bottom:4px;">AMT</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>
  <div class="divider"></div>
  ${ticket.taxTotal > 0 ? `<div class="row"><span>SUBTOTAL (EXCL. TAX)</span><span>${formatMoneyPlain(ticket.subtotalExclTax)}</span></div><div class="row"><span>TAX / SERVICE</span><span>${formatMoneyPlain(ticket.taxTotal)}</span></div>` : ""}
  ${ticket.discountTotal > 0 ? `<div class="row"><span>DISCOUNTS</span><span>-${formatMoneyPlain(ticket.discountTotal)}</span></div>` : ""}
  <div class="double"><span>TOTAL (${currencyLabel})</span><span>${formatMoneyPlain(ticket.checkTotal)}</span></div>
  ${settleHtml || `<div class="row"><span>STATUS</span><span>OPEN / UNPAID</span></div>`}
  <div class="divider"></div>
  <div class="center" style="font-size:11px;margin-top:10px;">
    <div>* ${ticket.folioId} *</div>
    <div style="margin-top:4px;">Thank you for your visit!</div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="virtual-ticket-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[390px] max-h-[92dvh] flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Realistic Thermal Receipt Paper */}
        <div className="w-full overflow-y-auto rounded-lg shadow-2xl">
          {/* Top serrated receipt edge */}
          <div
            aria-hidden="true"
            className="h-2.5 w-full"
            style={{
              backgroundImage:
                "linear-gradient(135deg, transparent 33.33%, #fffdf9 33.33%, #fffdf9 66.66%, transparent 66.66%), linear-gradient(45deg, transparent 33.33%, #fffdf9 33.33%, #fffdf9 66.66%, transparent 66.66%)",
              backgroundSize: "12px 10px",
              backgroundPosition: "0 0, 6px 0",
            }}
          />

          <div className="bg-[#fffdf9] text-slate-900 px-5 py-4 font-mono text-[12px] leading-relaxed">
            {/* Close icon inside top right */}
            <div className="flex items-start justify-between gap-2 mb-1">
              <span className="text-[10px] uppercase tracking-widest text-slate-400">
                POS TICKET
              </span>
              <button
                type="button"
                aria-label="Close virtual ticket"
                onClick={onClose}
                className="p-1 -mr-1 -mt-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Hotel / Outlet Header */}
            <div className="text-center space-y-0.5 pb-3 border-b border-dashed border-slate-400">
              <h2
                id="virtual-ticket-title"
                className="text-base font-bold tracking-wider uppercase text-slate-950"
              >
                {propertyName || "HOTEL POS"}
              </h2>
              <div className="text-[11px] text-slate-600">
                {ticket.outletName}
                {propertyCode ? ` · ${propertyCode}` : ""}
              </div>
              <div className="inline-flex items-center gap-1.5 mt-1.5 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase text-slate-700">
                <span>OFFICIAL GUEST CHECK</span>
              </div>
            </div>

            {/* Folio Metadata */}
            <div className="py-3 border-b border-dashed border-slate-400 space-y-1 text-[11.5px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">FOLIO NO:</span>
                <span className="text-sm font-extrabold tracking-wide text-slate-950">
                  #{ticket.folioId}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">DATE / TIME:</span>
                <span className="tabular-nums font-medium">
                  {formatUsDate(ticket.checkDate)} · {ticket.checkTime}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">CASHIER:</span>
                <span className="font-medium">{ticket.employee}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">BILL TYPE:</span>
                <span className="font-medium">{ticket.billType}</span>
              </div>
              {ticket.roomNo && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">ROOM NO:</span>
                  <span className="font-bold text-slate-950">Room {ticket.roomNo}</span>
                </div>
              )}
              {ticket.guestName && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500 shrink-0">GUEST:</span>
                  <span className="font-medium text-right truncate">
                    {ticket.guestName}
                  </span>
                </div>
              )}
              {ticket.guestCount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">GUEST COUNT:</span>
                  <span className="font-medium">{ticket.guestCount}</span>
                </div>
              )}
            </div>

            {/* Itemized Receipt Lines */}
            <div className="py-3 border-b border-dashed border-slate-400">
              <div className="grid grid-cols-[32px_1fr_72px] gap-1 pb-1.5 mb-1.5 border-b border-slate-300 text-[10.5px] font-bold uppercase text-slate-600">
                <span>QTY</span>
                <span>ITEM</span>
                <span className="text-right">AMOUNT</span>
              </div>

              <div className="space-y-2">
                {itemLines.map((line, i) => {
                  const qty = Number(line.qty ?? 0);
                  const unit = Number(line.unit_price ?? 0);
                  const ext = Number(line.extended_amt ?? 0);
                  const tax = Number(line.tax_amount ?? 0);
                  const disc = Number(line.discounts ?? 0);
                  return (
                    <div key={i} className="grid grid-cols-[32px_1fr_72px] gap-1 items-start">
                      <span className="font-semibold tabular-nums text-slate-800">
                        {formatQtyPlain(qty)}
                      </span>
                      <div className="min-w-0">
                        <div className="font-sans font-semibold text-[12px] text-slate-900 leading-snug break-words">
                          {String(line.description ?? "")}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {String(line.item_code ?? "")} · {formatQtyPlain(qty)} ×{" "}
                          {formatMoneyPlain(unit)}
                          {tax > 0 ? ` · tax ${formatMoneyPlain(tax)}` : ""}
                          {disc > 0 ? ` · disc -${formatMoneyPlain(disc)}` : ""}
                        </div>
                      </div>
                      <span className="text-right font-semibold tabular-nums text-slate-900">
                        {formatMoneyPlain(ext)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="py-3 border-b border-dashed border-slate-400 space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>ITEMS SOLD</span>
                <span className="tabular-nums">{formatQtyPlain(ticket.itemQty)}</span>
              </div>
              {ticket.taxTotal > 0 && (
                <>
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>SUBTOTAL (EXCL. TAX)</span>
                    <span className="tabular-nums">
                      {formatMoneyPlain(ticket.subtotalExclTax)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span>TAX / SERVICE</span>
                    <span className="tabular-nums">
                      {formatMoneyPlain(ticket.taxTotal)}
                    </span>
                  </div>
                </>
              )}
              {ticket.discountTotal > 0 && (
                <div className="flex items-center justify-between text-[11px] text-rose-700">
                  <span>DISCOUNTS</span>
                  <span className="tabular-nums">
                    -{formatMoneyPlain(ticket.discountTotal)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 mt-1.5 border-t-2 border-slate-900 text-[15px] font-extrabold text-slate-950">
                <span>TOTAL ({currencyLabel})</span>
                <span className="tabular-nums">
                  {formatMoneyPlain(ticket.checkTotal)}
                </span>
              </div>
            </div>

            {/* Payment / Settlement Section */}
            <div className="py-3 border-b border-dashed border-slate-400 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase text-slate-500">
                  SETTLEMENT
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    isRoomBill
                      ? "bg-amber-100 text-amber-800 border border-amber-300"
                      : isPaid
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                        : "bg-slate-200 text-slate-700 border border-slate-300"
                  }`}
                >
                  {isRoomBill ? "CHARGED TO ROOM" : isPaid ? "PAID" : "OPEN"}
                </span>
              </div>

              {settlementLines.length > 0 ? (
                settlementLines.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-[11.5px] font-medium text-slate-800"
                  >
                    <span className="truncate pr-2">
                      {String(s.item_code ?? "")} · {String(s.description ?? "")}
                    </span>
                    <span className="tabular-nums shrink-0 font-bold">
                      {formatMoneyPlain(Math.abs(Number(s.extended_amt ?? 0)))}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-[11px] text-slate-500">
                  No direct payment recorded yet
                </div>
              )}
            </div>

            {/* Barcode & Thank You Footer */}
            <div className="pt-3.5 text-center space-y-1.5">
              <div
                aria-hidden="true"
                className="flex items-end justify-center gap-[2px] h-9 px-6"
              >
                {bars.map((w, idx) => (
                  <span
                    key={idx}
                    className="bg-slate-900 inline-block h-full"
                    style={{ width: `${w}px` }}
                  />
                ))}
              </div>
              <div className="text-[11px] tracking-[0.25em] font-bold text-slate-700">
                * {ticket.folioId} *
              </div>
              <div className="text-[11px] text-slate-500">
                Thank you for dining with us!
              </div>
            </div>
          </div>

          {/* Bottom serrated receipt edge */}
          <div
            aria-hidden="true"
            className="h-2.5 w-full"
            style={{
              backgroundImage:
                "linear-gradient(-45deg, transparent 33.33%, #fffdf9 33.33%, #fffdf9 66.66%, transparent 66.66%), linear-gradient(225deg, transparent 33.33%, #fffdf9 33.33%, #fffdf9 66.66%, transparent 66.66%)",
              backgroundSize: "12px 10px",
              backgroundPosition: "0 0, 6px 0",
            }}
          />
        </div>

        {/* Action Buttons under Ticket */}
        <div className="flex items-center justify-center gap-2.5 w-full">
          <button
            type="button"
            onClick={handlePrintTicket}
            className="flex-1 h-10 px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-lg hover:opacity-90 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Ticket</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl border border-white/20 bg-slate-900/90 text-white text-xs font-semibold hover:bg-slate-800 shadow-lg cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function PosCheckReportView({
  rows,
  currency,
  propertyName = "",
  propertyCode = "",
  truncated = false,
  pagesFetched,
  pagerProgress = null,
  onLoadAllPages,
  onStopLoadAll,
}: {
  rows: NormalizedRow[];
  currency: string;
  propertyName?: string;
  propertyCode?: string;
  truncated?: boolean;
  pagesFetched?: number;
  pagerProgress?: PmsPagerProgress | null;
  onLoadAllPages?: () => void;
  onStopLoadAll?: () => void;
}) {
  const [selectedDay, setSelectedDay] = useState<string>("");
  const [activeTicket, setActiveTicket] = useState<PosCheckGroup | null>(null);

  const allGrouped = useMemo(() => groupRowsIntoPosChecks(rows), [rows]);

  const activeData = useMemo(() => {
    if (!selectedDay) return allGrouped;
    const dayRows = rows.filter((r) => String(r.check_date ?? "") === selectedDay);
    return groupRowsIntoPosChecks(dayRows);
  }, [rows, selectedDay, allGrouped]);

  const currencyPrefix = currency && currency !== "USD" ? `${currency} ` : "";

  const progressBanner = pagerProgress ? (
    <div className="no-print rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex items-start gap-2.5">
        <Loader2 className="h-4 w-4 shrink-0 mt-0.5 animate-spin text-[var(--accent)]" />
        <div className="space-y-0.5">
          <div className="font-semibold text-[var(--text-primary)]">
            Deep Paging: {pagerProgress.stageLabel} — Page {pagerProgress.pagesFetched}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-secondary)]">
            {pagerProgress.rowsCollected.toLocaleString()} records loaded
            {pagerProgress.oldestDate ? ` · reached ${pagerProgress.oldestDate}` : ""}
          </div>
        </div>
      </div>
      {onStopLoadAll && (
        <button
          type="button"
          onClick={onStopLoadAll}
          className="h-7 px-2.5 rounded-lg border border-[var(--danger)]/40 bg-[var(--bg-surface)] text-[var(--danger)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Square className="h-3 w-3" />
          <span>Stop</span>
        </button>
      )}
    </div>
  ) : null;

  const truncatedBanner =
    !pagerProgress && truncated ? (
      <div className="no-print rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2.5 text-left">
        <div className="flex items-start gap-2.5 flex-1 min-w-[220px]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
          <div>
            <strong>Live scan limit reached</strong>
            {typeof pagesFetched === "number" ? ` (${pagesFetched} pages fetched)` : ""}. InnGenius returns newest transactions first — older POS folios on high-volume hotels may sit on deeper pages.
          </div>
        </div>
        {onLoadAllPages && (
          <button
            type="button"
            onClick={onLoadAllPages}
            className="h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Load All Pages to Date</span>
          </button>
        )}
      </div>
    ) : null;

  if (allGrouped.totalChecks === 0) {
    return (
      <div className="space-y-3">
        {progressBanner}
        {truncatedBanner}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-14 px-6 text-center space-y-2.5">
          <Receipt className="h-7 w-7 mx-auto text-[var(--text-muted)]" />
          <p className="text-sm font-semibold">No POS folios found for this date range</p>
          <p className="text-xs text-[var(--text-secondary)]">
            {truncated
              ? "Older transactions for this date fell beyond the fast server page cap. Click below to scan deeper pages progressively."
              : "No POS bills or folio charges were recorded in InnGenius for the selected dates."}
          </p>
          {truncated && !pagerProgress && onLoadAllPages && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onLoadAllPages}
                className="h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Load All Pages to Date</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {progressBanner}
      {truncatedBanner}
      {/* Daily Bills Count Summary Strip */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <CalendarDays className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>
              POS Bills per Day ({allGrouped.dailySummaries.length}{" "}
              {allGrouped.dailySummaries.length === 1 ? "day" : "days"} ·{" "}
              {allGrouped.totalChecks} total{" "}
              {allGrouped.totalChecks === 1 ? "folio" : "folios"})
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="no-print text-[11px] text-[var(--text-muted)] hidden sm:inline">
              Tip: Click any Folio # to open its POS ticket
            </span>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay("")}
                className="no-print text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                Show All Days ({allGrouped.totalChecks} folios)
              </button>
            )}
          </div>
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

      {/* Exact POS Folio Detail Sheet */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-xs sm:text-[13px] text-[var(--text-primary)]">
            <thead>
              <tr className="border-b-2 border-[var(--border-strong)] bg-[var(--bg-elevated)]/60">
                <th className="py-2.5 pl-4 pr-2 text-left font-bold underline underline-offset-4 w-[13%]">
                  Item
                </th>
                <th className="py-2.5 px-2 text-left font-bold underline underline-offset-4 w-[29%]">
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
                  {/* Folio Header Row */}
                  <tr className="bg-[var(--bg-canvas)]/70 font-semibold">
                    <td className="pt-3 pb-1.5 pl-4 pr-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setActiveTicket(chk)}
                        title="Click to open virtual POS receipt ticket"
                        className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 -ml-1.5 font-bold text-[var(--accent)] hover:bg-[var(--accent-soft)] hover:underline underline-offset-2 transition-colors cursor-pointer"
                      >
                        <Receipt className="h-3.5 w-3.5 shrink-0 no-print" aria-hidden="true" />
                        <span className="font-mono">Folio: {chk.folioId}</span>
                      </button>
                    </td>
                    <td className="pt-3 pb-1.5 px-2 whitespace-nowrap" colSpan={2}>
                      <span>Employee: {chk.employee}</span>
                    </td>
                    <td className="pt-3 pb-1.5 px-2 text-right whitespace-nowrap" colSpan={2}>
                      <span>Guest Count:</span>
                      <span className="ml-2 font-mono tabular-nums">
                        {chk.guestCount > 0 ? chk.guestCount : chk.roomNo ? `Rm ${chk.roomNo}` : ""}
                      </span>
                    </td>
                    <td className="pt-3 pb-1.5 px-2 text-right whitespace-nowrap" colSpan={2}>
                      <span>Folio Total:</span>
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

        {/* Boxed Grand Total Footer */}
        <div className="p-3 sm:p-4 bg-[var(--bg-surface)]">
          <div className="rounded-lg border-2 border-[var(--border-strong)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm font-bold">
            <div className="flex items-center gap-3">
              <span>Total Folios:</span>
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

      {/* Virtual POS Thermal Ticket Modal */}
      {activeTicket && (
        <VirtualPosTicketModal
          ticket={activeTicket}
          propertyName={propertyName}
          propertyCode={propertyCode}
          currency={currency}
          onClose={() => setActiveTicket(null)}
        />
      )}
    </div>
  );
}
