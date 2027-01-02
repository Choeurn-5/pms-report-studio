import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  formatMoneyPlain,
  formatQtyPlain,
  formatUsDate,
  groupRowsIntoPosChecks,
} from "@/components/PosCheckReportView";
import {
  formatNaDateShort,
  formatNaDateSlash,
  parseNightAuditRows,
} from "@/components/NightAuditReportView";
import {
  formatBfCheckout,
  formatBfTitleDate,
} from "@/components/BreakfastBreakdownView";
import {
  formatRevSlashDate,
  parseRevenueAnalysisRows,
} from "@/components/RevenueAnalysisView";
import {
  buildHistoryForecastPdfDoc,
  formatHfMmDdYy,
  parseHistoryForecastRows,
} from "@/lib/history-forecast";
import type { ColumnType, NormalizedRow } from "@/types/pms";

export interface ExportColumn {
  key: string;
  label: string;
  type: ColumnType;
}

export interface ExportPayload {
  title: string;
  propertyName: string;
  propertyCode: string;
  currency: string;
  dateRangeLabel: string;
  columns: ExportColumn[];
  rows: NormalizedRow[];
  summaryStats?: { label: string; value: string }[];
  totalsRow?: Record<string, string | number>;
}

function formatCellForExport(
  val: unknown,
  type: ColumnType,
  currency: string
): string | number {
  if (val === null || val === undefined || val === "") return "";
  if (type === "currency" && typeof val === "number") {
    return Number(val.toFixed(2));
  }
  if (type === "number" && typeof val === "number") {
    return val;
  }
  if (type === "boolean") {
    return val ? "Yes" : "No";
  }
  if (type === "currency" && !Number.isNaN(Number(val))) {
    return `${currency} ${Number(val).toFixed(2)}`;
  }
  return String(val);
}

function formatCellDisplay(
  val: unknown,
  type: ColumnType,
  currency: string
): string {
  if (val === null || val === undefined || val === "") return "—";
  if (type === "currency") {
    const n = Number(val);
    if (!Number.isNaN(n)) {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency || "USD",
        minimumFractionDigits: 2,
      }).format(n);
    }
  }
  if (type === "number") {
    const n = Number(val);
    if (!Number.isNaN(n)) return new Intl.NumberFormat("en-US").format(n);
  }
  if (type === "boolean") return val ? "Yes" : "No";
  return String(val);
}

function safeFileName(base: string, ext: string): string {
  const clean = base
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-")
    .replace(/^-|-$/g, "");
  const stamp = new Date().toISOString().slice(0, 10);
  return `${clean || "report"}-${stamp}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportReportXlsx(payload: ExportPayload) {
  const wb = XLSX.utils.book_new();

  const headers = payload.columns.map((c) => c.label);
  const bodyRows = payload.rows.map((row) =>
    payload.columns.map((col) =>
      formatCellForExport(row[col.key], col.type, payload.currency)
    )
  );

  const sheetData: (string | number)[][] = [headers, ...bodyRows];
  if (payload.totalsRow) {
    sheetData.push(
      payload.columns.map((col, idx) => {
        if (idx === 0) return "TOTAL";
        const val = payload.totalsRow?.[col.key];
        return val === undefined ? "" : val;
      })
    );
  }

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws["!cols"] = payload.columns.map((col, colIdx) => {
    const sampleMax = bodyRows
      .slice(0, 60)
      .reduce((max, r) => Math.max(max, String(r[colIdx] ?? "").length), 0);
    return {
      wch: Math.min(46, Math.max(col.label.length + 4, sampleMax + 3, 14)),
    };
  });
  XLSX.utils.book_append_sheet(wb, ws, "Report Data");

  const metaRows: (string | number)[][] = [
    ["Report Title", payload.title],
    ["Property", `${payload.propertyName} (${payload.propertyCode})`],
    ["Currency", payload.currency],
    ["Date Range", payload.dateRangeLabel],
    ["Total Rows", payload.rows.length],
    ["Exported At", new Date().toISOString()],
    [],
  ];
  if (payload.summaryStats && payload.summaryStats.length > 0) {
    metaRows.push(["KPI Metric", "Value"]);
    for (const s of payload.summaryStats) {
      metaRows.push([s.label, s.value]);
    }
  }
  const summaryWs = XLSX.utils.aoa_to_sheet(metaRows);
  summaryWs["!cols"] = [{ wch: 24 }, { wch: 36 }];
  XLSX.utils.book_append_sheet(wb, summaryWs, "Summary");

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-${payload.title}`, "xlsx")
  );
}

function escapeDelimited(val: string, sep: string): string {
  if (val.includes(sep) || val.includes('"') || val.includes("\n")) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function exportReportDelimited(
  payload: ExportPayload,
  format: "csv" | "tsv"
) {
  const sep = format === "tsv" ? "\t" : ",";
  const lines: string[] = [];
  lines.push(payload.columns.map((c) => escapeDelimited(c.label, sep)).join(sep));

  for (const row of payload.rows) {
    lines.push(
      payload.columns
        .map((c) =>
          escapeDelimited(
            String(formatCellForExport(row[c.key], c.type, payload.currency)),
            sep
          )
        )
        .join(sep)
    );
  }

  // UTF-8 BOM ensures Excel opens international guest names cleanly
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type:
      format === "tsv"
        ? "text/tab-separated-values;charset=utf-8;"
        : "text/csv;charset=utf-8;",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-${payload.title}`, format)
  );
}

export function exportReportJson(payload: ExportPayload) {
  const output = {
    report: payload.title,
    property: {
      name: payload.propertyName,
      code: payload.propertyCode,
      currency: payload.currency,
    },
    dateRange: payload.dateRangeLabel,
    exportedAt: new Date().toISOString(),
    rowCount: payload.rows.length,
    summaryStats: payload.summaryStats ?? [],
    data: payload.rows.map((row) => {
      const obj: Record<string, unknown> = {};
      for (const col of payload.columns) {
        obj[col.label] = row[col.key] ?? null;
      }
      return obj;
    }),
  };

  const blob = new Blob([JSON.stringify(output, null, 2)], {
    type: "application/json;charset=utf-8;",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-${payload.title}`, "json")
  );
}

const COMPLEX_UNICODE_RE = /[^\u0000-\u00FF\u2010-\u2027\u20AC]/;

function payloadNeedsUnicodeCanvasPdf(
  payload: ExportPayload,
  head: string[][],
  body: string[][]
): boolean {
  if (
    COMPLEX_UNICODE_RE.test(payload.title) ||
    COMPLEX_UNICODE_RE.test(payload.propertyName) ||
    COMPLEX_UNICODE_RE.test(payload.dateRangeLabel)
  ) {
    return true;
  }
  if (
    payload.summaryStats?.some(
      (s) => COMPLEX_UNICODE_RE.test(s.label) || COMPLEX_UNICODE_RE.test(s.value)
    )
  ) {
    return true;
  }
  if (head[0]?.some((h) => COMPLEX_UNICODE_RE.test(h))) return true;
  return body.some((row) => row.some((cell) => COMPLEX_UNICODE_RE.test(cell)));
}

