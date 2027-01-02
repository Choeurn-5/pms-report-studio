"use client";

import * as XLSX from "xlsx";
import { buildPosCheckRows } from "@/lib/datasets";
import { addDaysYmd } from "@/lib/dates";
import type {
  NormalizedRow,
  PublicPropertyConfig,
  RawDatasetKey,
} from "@/types/pms";

export interface PmsPagerProgress {
  meta: RawDatasetKey;
  stageLabel: string;
  pagesFetched: number;
  rowsCollected: number;
  oldestDate: string;
  newestDate: string;
  reachedEnd: boolean;
  stoppedEarly: boolean;
}

interface PmsPageApiResponse {
  ok: boolean;
  error?: string;
  meta: RawDatasetKey;
  startPage: number;
  pagesFetched: number;
  reachedEnd: boolean;
  rows: NormalizedRow[];
  oldestDate: string;
  newestDate: string;
  rawRowCount: number;
  fetchedAt: string;
}

function dedupeKeyForMeta(meta: RawDatasetKey, r: NormalizedRow, idx: number): string {
  if (meta === "chargesdb") {
    return `${r.id}|${r.typeofcharge}|${r.tax_id ?? ""}|${r.folioitem_id}|${r.amount}|${r.tax}|${r.product}`;
  }
  if (meta === "FullProductList") {
    const pid = Number(r.product_id ?? 0);
    return pid > 0 ? `p:${pid}` : `idx:${idx}:${String(r.product_name ?? "")}`;
  }
  const id = Number(r.id ?? 0);
  return id > 0 ? `id:${id}` : `idx:${idx}`;
}

function buildAdminHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    const storedPass = sessionStorage.getItem("studio_admin_passcode");
    if (storedPass) headers["x-admin-password"] = storedPass;
  } catch {
    // ignore storage errors
  }
  return headers;
}

/**
 * Browser-side Next.js conversion of InnGenius's `download_all.py`:
 * loops page = 0, 3, 6, ... against `/api/reports/pms-page` until empty page (`reachedEnd`),
 * optional `stopBeforeDate` cutoff, `maxPages` safety cap, or user abort.
 */
