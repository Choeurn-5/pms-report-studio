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
    .replace(/[^a-z0-9]+/g, "-")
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
  ws["!cols"] = payload.columns.map((col) => ({
    wch: Math.max(col.label.length + 4, 14),
  }));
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

export function exportReportPdf(payload: ExportPayload) {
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