function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (!text) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${chars.slice(0, mid).join("")}…`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? `${chars.slice(0, lo).join("")}…` : "…";
}

function exportUnicodeCanvasPdf(
  payload: ExportPayload,
  head: string[],
  body: string[][]
) {
  const landscape = payload.columns.length > 5;
  const pageW = landscape ? 841.89 : 595.28;
  const pageH = landscape ? 595.28 : 841.89;
  const dpr = 2;
  const marginX = 28;
  const marginTop = 28;
  const marginBottom = 28;
  const contentW = pageW - marginX * 2;

  const fontStack =
    typeof window !== "undefined"
      ? getComputedStyle(document.body).fontFamily ||
        '"Kantumruy Pro", "Noto Sans Khmer", system-ui, sans-serif'
      : '"Kantumruy Pro", "Noto Sans Khmer", system-ui, sans-serif';

  // Compute balanced column widths
  const weights = payload.columns.map((c) => {
    if (c.type === "currency" || c.type === "number") return 1.05;
    if (c.type === "date" || c.type === "boolean") return 1.0;
    if (c.key === "description" || c.key === "usernote" || c.key === "product_name")
      return 1.85;
    return 1.35;
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const colWidths = weights.map((w) => (w / totalWeight) * contentW);

  const hasTotals = Boolean(payload.totalsRow);
  const headerBlockH = payload.summaryStats?.length ? 68 : 48;
  const tableHeaderH = 24;
  const rowH = 22;
  const firstPageRowsCap = Math.max(
    1,
    Math.floor((pageH - marginTop - marginBottom - headerBlockH - tableHeaderH - 18) / rowH)
  );
  const nextPageRowsCap = Math.max(
    1,
    Math.floor((pageH - marginTop - marginBottom - tableHeaderH - 18) / rowH)
  );

  // Split body into pages
  const chunks: string[][][] = [];
  if (body.length === 0) {
    chunks.push([]);
  } else {
    chunks.push(body.slice(0, firstPageRowsCap));
    let cursor = firstPageRowsCap;
    while (cursor < body.length) {
      chunks.push(body.slice(cursor, cursor + nextPageRowsCap));
      cursor += nextPageRowsCap;
    }
  }

  const doc = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(pageW * dpr);
  canvas.height = Math.round(pageH * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    doc.save(safeFileName(`${payload.propertyCode}-${payload.title}`, "pdf"));
    return;
  }

  const totalPages = chunks.length;

  chunks.forEach((rowsSlice, pageIdx) => {
    if (pageIdx > 0) doc.addPage();

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pageW, pageH);

    let y = marginTop;
    if (pageIdx === 0) {
      ctx.fillStyle = "#0f172a";
      ctx.font = `600 14pt ${fontStack}`;
      ctx.textBaseline = "middle";
      ctx.fillText(fitCanvasText(ctx, payload.title, contentW), marginX, y + 10);

      ctx.fillStyle = "#475569";
      ctx.font = `400 8.5pt ${fontStack}`;
      const sub = `${payload.propertyName} (${payload.propertyCode})  ·  ${payload.dateRangeLabel}  ·  ${payload.rows.length} rows`;
      ctx.fillText(fitCanvasText(ctx, sub, contentW), marginX, y + 28);

      if (payload.summaryStats && payload.summaryStats.length > 0) {
        const kpiLine = payload.summaryStats
          .map((k) => `${k.label}: ${k.value}`)
          .join("   |   ");
        ctx.fillStyle = "#1e293b";
        ctx.font = `500 8.25pt ${fontStack}`;
        ctx.fillText(fitCanvasText(ctx, kpiLine, contentW), marginX, y + 46);
      }
      y += headerBlockH;
    }

    // Table Header
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(marginX, y, contentW, tableHeaderH);
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 7.75pt ${fontStack}`;
    ctx.textBaseline = "middle";

    let x = marginX;
    for (let cIdx = 0; cIdx < head.length; cIdx++) {
      const col = payload.columns[cIdx];
      const cw = colWidths[cIdx];
      const isNum = col.type === "currency" || col.type === "number";
      const label = fitCanvasText(ctx, head[cIdx], cw - 10);
      if (isNum) {
        ctx.textAlign = "right";
        ctx.fillText(label, x + cw - 5, y + tableHeaderH / 2);
      } else {
        ctx.textAlign = "left";
        ctx.fillText(label, x + 5, y + tableHeaderH / 2);
      }
      x += cw;
    }
    y += tableHeaderH;

    // Body rows
    const isLastPage = pageIdx === totalPages - 1;
    rowsSlice.forEach((rowCells, rIdx) => {
      const isTotalRow = isLastPage && hasTotals && rIdx === rowsSlice.length - 1;
      if (isTotalRow) {
        ctx.fillStyle = "#e2e8f0";
      } else {
        ctx.fillStyle = rIdx % 2 === 1 ? "#f8fafc" : "#ffffff";
      }
      ctx.fillRect(marginX, y, contentW, rowH);

      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(marginX, y + rowH);
      ctx.lineTo(marginX + contentW, y + rowH);
      ctx.stroke();

      ctx.fillStyle = "#0f172a";
      ctx.font = `${isTotalRow ? "600" : "400"} 7.5pt ${fontStack}`;
      ctx.textBaseline = "middle";

      let cx = marginX;
      for (let cIdx = 0; cIdx < rowCells.length; cIdx++) {
        const col = payload.columns[cIdx];
        const cw = colWidths[cIdx];
        const isNum = col.type === "currency" || col.type === "number";
        const cellText = fitCanvasText(ctx, rowCells[cIdx] ?? "", cw - 10);
        if (isNum) {
          ctx.textAlign = "right";
          ctx.fillText(cellText, cx + cw - 5, y + rowH / 2);
        } else {
          ctx.textAlign = "left";
          ctx.fillText(cellText, cx + 5, y + rowH / 2);
        }
        cx += cw;
      }
      y += rowH;
    });

    // Footer
    ctx.fillStyle = "#64748b";
    ctx.font = `400 7.5pt ${fontStack}`;
    ctx.textAlign = "right";
    ctx.fillText(
      `Page ${pageIdx + 1} of ${totalPages}`,
      pageW - marginX,
      pageH - marginBottom / 2
    );
    ctx.restore();

    const imgData = canvas.toDataURL("image/png");
    doc.addImage(imgData, "PNG", 0, 0, pageW, pageH);
  });

  doc.save(safeFileName(`${payload.propertyCode}-${payload.title}`, "pdf"));
}

export function exportReportPdf(payload: ExportPayload) {
  const head = [payload.columns.map((c) => c.label)];
  const body = payload.rows.map((row) =>
    payload.columns.map((col) =>
      formatCellDisplay(row[col.key], col.type, payload.currency)
    )
  );

  if (payload.totalsRow) {
    body.push(
      payload.columns.map((col, idx) => {
        if (idx === 0) return "TOTAL";
        const raw = payload.totalsRow?.[col.key];
        return raw === undefined
          ? ""
          : formatCellDisplay(raw, col.type, payload.currency);
      })
    );
  }

  if (
    typeof document !== "undefined" &&
    payloadNeedsUnicodeCanvasPdf(payload, head, body)
  ) {
    exportUnicodeCanvasPdf(payload, head[0], body);
    return;
  }

  const landscape = payload.columns.length > 6;
  const doc = new jsPDF({
    orientation: landscape ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });

  doc.setFontSize(15);
  doc.text(payload.title, 40, 42);
  doc.setFontSize(9.5);
  doc.setTextColor(100);
  doc.text(
    `${payload.propertyName} (${payload.propertyCode})  •  ${payload.dateRangeLabel}  •  ${payload.rows.length} rows`,
    40,
    60
  );

  let startY = 76;
  if (payload.summaryStats && payload.summaryStats.length > 0) {
    const kpiLine = payload.summaryStats
      .map((k) => `${k.label}: ${k.value}`)
      .join("   |   ");
    doc.setFontSize(9);
    doc.setTextColor(30);
    doc.text(kpiLine, 40, startY);
    startY += 16;
  }

  autoTable(doc, {
    head,
    body,
    startY,
    styles: { fontSize: 7.5, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [2, 132, 199], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 32, right: 32 },
  });

  doc.save(safeFileName(`${payload.propertyCode}-${payload.title}`, "pdf"));
}