export async function fetchAllPmsPages(options: {
  property: PublicPropertyConfig;
  meta: RawDatasetKey;
  mode?: "raw" | "normalized";
  clientToken?: string;
  stopBeforeDate?: string;
  maxPages?: number;
  chunkSize?: number;
  stageLabel?: string;
  signal?: AbortSignal;
  onProgress?: (progress: PmsPagerProgress) => void;
}): Promise<{
  rows: NormalizedRow[];
  pagesFetched: number;
  reachedEnd: boolean;
  stoppedEarly: boolean;
  oldestDate: string;
  newestDate: string;
  fetchedAt: string;
}> {
  const {
    property,
    meta,
    mode = "normalized",
    clientToken,
    stopBeforeDate,
    maxPages = 500,
    chunkSize = 3,
    stageLabel = meta,
    signal,
    onProgress,
  } = options;

  const collected: NormalizedRow[] = [];
  const seen = new Set<string>();
  let page = 0;
  let totalPagesFetched = 0;
  let reachedEnd = false;
  let stoppedEarly = false;
  let oldestDate = "";
  let newestDate = "";
  let fetchedAt = new Date().toISOString();

  while (page < maxPages) {
    if (signal?.aborted) {
      stoppedEarly = true;
      break;
    }

    const pageCount = Math.min(chunkSize, maxPages - page);
    let res: Response;
    try {
      res = await fetch("/api/reports/pms-page", {
        method: "POST",
        headers: buildAdminHeaders(),
        signal,
        body: JSON.stringify({
          propertyId: property.id,
          clientToken: clientToken || undefined,
          sealedProperty: property.sealedToken,
          meta,
          startPage: page,
          pageCount,
          mode,
          forceRefresh: false,
        }),
      });
    } catch (err) {
      if (signal?.aborted || (err instanceof Error && err.name === "AbortError")) {
        stoppedEarly = true;
        break;
      }
      throw err;
    }

    const data = (await res.json()) as PmsPageApiResponse;
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Failed fetching ${meta} page ${page}`);
    }

    totalPagesFetched += data.pagesFetched;
    fetchedAt = data.fetchedAt || fetchedAt;

    if (data.oldestDate && (!oldestDate || data.oldestDate < oldestDate)) {
      oldestDate = data.oldestDate;
    }
    if (data.newestDate && (!newestDate || data.newestDate > newestDate)) {
      newestDate = data.newestDate;
    }

    for (let i = 0; i < data.rows.length; i++) {
      const r = data.rows[i];
      const key = dedupeKeyForMeta(meta, r, collected.length + i);
      if (seen.has(key)) continue;
      seen.add(key);
      collected.push(r);
    }

    const hitDateCutoff = Boolean(
      stopBeforeDate &&
        meta !== "FullProductList" &&
        data.newestDate &&
        data.newestDate < stopBeforeDate
    );

    if (data.reachedEnd || hitDateCutoff) {
      reachedEnd = true;
    }

    onProgress?.({
      meta,
      stageLabel,
      pagesFetched: totalPagesFetched,
      rowsCollected: collected.length,
      oldestDate,
      newestDate,
      reachedEnd,
      stoppedEarly: false,
    });

    if (reachedEnd) break;
    page += data.pagesFetched;
  }

  return {
    rows: collected,
    pagesFetched: totalPagesFetched,
    reachedEnd,
    stoppedEarly,
    oldestDate,
    newestDate,
    fetchedAt,
  };
}

function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeDownloadName(base: string, ext: string): string {
  const clean = base
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
  return `${clean || "pms_export"}.${ext}`;
}

/** Direct Next.js browser equivalent of `download_all.py` (`all.json`). */
export function savePmsRowsAsJson(rows: NormalizedRow[], baseName: string) {
  const json = JSON.stringify(rows, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  triggerFileDownload(blob, safeDownloadName(baseName, "json"));
}

/** Direct Next.js browser equivalent of `download_all_as_xls.py` (`all_data.xlsx`). */
export function savePmsRowsAsXlsx(
  rows: NormalizedRow[],
  sheetName: string,
  baseName: string
) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  const cleanSheet = sheetName.replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Data";
  XLSX.utils.book_append_sheet(wb, ws, cleanSheet);
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerFileDownload(blob, safeDownloadName(baseName, "xlsx"));
}

/**
 * Unlimited-depth browser-driven loader for POS Check Detail when a date range
 * falls beyond the server's 48-page live scan cap (zero Vercel timeout).
 */
export async function fetchUnlimitedPosChecksInBrowser(options: {
  property: PublicPropertyConfig;
  clientToken?: string;
  startDate?: string;
  endDate?: string;
  signal?: AbortSignal;
  onProgress?: (progress: PmsPagerProgress) => void;
}): Promise<{
  rows: NormalizedRow[];
  pagesFetched: number;
  totalRawRows: number;
  truncated: boolean;
  fetchedAt: string;
}> {
  const { property, clientToken, startDate, endDate, signal, onProgress } = options;
  const safeStopDate = startDate ? addDaysYmd(startDate, -1) : undefined;
  const resStopDate = safeStopDate ? addDaysYmd(safeStopDate, -90) : undefined;

  const chargesRes = await fetchAllPmsPages({
    property,
    meta: "chargesdb",
    mode: "normalized",
    clientToken,
    stopBeforeDate: safeStopDate,
    maxPages: 300,
    chunkSize: 3,
    stageLabel: "POS Charges (chargesdb)",
    signal,
    onProgress,
  });

  const paymentsRes = await fetchAllPmsPages({
    property,
    meta: "paymentsdb",
    mode: "normalized",
    clientToken,
    stopBeforeDate: safeStopDate,
    maxPages: 200,
    chunkSize: 3,
    stageLabel: "Payments (paymentsdb)",
    signal,
    onProgress,
  });

  const prodRes = await fetchAllPmsPages({
    property,
    meta: "FullProductList",
    mode: "normalized",
    clientToken,
    maxPages: 30,
    chunkSize: 3,
    stageLabel: "Products (FullProductList)",
    signal,
    onProgress,
  });

  const resRes = await fetchAllPmsPages({
    property,
    meta: "reservationdetaileddb",
    mode: "normalized",
    clientToken,
    stopBeforeDate: resStopDate,
    maxPages: 60,
    chunkSize: 3,
    stageLabel: "Reservations (room/guest lookup)",
    signal,
    onProgress,
  });

  const shiftsRes = await fetchAllPmsPages({
    property,
    meta: "shift_activations",
    mode: "normalized",
    clientToken,
    maxPages: 12,
    chunkSize: 3,
    stageLabel: "Shifts (shift_activations)",
    signal,
    onProgress,
  });

  const rows = buildPosCheckRows({
    charges: chargesRes.rows,
    payments: paymentsRes.rows,
    products: prodRes.rows,
    reservations: resRes.rows,
    shifts: shiftsRes.rows,
    startDate,
    endDate,
    timeZone: property.timezone || "Asia/Phnom_Penh",
  });

  return {
    rows,
    pagesFetched:
      chargesRes.pagesFetched +
      paymentsRes.pagesFetched +
      prodRes.pagesFetched +
      resRes.pagesFetched +
      shiftsRes.pagesFetched,
    totalRawRows:
      chargesRes.rows.length +
      paymentsRes.rows.length +
      prodRes.rows.length +
      resRes.rows.length +
      shiftsRes.rows.length,
    truncated: !chargesRes.reachedEnd || !paymentsRes.reachedEnd,
    fetchedAt: chargesRes.fetchedAt,
  };
}
