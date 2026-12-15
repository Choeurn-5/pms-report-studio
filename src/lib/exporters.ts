import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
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