export function exportPosChecksXlsx(payload: ExportPayload) {
  const wb = XLSX.utils.book_new();
  const grouped = groupRowsIntoPosChecks(payload.rows);

  const detailRows: (string | number)[][] = [
    [
      "Item",
      "Description",
      "Date",
      "Time",
      "Quantity",
      "Price",
      "Discounts",
      "Extended Amt",
    ],
  ];

  for (const chk of grouped.checks) {
    detailRows.push([
      `Folio: ${chk.folioId}`,
      `Employee: ${chk.employee}`,
      formatUsDate(chk.checkDate),
      chk.checkTime,
      chk.guestCount > 0 ? `Guests: ${chk.guestCount}` : "",
      "Folio Total:",
      "",
      chk.checkTotal,
    ]);
    for (const line of chk.lines) {
      detailRows.push([
        String(line.item_code ?? ""),
        String(line.description ?? ""),
        formatUsDate(String(line.check_date ?? "")),
        String(line.check_time ?? ""),
        Number(line.qty ?? 0),
        Number(line.unit_price ?? 0),
        Number(line.discounts ?? 0),
        Number(line.extended_amt ?? 0),
      ]);
    }
    detailRows.push([]);
  }

  detailRows.push([
    `Total Folios: ${grouped.totalChecks}`,
    "",
    "",
    "",
    `Total Guests: ${grouped.totalGuests}`,
    "",
    "Total Sales:",
    grouped.totalSales,
  ]);

  const wsDetail = XLSX.utils.aoa_to_sheet(detailRows);
  wsDetail["!cols"] = [
    { wch: 16 },
    { wch: 36 },
    { wch: 13 },
    { wch: 11 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDetail, "POS Check Detail");

  const dailyRows: (string | number)[][] = [
    [
      "Date",
      "Total Bills (Checks)",
      "Total Items Sold",
      "Direct POS Paid Bills",
      "Bill to Room Checks",
      `Total Sales (${payload.currency})`,
    ],
    ...grouped.dailySummaries.map((d) => [
      formatUsDate(d.date),
      d.checkCount,
      d.itemQty,
      d.directPaidCount,
      d.roomBilledCount,
      d.totalSales,
    ]),
    [],
    [
      "GRAND TOTAL",
      grouped.totalChecks,
      grouped.dailySummaries.reduce((s, d) => s + d.itemQty, 0),
      grouped.dailySummaries.reduce((s, d) => s + d.directPaidCount, 0),
      grouped.dailySummaries.reduce((s, d) => s + d.roomBilledCount, 0),
      grouped.totalSales,
    ],
  ];
  const wsDaily = XLSX.utils.aoa_to_sheet(dailyRows);
  wsDaily["!cols"] = [
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 20 },
    { wch: 20 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDaily, "Daily Bills Summary");

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-${payload.title}`, "xlsx")
  );
}

export function exportPosChecksPdf(payload: ExportPayload) {
  const grouped = groupRowsIntoPosChecks(payload.rows);

  // Use high-DPI Unicode canvas renderer so Khmer + exact receipt layout look crisp
  if (typeof document !== "undefined") {
    const pageW = 841.89; // A4 landscape matches the wide 8-column receipt sheet
    const pageH = 595.28;
    const dpr = 2;
    const marginX = 28;
    const marginTop = 26;
    const marginBottom = 26;
    const contentW = pageW - marginX * 2;
    const fontStack =
      typeof window !== "undefined"
        ? getComputedStyle(document.body).fontFamily ||
          '"Kantumruy Pro", "Noto Sans Khmer", system-ui, sans-serif'
        : '"Kantumruy Pro", "Noto Sans Khmer", system-ui, sans-serif';

    const colPcts = [0.11, 0.31, 0.11, 0.09, 0.08, 0.09, 0.1, 0.11];
    const colWidths = colPcts.map((p) => p * contentW);
    const colAlign: ("left" | "right")[] = [
      "left",
      "left",
      "left",
      "left",
      "right",
      "right",
      "right",
      "right",
    ];
    const headers = [
      "Item",
      "Description",
      "Date",
      "Time",
      "Quantity",
      "Price",
      "Discounts",
      "Extended Amt",
    ];

    type DrawRow =
      | { kind: "check-header"; check: (typeof grouped.checks)[number] }
      | { kind: "line"; cells: string[]; lastInCheck: boolean }
      | { kind: "footer" };

    const flat: DrawRow[] = [];
    for (const chk of grouped.checks) {
      flat.push({ kind: "check-header", check: chk });
      chk.lines.forEach((line, idx) => {
        flat.push({
          kind: "line",
          lastInCheck: idx === chk.lines.length - 1,
          cells: [
            String(line.item_code ?? ""),
            String(line.description ?? ""),
            formatUsDate(String(line.check_date ?? "")),
            String(line.check_time ?? ""),
            formatQtyPlain(Number(line.qty ?? 0)),
            formatMoneyPlain(Number(line.unit_price ?? 0)),
            formatMoneyPlain(Number(line.discounts ?? 0)),
            formatMoneyPlain(Number(line.extended_amt ?? 0)),
          ],
        });
      });
    }
    flat.push({ kind: "footer" });

    const rowHeight = (r: DrawRow) =>
      r.kind === "check-header" ? 22 : r.kind === "footer" ? 34 : 17;

    const pages: DrawRow[][] = [];
    let current: DrawRow[] = [];
    let avail = pageH - marginTop - marginBottom - 44 - 22;

    for (const item of flat) {
      const h = rowHeight(item);
      if (current.length > 0 && h > avail) {
        pages.push(current);
        current = [];
        avail = pageH - marginTop - marginBottom - 22;
      }
      current.push(item);
      avail -= h;
    }
    if (current.length > 0) pages.push(current);

    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(pageW * dpr);
    canvas.height = Math.round(pageH * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      doc.save(safeFileName(`${payload.propertyCode}-${payload.title}`, "pdf"));
      return;
    }

    pages.forEach((slice, pageIdx) => {
      if (pageIdx > 0) doc.addPage();
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, pageW, pageH);

      let y = marginTop;
      if (pageIdx === 0) {
        ctx.fillStyle = "#0f172a";
        ctx.font = `700 13pt ${fontStack}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(fitCanvasText(ctx, payload.title, contentW), marginX, y + 8);
        ctx.fillStyle = "#475569";
        ctx.font = `400 8.5pt ${fontStack}`;
        ctx.fillText(
          fitCanvasText(
            ctx,
            `${payload.propertyName} (${payload.propertyCode})  ·  ${payload.dateRangeLabel}  ·  ${grouped.totalChecks} POS Folios`,
            contentW
          ),
          marginX,
          y + 24
        );
        y += 38;
      }

      // Column headers (bold underlined)
      ctx.fillStyle = "#0f172a";
      ctx.font = `700 8.5pt ${fontStack}`;
      ctx.textBaseline = "middle";
      let hx = marginX;
      headers.forEach((hLabel, idx) => {
        const cw = colWidths[idx];
        ctx.textAlign = colAlign[idx];
        const tx = colAlign[idx] === "right" ? hx + cw - 4 : hx + 2;
        ctx.fillText(hLabel, tx, y + 10);
        const tw = ctx.measureText(hLabel).width;
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        const ux = colAlign[idx] === "right" ? tx - tw : tx;
        ctx.moveTo(ux, y + 16);
        ctx.lineTo(ux + tw, y + 16);
        ctx.stroke();
        hx += cw;
      });
      y += 22;

      for (const item of slice) {
        if (item.kind === "check-header") {
          const chk = item.check;
          ctx.fillStyle = "#0f172a";
          ctx.font = `700 8.5pt ${fontStack}`;
          ctx.textBaseline = "middle";
          ctx.textAlign = "left";
          ctx.fillText(`Folio:  ${chk.folioId}`, marginX + 2, y + 12);
          ctx.fillText(
            `Employee:  ${chk.employee}`,
            marginX + colWidths[0] + 2,
            y + 12
          );
          const guestStr =
            chk.guestCount > 0
              ? String(chk.guestCount)
              : chk.roomNo
                ? `Rm ${chk.roomNo}`
                : "";
          ctx.fillText(
            `Guest Count:   ${guestStr}`,
            marginX + colWidths[0] + colWidths[1] + colWidths[2] + 4,
            y + 12
          );
          ctx.textAlign = "right";
          ctx.fillText(
            "Folio Total:",
            marginX + contentW - colWidths[7] - 6,
            y + 12
          );
          ctx.fillText(
            formatMoneyPlain(chk.checkTotal),
            marginX + contentW - 4,
            y + 12
          );
          y += 22;
        } else if (item.kind === "line") {
          ctx.fillStyle = "#1e293b";
          ctx.font = `400 8.2pt ${fontStack}`;
          ctx.textBaseline = "middle";
          let cx = marginX;
          item.cells.forEach((cell, cIdx) => {
            const cw = colWidths[cIdx];
            ctx.textAlign = colAlign[cIdx];
            const text = fitCanvasText(ctx, cell, cw - 8);
            const tx = colAlign[cIdx] === "right" ? cx + cw - 4 : cx + 2;
            ctx.fillText(text, tx, y + 8);
            cx += cw;
          });
          y += 17;
          if (item.lastInCheck) {
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(marginX, y - 1);
            ctx.lineTo(marginX + contentW, y - 1);
            ctx.stroke();
          }
        } else if (item.kind === "footer") {
          y += 6;
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 1;
          ctx.strokeRect(marginX, y, contentW, 24);
          ctx.fillStyle = "#0f172a";
          ctx.font = `700 9pt ${fontStack}`;
          ctx.textBaseline = "middle";
          ctx.textAlign = "left";
          ctx.fillText(`Total Folios:     ${grouped.totalChecks}`, marginX + 10, y + 12);
          ctx.textAlign = "center";
          ctx.fillText(
            `Total Guests:     ${grouped.totalGuests > 0 ? grouped.totalGuests : "—"}`,
            marginX + contentW / 2,
            y + 12
          );
          ctx.textAlign = "right";
          ctx.fillText(
            `Total Sales:     ${formatMoneyPlain(grouped.totalSales)}`,
            marginX + contentW - 10,
            y + 12
          );
          y += 28;
        }
      }

      ctx.fillStyle = "#64748b";
      ctx.font = `400 7.5pt ${fontStack}`;
      ctx.textAlign = "right";
      ctx.fillText(`Page ${pageIdx + 1} of ${pages.length}`, pageW - marginX, pageH - 12);
      ctx.restore();

      doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, pageW, pageH);
    });

    doc.save(safeFileName(`${payload.propertyCode}-${payload.title}`, "pdf"));
    return;
  }

  exportReportPdf(payload);
}

export function exportNightAuditXlsx(payload: ExportPayload) {
  const wb = XLSX.utils.book_new();
  const data = parseNightAuditRows(payload.rows);
  const totalRooms = Math.max(
    data.detectedRooms,
    data.rentedRooms + data.blockedRooms
  );
  const roomXNights = totalRooms * data.periodNights;
  const revparBase = data.roomCharges > 0 ? data.roomCharges : data.revenue;
  const revpar = roomXNights > 0 ? Number((revparBase / roomXNights).toFixed(2)) : 0;

  const summarySheet = XLSX.utils.aoa_to_sheet([
    ["Night Audit Report", payload.propertyName],
    ["Starting Date", formatNaDateSlash(data.periodStart)],
    ["Ending Date", formatNaDateSlash(data.periodEnd)],
    ["Nights", data.periodNights],
    ["Currency", payload.currency],
    [],
    ["KPI Metric", "Value"],
    ["In House", data.inHouseCount],
    ["Arrivals", data.arrivalsCount],
    ["Departures", data.departuresCount],
    ["Revenue", data.revenue],
    ["ADR", data.adr],
    ["REVPAR", revpar],
    ["Room Charges", data.roomCharges],
    ["Total Rooms", totalRooms],
    ["Room X Nights", roomXNights],
    ["Cancel/NoShow Count", data.cancelNoShowCount],
    ["Cancel/NoShow Rev.", data.cancelNoShowRev],
    ["New Res. Count", data.newResCount],
    ["New Res. Revenue", data.newResRev],
    [],
    ["Daily Statistics", "Revenue", "Total"],
    ...data.dailyStats.map((d) => [d.label, d.amount, d.amount]),
    ["Total", data.dailyStatsTotal, data.dailyStatsTotal],
  ]);
  summarySheet["!cols"] = [{ wch: 24 }, { wch: 20 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, "Summary & KPIs");

  const cashierSheet = XLSX.utils.aoa_to_sheet([
    ["Cashier Report", "Amount", "", "Deposits Taken", "Amount"],
    ...Array.from(
      { length: Math.max(data.cashierRows.length, data.depositRows.length) },
      (_, i) => [
        data.cashierRows[i]?.type ?? "",
        data.cashierRows[i]?.amount ?? "",
        "",
        data.depositRows[i]?.type ?? "",
        data.depositRows[i]?.amount ?? "",
      ]
    ),
    ["Total", data.cashierTotal, "", "Total", data.depositTotal],
  ]);
  cashierSheet["!cols"] = [
    { wch: 22 },
    { wch: 14 },
    { wch: 4 },
    { wch: 22 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, cashierSheet, "Cashier & Deposits");

  const itemsSheet = XLSX.utils.aoa_to_sheet([
    ["Product / Item", "Category", "Qty", "Amount"],
    ...data.itemSales.map((it) => [it.product, it.category, it.qty, it.amount]),
    ["TOTAL", "", data.itemSalesTotalQty, data.itemSalesTotalAmt],
  ]);
  itemsSheet["!cols"] = [{ wch: 30 }, { wch: 20 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, itemsSheet, "Item Sales");

  const extraSheet = XLSX.utils.aoa_to_sheet([
    ["Charge / Description", "Category / Type", "Qty", "Amount"],
    ...data.extraCharges.map((ex) => [ex.product, ex.category, ex.qty, ex.amount]),
    ["TOTAL", "", data.extraChargesTotalQty, data.extraChargesTotalAmt],
  ]);
  extraSheet["!cols"] = [{ wch: 30 }, { wch: 20 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, extraSheet, "Extra Charge");

  const appendGuestSheet = (
    name: string,
    list: NormalizedRow[],
    includeRoomType = false
  ) => {
    const header = includeRoomType
      ? ["First Name", "Last Name", "Room Type", "Room", "Total", "Rate", "Occ.", "Arrival", "Departure", "Source"]
      : ["First Name", "Last Name", "ID Type", "ID No", "Room", "Total", "Rate", "Occ.", "Arrival", "Departure", "Source"];
    const body = list.map((r) =>
      includeRoomType
        ? [
            String(r.firstname ?? ""),
            String(r.lastname ?? ""),
            String(r.roomtype ?? ""),
            String(r.roomno ?? ""),
            Number(r.total_amount ?? 0),
            Number(r.rate ?? 0),
            Number(r.occupancy ?? 0),
            formatNaDateShort(String(r.cindate ?? "")),
            formatNaDateShort(String(r.coutdate ?? "")),
            String(r.source ?? ""),
          ]
        : [
            String(r.firstname ?? ""),
            String(r.lastname ?? ""),
            String(r.id_type ?? ""),
            String(r.id_no ?? ""),
            String(r.roomno ?? ""),
            Number(r.total_amount ?? 0),
            Number(r.rate ?? 0),
            Number(r.occupancy ?? 0),
            formatNaDateShort(String(r.cindate ?? "")),
            formatNaDateShort(String(r.coutdate ?? "")),
            String(r.source ?? ""),
          ]
    );
    const ws = XLSX.utils.aoa_to_sheet([header, ...body]);
    ws["!cols"] = header.map(() => ({ wch: 16 }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };

  appendGuestSheet("In-House Guests", data.inHouseGuests);
  appendGuestSheet("Next Arrivals", data.nextArrivals);
  appendGuestSheet("Next Departures", data.nextDepartures);
  appendGuestSheet("Cancel & NoShow", data.cancelNoShows);
  appendGuestSheet("New Reservations", data.newReservations, true);

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-Night-Audit-Report`, "xlsx")
  );
}

export function exportNightAuditPdf(payload: ExportPayload) {
  const data = parseNightAuditRows(payload.rows);
  const totalRooms = Math.max(
    data.detectedRooms,
    data.rentedRooms + data.blockedRooms
  );
  const roomXNights = totalRooms * data.periodNights;
  const revparBase = data.roomCharges > 0 ? data.roomCharges : data.revenue;
  const revpar = roomXNights > 0 ? Number((revparBase / roomXNights).toFixed(2)) : 0;

  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageW = 595.28;
  const margin = 32;

  // Blue header bar matching PDF template
  doc.setFillColor(14, 165, 233);
  doc.rect(pageW - margin - 240, 26, 240, 22, "F");
  doc.setTextColor(255);
  doc.setFontSize(12);
  doc.text("Night Audit Report", pageW - margin - 12, 41, { align: "right" });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text(`${payload.propertyName} (${payload.currency})`, margin, 42);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Starting Date: ${formatNaDateSlash(data.periodStart)}   Ending Date: ${formatNaDateSlash(data.periodEnd)}   Nights: ${data.periodNights}`,
    margin,
    60
  );

  // 12 KPI table (2 rows x 6)
  autoTable(doc, {
    startY: 74,
    margin: { left: margin, right: margin },
    head: [["In House", "Arrivals", "Departures", "Revenue", "ADR", "REVPAR"]],
    body: [
      [
        String(data.inHouseCount),
        String(data.arrivalsCount),
        String(data.departuresCount),
        data.revenue.toFixed(2),
        data.adr.toFixed(2),
        revpar.toFixed(2),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [255, 255, 255], textColor: [15, 23, 42], lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontSize: 8.5 },
    bodyStyles: { lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontStyle: "bold", fontSize: 10 },
  });

  const lastDoc = doc as unknown as { lastAutoTable?: { finalY?: number } };
  autoTable(doc, {
    startY: (lastDoc.lastAutoTable?.finalY ?? 120) + 6,
    margin: { left: margin, right: margin },
    head: [["Room Charges", "Room X Nights", "Cancel/NoShow", "Cancel Rev.", "New Res.", "New Res. Rev."]],
    body: [
      [
        data.roomCharges.toFixed(2),
        String(roomXNights),
        String(data.cancelNoShowCount),
        data.cancelNoShowRev.toFixed(2),
        String(data.newResCount),
        data.newResRev.toFixed(2),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [255, 255, 255], textColor: [15, 23, 42], lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontSize: 8 },
    bodyStyles: { lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontStyle: "bold", fontSize: 9.5 },
  });

  autoTable(doc, {
    startY: (lastDoc.lastAutoTable?.finalY ?? 180) + 14,
    margin: { left: margin, right: margin },
    head: [["Daily Statistics", "Revenue", "Total"]],
    body: [
      ...data.dailyStats.map((d) => [d.label, d.amount.toFixed(2), d.amount.toFixed(2)]),
      ["Total", data.dailyStatsTotal.toFixed(2), data.dailyStatsTotal.toFixed(2)],
    ],
    headStyles: { fillColor: [186, 230, 253], textColor: [15, 23, 42], fontSize: 8.5 },
    bodyStyles: { fontSize: 8 },
  });

  autoTable(doc, {
    startY: (lastDoc.lastAutoTable?.finalY ?? 260) + 14,
    margin: { left: margin, right: margin },
    head: [["Cashier Type", "Amount", "Deposits Type", "Amount"]],
    body: [
      ...Array.from(
        { length: Math.max(data.cashierRows.length, data.depositRows.length, 1) },
        (_, i) => [
          data.cashierRows[i]?.type ?? "",
          data.cashierRows[i] ? data.cashierRows[i].amount.toFixed(2) : "",
          data.depositRows[i]?.type ?? "",
          data.depositRows[i] ? data.depositRows[i].amount.toFixed(2) : "",
        ]
      ),
      ["Total", data.cashierTotal.toFixed(2), "Total", data.depositTotal.toFixed(2)],
    ],
    headStyles: { fillColor: [199, 210, 254], textColor: [15, 23, 42], fontSize: 8.5 },
    bodyStyles: { fontSize: 7.5 },
  });

  // Item Sales (POS / F&B)
  autoTable(doc, {
    startY: (lastDoc.lastAutoTable?.finalY ?? 360) + 14,
    margin: { left: margin, right: margin },
    head: [["Item Sales (POS)", "Category", "Qty", "Amount"]],
    body:
      data.itemSales.length === 0
        ? [
            [
              {
                content: "No POS item sales posted for this period",
                colSpan: 4,
                styles: { halign: "center" as const, textColor: [100, 116, 139] as [number, number, number] },
              },
            ],
          ]
        : [
            ...data.itemSales.map((it) => [
              it.product,
              it.category,
              { content: String(it.qty), styles: { halign: "right" as const } },
              { content: it.amount.toFixed(2), styles: { halign: "right" as const } },
            ]),
            [
              { content: "Total Item Sales", colSpan: 2, styles: { fontStyle: "bold" as const, fillColor: [241, 245, 249] as [number, number, number] } },
              { content: String(data.itemSalesTotalQty), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [241, 245, 249] as [number, number, number] } },
              { content: data.itemSalesTotalAmt.toFixed(2), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [241, 245, 249] as [number, number, number] } },
            ],
          ],
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "right" },
    },
    headStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
  });

  // Extra Charge (Add-ons & Other Non-POS Charges)
  autoTable(doc, {
    startY: (lastDoc.lastAutoTable?.finalY ?? 420) + 14,
    margin: { left: margin, right: margin },
    head: [["Extra Charge", "Category / Type", "Qty", "Amount"]],
    body:
      data.extraCharges.length === 0
        ? [
            [
              {
                content: "No extra charges or add-ons posted for this period",
                colSpan: 4,
                styles: { halign: "center" as const, textColor: [100, 116, 139] as [number, number, number] },
              },
            ],
          ]
        : [
            ...data.extraCharges.map((ex) => [
              ex.product,
              ex.category,
              { content: String(ex.qty), styles: { halign: "right" as const } },
              { content: ex.amount.toFixed(2), styles: { halign: "right" as const } },
            ]),
            [
              { content: "Total Extra Charges", colSpan: 2, styles: { fontStyle: "bold" as const, fillColor: [254, 243, 199] as [number, number, number] } },
              { content: String(data.extraChargesTotalQty), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [254, 243, 199] as [number, number, number] } },
              { content: data.extraChargesTotalAmt.toFixed(2), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [254, 243, 199] as [number, number, number] } },
            ],
          ],
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "right" },
    },
    headStyles: { fillColor: [254, 243, 199], textColor: [15, 23, 42], fontSize: 8 },
    bodyStyles: { fontSize: 7.5 },
  });

  const addGuestPdfTable = (
    title: string,
    list: NormalizedRow[],
    fillRgb: [number, number, number],
    includeRoomType = false
  ) => {
    doc.addPage();
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`${title} (${list.length})`, margin, 36);
    const head = includeRoomType
      ? [["First Name", "Last Name", "Room Type", "Room", "Total", "Rate", "Occ.", "Arrival", "Departure", "Source"]]
      : [["First Name", "Last Name", "Room", "Total", "Rate", "Occ.", "Arrival", "Departure", "Source"]];
    const body =
      list.length === 0
        ? [[{ content: "No records", colSpan: head[0].length, styles: { halign: "center" as const } }]]
        : list.map((r) =>
            includeRoomType
              ? [
                  String(r.firstname ?? ""),
                  String(r.lastname ?? ""),
                  String(r.roomtype ?? ""),
                  String(r.roomno ?? ""),
                  Number(r.total_amount ?? 0).toFixed(2),
                  Number(r.rate ?? 0).toFixed(2),
                  String(r.occupancy ?? 0),
                  formatNaDateShort(String(r.cindate ?? "")),
                  formatNaDateShort(String(r.coutdate ?? "")),
                  String(r.source ?? ""),
                ]
              : [
                  String(r.firstname ?? ""),
                  String(r.lastname ?? ""),
                  String(r.roomno ?? ""),
                  Number(r.total_amount ?? 0).toFixed(2),
                  Number(r.rate ?? 0).toFixed(2),
                  String(r.occupancy ?? 0),
                  formatNaDateShort(String(r.cindate ?? "")),
                  formatNaDateShort(String(r.coutdate ?? "")),
                  String(r.source ?? ""),
                ]
          );
    autoTable(doc, {
      startY: 46,
      margin: { left: margin, right: margin },
      head,
      body,
      headStyles: { fillColor: fillRgb, textColor: [15, 23, 42], fontSize: 7.5 },
      bodyStyles: { fontSize: 7 },
    });
  };

  addGuestPdfTable("In-House guest list", data.inHouseGuests, [199, 210, 254]);
  addGuestPdfTable("Next Days Arrivals", data.nextArrivals, [167, 243, 208]);
  addGuestPdfTable("Next Days Departures", data.nextDepartures, [254, 205, 211]);
  addGuestPdfTable("Cancellations & NoShows", data.cancelNoShows, [254, 240, 138]);
  addGuestPdfTable("New Reservations", data.newReservations, [254, 205, 211], true);

  doc.save(safeFileName(`${payload.propertyCode}-Night-Audit-Report`, "pdf"));
}

export function exportBreakfastXlsx(payload: ExportPayload) {
  const wb = XLSX.utils.book_new();
  const bfDate = String(payload.rows[0]?.breakfast_date ?? "");
  const title = `List Breakfast Breakdown ${formatBfTitleDate(bfDate)}`;

  const sheetData: (string | number)[][] = [
    [title],
    [],
    ["Name", "Room Nº", "Real of Pax", "", "Breakfast Include", "", "Nationality", "Company", "Checking Out"],
    ["", "", "Adult", "Kid", "Adult", "Kid", "", "", ""],
  ];

  let realA = 0, realK = 0, bfA = 0, bfK = 0;
  const occupiedRows = payload.rows.filter((r) => Boolean(r.is_occupied));
  for (const r of occupiedRows) {
    const occ = true;
    const ra = occ ? Number(r.real_adult ?? 0) : 0;
    const rk = occ ? Number(r.real_kid ?? 0) : 0;
    const ba = occ ? Number(r.bf_adult ?? 0) : 0;
    const bk = occ ? Number(r.bf_kid ?? 0) : 0;
    realA += ra; realK += rk; bfA += ba; bfK += bk;
    const promo = String(r.promo_note ?? "").trim();
    const company = occ
      ? `${String(r.company ?? "")}${promo ? ` (${promo})` : ""}`
      : "";
    sheetData.push([
      occ ? String(r.guest_name ?? "") : "",
      String(r.roomno ?? ""),
      ra || "",
      rk || "",
      occ ? (ba || (bk === 0 ? "RO" : "")) : "",
      bk || "",
      occ ? String(r.nationality ?? "") : "",
      company,
      occ ? formatBfCheckout(String(r.coutdate ?? "")) : "",
    ]);
  }
  sheetData.push(["", "TOTAL", realA, realK, bfA, bfK, "", "", ""]);

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 2, c: 0 }, e: { r: 3, c: 0 } },
    { s: { r: 2, c: 1 }, e: { r: 3, c: 1 } },
    { s: { r: 2, c: 2 }, e: { r: 2, c: 3 } },
    { s: { r: 2, c: 4 }, e: { r: 2, c: 5 } },
    { s: { r: 2, c: 6 }, e: { r: 3, c: 6 } },
    { s: { r: 2, c: 7 }, e: { r: 3, c: 7 } },
    { s: { r: 2, c: 8 }, e: { r: 3, c: 8 } },
  ];
  ws["!cols"] = [
    { wch: 24 }, { wch: 10 }, { wch: 8 }, { wch: 8 },
    { wch: 8 }, { wch: 8 }, { wch: 14 }, { wch: 22 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, "Breakfast Breakdown");

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-Breakfast-Breakdown-${bfDate}`, "xlsx")
  );
}

export function exportBreakfastPdf(payload: ExportPayload) {
  const bfDate = String(payload.rows[0]?.breakfast_date ?? "");
  const title = `List Breakfast Break down ${formatBfTitleDate(bfDate)}`;
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageW = 595.28;

  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.text(title, pageW / 2, 40, { align: "center" });

  let realA = 0, realK = 0, bfA = 0, bfK = 0;
  const occupiedRows = payload.rows.filter((r) => Boolean(r.is_occupied));
  const body: (
    | string
    | {
        content: string;
        colSpan?: number;
        styles?: {
          fontStyle?: "bold" | "normal";
          fillColor?: [number, number, number];
          lineWidth?: number;
        };
      }
  )[][] = occupiedRows.map((r) => {
    const occ = true;
    const ra = occ ? Number(r.real_adult ?? 0) : 0;
    const rk = occ ? Number(r.real_kid ?? 0) : 0;
    const ba = occ ? Number(r.bf_adult ?? 0) : 0;
    const bk = occ ? Number(r.bf_kid ?? 0) : 0;
    realA += ra; realK += rk; bfA += ba; bfK += bk;
    const promo = String(r.promo_note ?? "").trim();
    const companyText = occ
      ? `${String(r.company ?? "")}${promo ? `\n${promo}` : ""}`
      : "";
    const outBold = Boolean(r.is_checking_out);
    return [
      occ ? String(r.guest_name ?? "") : "",
      { content: String(r.roomno ?? ""), styles: { fontStyle: "bold" as const } },
      ra > 0 ? String(ra) : "",
      rk > 0 ? String(rk) : "",
      occ ? (ba > 0 ? String(ba) : bk === 0 ? "RO" : "") : "",
      bk > 0 ? String(bk) : "",
      occ ? String(r.nationality ?? "") : "",
      { content: companyText, styles: { fontStyle: promo ? ("bold" as const) : ("normal" as const) } },
      {
        content: occ ? formatBfCheckout(String(r.coutdate ?? "")) : "",
        styles: { fontStyle: outBold ? ("bold" as const) : ("normal" as const) },
      },
    ];
  });

  body.push([
    { content: "", colSpan: 2, styles: { fillColor: [255, 255, 255], lineWidth: 0 } } as never,
    { content: String(realA), styles: { fontStyle: "bold" as const, fillColor: [244, 176, 132] } },
    { content: String(realK), styles: { fontStyle: "bold" as const, fillColor: [244, 176, 132] } },
    { content: String(bfA), styles: { fontStyle: "bold" as const, fillColor: [244, 176, 132] } },
    { content: String(bfK), styles: { fontStyle: "bold" as const, fillColor: [244, 176, 132] } },
    { content: "", colSpan: 3, styles: { fillColor: [255, 255, 255], lineWidth: 0 } } as never,
  ]);

  autoTable(doc, {
    startY: 54,
    margin: { left: 24, right: 24 },
    head: [
      [
        { content: "Name", rowSpan: 2 },
        { content: "Room Nº", rowSpan: 2 },
        { content: "Real of Pax", colSpan: 2 },
        { content: "Breakfast Include", colSpan: 2 },
        { content: "Nationality", rowSpan: 2 },
        { content: "Company", rowSpan: 2 },
        { content: "Checking Out", rowSpan: 2 },
      ],
      ["Adult", "Kid", "Adult", "Kid"],
    ],
    body,
    theme: "grid",
    styles: {
      fontSize: 8.5,
      cellPadding: 3.5,
      halign: "center",
      valign: "middle",
      lineColor: [0, 0, 0],
      lineWidth: 0.7,
      textColor: [0, 0, 0],
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: "bold",
      lineColor: [0, 0, 0],
      lineWidth: 1,
    },
  });

  doc.save(
    safeFileName(`${payload.propertyCode}-Breakfast-Breakdown-${bfDate}`, "pdf")
  );
}

export function exportRevenueAnalysisXlsx(payload: ExportPayload) {
  const wb = XLSX.utils.book_new();
  const data = parseRevenueAnalysisRows(payload.rows);

  const summarySheet = XLSX.utils.aoa_to_sheet([
    [payload.propertyName, "", "Revenue Analysis"],
    ["Starting Date", formatRevSlashDate(data.periodStart)],
    ["Ending Date", formatRevSlashDate(data.periodEnd)],
    ["Nights", data.nights],
    ["Physical Rooms", data.physicalRooms],
    ["Total Revenue", data.roomTypeTotals.revenue],
    ["Rented Nights", data.roomTypeTotals.rented],
    ["Available Nights", data.roomTypeTotals.available],
    ["Occupancy %", `${data.roomTypeTotals.ocp}%`],
    ["ADR", data.roomTypeTotals.adr],
    ["RevPAR", data.roomTypeTotals.revpar],
  ]);
  summarySheet["!cols"] = [{ wch: 24 }, { wch: 20 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");

  const rtSheet = XLSX.utils.aoa_to_sheet([
    ["Room Type", "Total Room", "Rented", "Available", "Revenue", "ADR", "Ocp (%)", "RevPar"],
    ...data.roomTypes.map((r) => [
      r.roomType,
      r.totalRoom,
      r.rented,
      r.available,
      r.revenue,
      r.adr,
      `${r.ocp}%`,
      r.revpar,
    ]),
    [
      "Total",
      data.roomTypeTotals.totalRoom,
      data.roomTypeTotals.rented,
      data.roomTypeTotals.available,
      data.roomTypeTotals.revenue,
      data.roomTypeTotals.adr,
      `${data.roomTypeTotals.ocp}%`,
      data.roomTypeTotals.revpar,
    ],
  ]);
  rtSheet["!cols"] = [
    { wch: 30 }, { wch: 12 }, { wch: 10 }, { wch: 12 },
    { wch: 14 }, { wch: 12 }, { wch: 10 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, rtSheet, "Room Type Analysis");

  const dailySheet = XLSX.utils.aoa_to_sheet([
    ["Date", "Day", "Total Room", "Rented", "Available", "Revenue", "ADR", "Ocp (%)", "RevPAR"],
    ...data.daily.map((d) => [
      d.dateSlash,
      d.dayName,
      d.totalRoom,
      d.rented,
      d.available,
      d.revenue,
      d.adr,
      `${d.ocp}%`,
      d.revpar,
    ]),
    [
      "Total",
      `${data.nights} Nights`,
      data.dailyTotals.totalRoom,
      data.dailyTotals.rented,
      data.dailyTotals.available,
      data.dailyTotals.revenue,
      data.dailyTotals.adr,
      `${data.dailyTotals.ocp}%`,
      data.dailyTotals.revpar,
    ],
  ]);
  dailySheet["!cols"] = [
    { wch: 14 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 12 },
    { wch: 14 }, { wch: 12 }, { wch: 10 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, dailySheet, "Daily Analysis");

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-Revenue-Analysis-${data.periodStart}`, "xlsx")
  );
}

export function exportRevenueAnalysisPdf(payload: ExportPayload) {
  const data = parseRevenueAnalysisRows(payload.rows);
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 28;

  const drawPageHeader = () => {
    doc.setFillColor(14, 165, 233);
    doc.rect(pageW - margin - 240, 22, 240, 20, "F");
    doc.setTextColor(255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Revenue Analysis", pageW - margin - 10, 36, { align: "right" });

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text(`${payload.propertyName} (${payload.currency})`, margin, 52);
  };

  drawPageHeader();
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Starting Date:  ${formatRevSlashDate(data.periodStart)}`, margin, 74);
  doc.text(`Ending Date:    ${formatRevSlashDate(data.periodEnd)}`, margin, 89);
  doc.text(`Nights: ${data.nights}`, margin, 104);

  const fmtNum = (n: number) =>
    n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPct = (p: number) => (Number.isInteger(p) ? `${p}%` : `${p.toFixed(1)}%`);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Room Type Analysis", margin, 132);

  const lastDoc = doc as unknown as { lastAutoTable?: { finalY?: number } };
  autoTable(doc, {
    startY: 140,
    margin: { left: margin, right: margin, top: 64, bottom: 38 },
    head: [[
      "Room Type",
      { content: "Total Room", styles: { halign: "center" } },
      { content: "Rented", styles: { halign: "center" } },
      { content: "Available", styles: { halign: "center" } },
      { content: "Revenue", styles: { halign: "right" } },
      { content: "ADR", styles: { halign: "right" } },
      { content: "Ocp", styles: { halign: "right" } },
      { content: "RevPar", styles: { halign: "right" } },
    ]],
    body: [
      ...data.roomTypes.map((r) => [
        r.roomType,
        String(r.totalRoom),
        String(r.rented),
        String(r.available),
        fmtNum(r.revenue),
        fmtNum(r.adr),
        fmtPct(r.ocp),
        fmtNum(r.revpar),
      ]),
      [
        { content: "Total", styles: { fontStyle: "bold" as const } },
        { content: String(data.roomTypeTotals.totalRoom), styles: { fontStyle: "bold" as const } },
        { content: String(data.roomTypeTotals.rented), styles: { fontStyle: "bold" as const } },
        { content: String(data.roomTypeTotals.available), styles: { fontStyle: "bold" as const } },
        { content: fmtNum(data.roomTypeTotals.revenue), styles: { fontStyle: "bold" as const } },
        { content: fmtNum(data.roomTypeTotals.adr), styles: { fontStyle: "bold" as const } },
        { content: fmtPct(data.roomTypeTotals.ocp), styles: { fontStyle: "bold" as const } },
        { content: fmtNum(data.roomTypeTotals.revpar), styles: { fontStyle: "bold" as const } },
      ],
    ],
    theme: "plain",
    styles: { fontSize: 8.5, cellPadding: 3.5, textColor: [15, 23, 42] },
    headStyles: { fontStyle: "bold", textColor: [15, 23, 42], lineWidth: { bottom: 0.8 }, lineColor: [51, 65, 85] },
    columnStyles: {
      1: { halign: "center" },
      2: { halign: "center" },
      3: { halign: "center" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
    },
    didDrawPage: () => {
      if (doc.getNumberOfPages() > 1) drawPageHeader();
    },
  });

  const nextY = (lastDoc.lastAutoTable?.finalY ?? 360) + 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("Daily Analysis", margin, nextY);

  autoTable(doc, {
    startY: nextY + 8,
    margin: { left: margin, right: margin, top: 64, bottom: 38 },
    head: [[
      "Date",
      "Day",
      { content: "Total Room", styles: { halign: "center" } },
      { content: "Rented", styles: { halign: "center" } },
      { content: "Available", styles: { halign: "center" } },
      { content: "Revenue", styles: { halign: "right" } },
      { content: "ADR", styles: { halign: "right" } },
      { content: "Ocp", styles: { halign: "right" } },
      { content: "RevPAR", styles: { halign: "right" } },
    ]],
    body: [
      ...data.daily.map((d) => [
        d.dateSlash,
        d.dayName,
        String(d.totalRoom),
        String(d.rented),
        String(d.available),
        fmtNum(d.revenue),
        fmtNum(d.adr),
        fmtPct(d.ocp),
        fmtNum(d.revpar),
      ]),
      [
        { content: "Total", colSpan: 2, styles: { fontStyle: "bold" as const } },
        { content: String(data.dailyTotals.totalRoom), styles: { fontStyle: "bold" as const } },
        { content: String(data.dailyTotals.rented), styles: { fontStyle: "bold" as const } },
        { content: String(data.dailyTotals.available), styles: { fontStyle: "bold" as const } },
        { content: fmtNum(data.dailyTotals.revenue), styles: { fontStyle: "bold" as const } },
        { content: fmtNum(data.dailyTotals.adr), styles: { fontStyle: "bold" as const } },
        { content: fmtPct(data.dailyTotals.ocp), styles: { fontStyle: "bold" as const } },
        { content: fmtNum(data.dailyTotals.revpar), styles: { fontStyle: "bold" as const } },
      ],
    ],
    theme: "plain",
    styles: { fontSize: 8.5, cellPadding: 3.5, textColor: [15, 23, 42] },
    headStyles: { fontStyle: "bold", textColor: [15, 23, 42], lineWidth: { bottom: 0.8 }, lineColor: [51, 65, 85] },
    columnStyles: {
      2: { halign: "center" },
      3: { halign: "center" },
      4: { halign: "center" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { halign: "right" },
    },
    didDrawPage: () => {
      if (doc.getNumberOfPages() > 1) drawPageHeader();
    },
  });

  const pageCount = doc.getNumberOfPages();
  const stamp = new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Phnom_Penh",
  });
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(stamp.toUpperCase(), margin, pageH - 18);
    doc.text(`Page ${p} of ${pageCount}`, pageW - margin, pageH - 18, { align: "right" });
  }

  doc.save(
    safeFileName(`${payload.propertyCode}-Revenue-Analysis-${data.periodStart}`, "pdf")
  );
}

export function exportHistoryForecastXlsx(payload: ExportPayload) {
  const wb = XLSX.utils.book_new();
  const data = parseHistoryForecastRows(payload.rows);

  const summarySheet = XLSX.utils.aoa_to_sheet([
    [payload.propertyName, "", "History and Forecast"],
    ["From Date", formatHfMmDdYy(data.periodStart)],
    ["To Date", formatHfMmDdYy(data.periodEnd)],
    ["As of Date", formatHfMmDdYy(data.todayYmd)],
    ["Physical Rooms", data.physicalRooms],
    ["Nights", data.nights],
    ["Total Occupied Nights", data.grandTotals.totalOcc],
    ["History Occupied", data.historyTotals.totalOcc],
    ["Forecast Occupied", data.forecastTotals.totalOcc],
    ["Occupancy % (Excl. OOO)", `${data.grandTotals.occPct.toFixed(2)}%`],
    ["Net Room Revenue", data.grandTotals.roomRevenue],
    ["Average Rate (ADR)", data.grandTotals.adr],
  ]);
  summarySheet["!cols"] = [{ wch: 24 }, { wch: 18 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, "Summary");

  const header = [
    "Section",
    "Date",
    "Day",
    "Total Occ.",
    "Arr. Rooms",
    "Comp. Rooms",
    "House Use",
    "Deduct Indiv.",
    "Non-Ded. Indiv.",
    "Deduct Group",
    "Non-Ded. Group",
    "Occ.%",
    "Room Revenue",
    "Average Rate",
    "Dep. Rooms",
    "Day Use Rooms",
    "No Show Rooms",
    "OOO Rooms",
    "Adl. & Chl.",
  ];
  const toRow = (
    sec: string,
    d: string,
    day: string,
    t: {
      totalOcc: number;
      arrRooms: number;
      compRooms: number;
      houseUse: number;
      deductIndiv: number;
      nonDedIndiv: number;
      deductGroup: number;
      nonDedGroup: number;
      occPct: number;
      roomRevenue: number;
      adr: number;
      depRooms: number;
      dayUseRooms: number;
      noShowRooms: number;
      oooRooms: number;
      adlChl: number;
    }
  ) => [
    sec,
    d,
    day,
    t.totalOcc,
    t.arrRooms,
    t.compRooms,
    t.houseUse,
    t.deductIndiv,
    t.nonDedIndiv,
    t.deductGroup,
    t.nonDedGroup,
    `${t.occPct.toFixed(2)}%`,
    t.roomRevenue,
    t.adr,
    t.depRooms,
    t.dayUseRooms,
    t.noShowRooms,
    t.oooRooms,
    t.adlChl,
  ];

  const rowsAoa: (string | number)[][] = [header];
  if (data.historyRows.length > 0) {
    for (const r of data.historyRows) {
      rowsAoa.push(toRow("History", r.dateShort, r.dayName, r));
    }
    rowsAoa.push(toRow("Subtotal", "History Subtotal", `${data.historyTotals.nights}d`, data.historyTotals));
  }
  if (data.forecastRows.length > 0) {
    for (const r of data.forecastRows) {
      rowsAoa.push(toRow("Forecast", r.dateShort, r.dayName, r));
    }
    rowsAoa.push(toRow("Subtotal", "Forecast Subtotal", `${data.forecastTotals.nights}d`, data.forecastTotals));
  }
  rowsAoa.push(toRow("Total", "Grand Total", `${data.nights}d`, data.grandTotals));

  const mainSheet = XLSX.utils.aoa_to_sheet(rowsAoa);
  mainSheet["!cols"] = [
    { wch: 10 }, { wch: 14 }, { wch: 6 }, { wch: 10 }, { wch: 10 },
    { wch: 11 }, { wch: 10 }, { wch: 12 }, { wch: 13 }, { wch: 12 },
    { wch: 13 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 10 },
    { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 },
  ];
  XLSX.utils.book_append_sheet(wb, mainSheet, "History and Forecast");

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(
    blob,
    safeFileName(`${payload.propertyCode}-History-Forecast-${data.periodStart}`, "xlsx")
  );
}

export function exportHistoryForecastPdf(payload: ExportPayload) {
  const data = parseHistoryForecastRows(payload.rows);
  const doc = buildHistoryForecastPdfDoc({
    propertyName: payload.propertyName,
    rows: payload.rows,
  });
  doc.save(
    safeFileName(`${payload.propertyCode}-History-Forecast-${data.periodStart}`, "pdf")
  );
}
