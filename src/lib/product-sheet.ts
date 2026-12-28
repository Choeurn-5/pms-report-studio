import crypto from "crypto";
import { getServiceAccountCredentials } from "@/lib/firebase-admin";
import { classifyPosProduct } from "@/lib/product-classifier";
import type { NormalizedRow } from "@/types/pms";

const SHEET_CACHE_TTL_MS = 60 * 1000;
const AUTO_SYNC_COOLDOWN_MS = 5 * 60 * 1000;
const DEFAULT_SHEET_TAB = "Products";

const STANDARD_SHEET_COLUMNS = new Set([
  "product_id",
  "product_code",
  "pos_point_name",
  "category_name",
  "product_name",
  "pms_account_code",
  "price_ex_tax",
  "price_inc_tax",
  "account_group_1",
  "account_group_2",
  "account_group_3",
  "tags",
]);

export interface ParsedSheetUrl {
  rawUrl: string;
  spreadsheetId: string | null;
  gid: string | null;
  tabName: string;
  csvCandidates: string[];
}

export interface ProductSheetRow {
  product_id: string;
  product_code: string;
  product_name: string;
  account_group_1: string;
  account_group_2: string;
  account_group_3: string;
  tags: string;
  extra: Record<string, string>;
}

export interface ProductSheetMapping {
  url: string;
  spreadsheetId: string | null;
  tabName: string;
  rows: ProductSheetRow[];
  byId: Map<string, ProductSheetRow>;
  byCode: Map<string, ProductSheetRow>;
  byName: Map<string, ProductSheetRow>;
  extraHeaders: string[];
  fetchedAt: string;
  error?: string;
}

export interface SheetSyncResult {
  ok: boolean;
  totalCatalog: number;
  existingInSheet: number;
  missingCount: number;
  syncedCount: number;
  method: "sheets_api" | "none_needed" | "unavailable";
  message: string;
  serviceAccountEmail?: string;
  activationUrl?: string;
  csvFallback?: string;
}

const sheetCache = new Map<
  string,
  { expiresAt: number; mapping: ProductSheetMapping }
>();
const autoSyncAttempted = new Map<string, number>();
const syncedIdsThisRun = new Set<string>();

export function parseGoogleSheetUrl(
  rawUrl: string | undefined,
  tabName = DEFAULT_SHEET_TAB
): ParsedSheetUrl | null {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return null;

  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  const spreadsheetId = idMatch ? idMatch[1] : null;
  const gidMatch = trimmed.match(/[?&#]gid=(\d+)/);
  const gid = gidMatch ? gidMatch[1] : null;

  const candidates: string[] = [];
  if (trimmed.includes("output=csv") || /\.csv(\?|$)/i.test(trimmed)) {
    candidates.push(trimmed);
  }
  if (spreadsheetId) {
    candidates.push(
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`
    );
    if (gid) {
      candidates.push(
        `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`
      );
    }
    candidates.push(
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv`
    );
  } else if (!candidates.includes(trimmed)) {
    candidates.push(trimmed);
  }

  return {
    rawUrl: trimmed,
    spreadsheetId,
    gid,
    tabName,
    csvCandidates: Array.from(new Set(candidates)),
  };
}

function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQ = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQ) {
      if (ch === '"' && clean[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ",") {
      row.push(cur);
      cur = "";
    } else if (ch === "\r") {
      // ignore
    } else if (ch === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

async function getGoogleSheetsAccessToken(): Promise<{
  token: string | null;
  serviceAccountEmail?: string;
}> {
  const sa = getServiceAccountCredentials();
  if (!sa) return { token: null };

  const now = Math.floor(Date.now() / 1000);
  const b64u = (v: unknown) =>
    Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString(
      "base64url"
    );
  const hdr = b64u({ alg: "RS256", typ: "JWT" });
  const claim = b64u({
    iss: sa.clientEmail,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  });
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${hdr}.${claim}`);
  const jwt = `${hdr}.${claim}.${signer.sign(sa.privateKey, "base64url")}`;

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: jwt,
      }),
    });
    if (!res.ok) return { token: null, serviceAccountEmail: sa.clientEmail };
    const data = (await res.json()) as { access_token?: string };
    return {
      token: data.access_token || null,
      serviceAccountEmail: sa.clientEmail,
    };
  } catch {
    return { token: null, serviceAccountEmail: sa.clientEmail };
  }
}

export function getGoogleSheetsSetupInfo(): {
  serviceAccountEmail: string | null;
  activationUrl: string | null;
} {
  const sa = getServiceAccountCredentials();
  if (!sa) return { serviceAccountEmail: null, activationUrl: null };
  return {
    serviceAccountEmail: sa.clientEmail,
    activationUrl: `https://console.developers.google.com/apis/api/sheets.googleapis.com/overview?project=${sa.projectId}`,
  };
}

function buildMappingFromMatrix(
  rawUrl: string,
  spreadsheetId: string | null,
  tabName: string,
  matrix: string[][]
): ProductSheetMapping {
  const empty: ProductSheetMapping = {
    url: rawUrl,
    spreadsheetId,
    tabName,
    rows: [],
    byId: new Map(),
    byCode: new Map(),
    byName: new Map(),
    extraHeaders: [],
    fetchedAt: new Date().toISOString(),
  };
  if (matrix.length === 0) return empty;

  const headers = matrix[0].map((h) => h.trim());
  const normHeaders = headers.map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")
  );

  const findCol = (...aliases: string[]) =>
    normHeaders.findIndex((h) => aliases.includes(h));

  const idIdx = findCol("product_id", "id");
  const codeIdx = findCol("product_code", "code", "sku");
  const nameIdx = findCol("product_name", "name", "product");
  const g1Idx = findCol("account_group_1", "account_1", "department", "group_1");
  const g2Idx = findCol("account_group_2", "account_2", "product_type", "type", "group_2");
  const g3Idx = findCol("account_group_3", "account_3", "cost_center", "bucket", "group_3");
  const tagsIdx = findCol("tags", "account_tags", "multi_type", "types");

  const extraIndices: { idx: number; key: string }[] = [];
  normHeaders.forEach((nh, idx) => {
    if (!nh || STANDARD_SHEET_COLUMNS.has(nh)) return;
    if ([idIdx, codeIdx, nameIdx, g1Idx, g2Idx, g3Idx, tagsIdx].includes(idx)) return;
    extraIndices.push({ idx, key: `sheet_${nh}` });
  });

  const rows: ProductSheetRow[] = [];
  const byId = new Map<string, ProductSheetRow>();
  const byCode = new Map<string, ProductSheetRow>();
  const byName = new Map<string, ProductSheetRow>();

  for (const r of matrix.slice(1)) {
    const get = (idx: number) => (idx >= 0 ? String(r[idx] ?? "").trim() : "");
    const product_id = get(idIdx);
    const product_code = get(codeIdx);
    const product_name = get(nameIdx);
    if (!product_id && !product_code && !product_name) continue;

    const extra: Record<string, string> = {};
    for (const ex of extraIndices) {
      extra[ex.key] = get(ex.idx);
    }

    const rowObj: ProductSheetRow = {
      product_id,
      product_code,
      product_name,
      account_group_1: get(g1Idx),
      account_group_2: get(g2Idx),
      account_group_3: get(g3Idx),
      tags: get(tagsIdx),
      extra,
    };
    rows.push(rowObj);
    if (product_id) byId.set(product_id, rowObj);
    if (product_code) byCode.set(product_code.toLowerCase(), rowObj);
    if (product_name) byName.set(product_name.toLowerCase(), rowObj);
  }

  return {
    url: rawUrl,
    spreadsheetId,
    tabName,
    rows,
    byId,
    byCode,
    byName,
    extraHeaders: extraIndices.map((e) => e.key),
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchProductSheetMapping(
  sheetUrl: string | undefined,
  forceRefresh = false
): Promise<ProductSheetMapping | null> {
  const parsed = parseGoogleSheetUrl(sheetUrl);
  if (!parsed) return null;

  const cached = sheetCache.get(parsed.rawUrl);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.mapping;
  }

  let lastErr = "Unable to read Google Sheet";
  for (const csvUrl of parsed.csvCandidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(csvUrl, {
        signal: controller.signal,
        cache: "no-store",
      }).finally(() => clearTimeout(timer));

      if (!res.ok) {
        lastErr = `HTTP ${res.status} from Google Sheet`;
        continue;
      }
      const text = await res.text();
      if (/<!doctype html|<html/i.test(text.slice(0, 300))) {
        lastErr =
          "Google Sheet returned a login page — share it as 'Anyone with the link' (Viewer) or publish CSV.";
        continue;
      }
      const matrix = parseCsvMatrix(text);
      const mapping = buildMappingFromMatrix(
        parsed.rawUrl,
        parsed.spreadsheetId,
        parsed.tabName,
        matrix
      );
      sheetCache.set(parsed.rawUrl, {
        expiresAt: Date.now() + SHEET_CACHE_TTL_MS,
        mapping,
      });
      return mapping;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : "Sheet fetch failed";
    }
  }

  // Fallback: read via Google Sheets API v4 (works on private sheets shared with service account)
  if (parsed.spreadsheetId) {
    const { token } = await getGoogleSheetsAccessToken();
    if (token) {
      try {
        const apiUrl = `https://sheets.googleapis.com/v4/spreadsheets/${parsed.spreadsheetId}/values/${encodeURIComponent(
          `${parsed.tabName}!A:Z`
        )}`;
        const res = await fetch(apiUrl, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (res.ok) {
          const json = (await res.json()) as { values?: string[][] };
          const mapping = buildMappingFromMatrix(
            parsed.rawUrl,
            parsed.spreadsheetId,
            parsed.tabName,
            json.values ?? []
          );
          sheetCache.set(parsed.rawUrl, {
            expiresAt: Date.now() + SHEET_CACHE_TTL_MS,
            mapping,
          });
          return mapping;
        }
      } catch {
        // keep lastErr
      }
    }
  }

  return {
    url: parsed.rawUrl,
    spreadsheetId: parsed.spreadsheetId,
    tabName: parsed.tabName,
    rows: [],
    byId: new Map(),
    byCode: new Map(),
    byName: new Map(),
    extraHeaders: [],
    fetchedAt: new Date().toISOString(),
    error: lastErr,
  };
}

export interface ProductMergeStats {
  mappedCount: number;
  newMissingRows: NormalizedRow[];
}

/**
 * Merges Google Sheet multi-type account columns onto FullProductList rows,
 * using classifyPosProduct() automatically when a sheet isn't linked or a product is new.
 */
export function mergeProductSheetOntoCatalogRows(
  rows: NormalizedRow[],
  mapping: ProductSheetMapping | null,
  autoSyncedIds?: Set<string>
): { rows: NormalizedRow[]; stats: ProductMergeStats } {
  let mappedCount = 0;
  const newMissingRows: NormalizedRow[] = [];

  const merged = rows.map((row) => {
    const pid = String(row.product_id ?? "").trim();
    const code = String(row.product_code ?? "").trim().toLowerCase();
    const name = String(row.product_name ?? "").trim().toLowerCase();
    const pmsAcc = String(row.account_code ?? "").trim();

    const sheetMatch =
      mapping && !mapping.error
        ? (pid ? mapping.byId.get(pid) : undefined) ||
          (code ? mapping.byCode.get(code) : undefined) ||
          (name ? mapping.byName.get(name) : undefined)
        : undefined;

    const auto = classifyPosProduct({
      product_name: row.product_name,
      category_name: row.category_name,
      product_code: row.product_code,
      pms_account_code: pmsAcc,
    });

    const g1 = sheetMatch?.account_group_1 || auto.account_group_1;
    const g2 = sheetMatch?.account_group_2 || auto.account_group_2;
    const g3 = sheetMatch?.account_group_3 || auto.account_group_3;
    const tagsStr = sheetMatch?.tags || auto.tags;

    const allSet = new Set<string>();
    const pushTokenList = (raw: string) => {
      for (const part of raw.split(",")) {
        const clean = part.trim();
        if (clean) allSet.add(clean);
      }
    };
    if (pmsAcc) allSet.add(pmsAcc);
    pushTokenList(g1);
    pushTokenList(g2);
    pushTokenList(g3);
    pushTokenList(tagsStr);

    let syncStatus = "Auto (No Sheet)";
    if (mapping && !mapping.error) {
      if (sheetMatch) {
        mappedCount += 1;
        syncStatus =
          sheetMatch.account_group_1 || sheetMatch.tags
            ? "Mapped (Sheet)"
            : "In Sheet (Blank)";
      } else {
        newMissingRows.push(row);
        syncStatus =
          pid && autoSyncedIds?.has(pid)
            ? "New (Auto-Synced)"
            : "New (Not in Sheet)";
      }
    }

    return {
      ...row,
      ...(sheetMatch?.extra ?? {}),
      account_group_1: g1,
      account_group_2: g2,
      account_group_3: g3,
      product_tags: tagsStr,
      product_all_types: Array.from(allSet).join(", "),
      sheet_sync_status: syncStatus,
    };
  });

  return {
    rows: merged,
    stats: {
      mappedCount,
      newMissingRows,
    },
  };
}

function csvCell(val: unknown): string {
  const s = String(val ?? "").replace(/\r?\n/g, " ");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCatalogSheetRowValues(row: NormalizedRow): string[] {
  const pmsAcc = String(row.account_code ?? "").trim();
  const auto = classifyPosProduct({
    product_name: row.product_name,
    category_name: row.category_name,
    product_code: row.product_code,
    pms_account_code: pmsAcc,
  });
  return [
    String(row.product_id ?? ""),
    String(row.product_code ?? "").trim(),
    String(row.pos_point_name ?? "").trim(),
    String(row.category_name ?? "").trim(),
    String(row.product_name ?? "").trim(),
    pmsAcc,
    Number(row.price_excluding_tax ?? 0).toFixed(2),
    Number(row.price_including_percentage_tax ?? 0).toFixed(2),
    String(row.account_group_1 || auto.account_group_1),
    String(row.account_group_2 || auto.account_group_2),
    String(row.account_group_3 || auto.account_group_3),
    String(row.product_tags || auto.tags),
  ];
}

export function buildCsvForProducts(rows: NormalizedRow[], includeHeader = true): string {
  const header = [
    "product_id",
    "product_code",
    "pos_point_name",
    "category_name",
    "product_name",
    "pms_account_code",
    "price_ex_tax",
    "price_inc_tax",
    "account_group_1",
    "account_group_2",
    "account_group_3",
    "tags",
  ];
  const lines = rows.map((r) => buildCatalogSheetRowValues(r).map(csvCell).join(","));
  return includeHeader ? [header.join(","), ...lines].join("\r\n") : lines.join("\r\n");
}

export async function syncMissingProductsToGoogleSheet(options: {
  propertyId: string;
  sheetUrl: string;
  catalogRows: NormalizedRow[];
}): Promise<SheetSyncResult> {
  const { propertyId, sheetUrl, catalogRows } = options;
  const parsed = parseGoogleSheetUrl(sheetUrl);
  const setup = getGoogleSheetsSetupInfo();

  if (!parsed || !parsed.spreadsheetId) {
    return {
      ok: false,
      totalCatalog: catalogRows.length,
      existingInSheet: 0,
      missingCount: catalogRows.length,
      syncedCount: 0,
      method: "unavailable",
      message: "Invalid or missing Google Sheet URL.",
      ...setup,
      serviceAccountEmail: setup.serviceAccountEmail ?? undefined,
      activationUrl: setup.activationUrl ?? undefined,
    };
  }

  const freshMapping = await fetchProductSheetMapping(sheetUrl, true);
  const { stats } = mergeProductSheetOntoCatalogRows(catalogRows, freshMapping);
  const missing = stats.newMissingRows;

  if (missing.length === 0) {
    return {
      ok: true,
      totalCatalog: catalogRows.length,
      existingInSheet: stats.mappedCount,
      missingCount: 0,
      syncedCount: 0,
      method: "none_needed",
      message: `All ${catalogRows.length} POS products are already up to date in Google Sheets.`,
      serviceAccountEmail: setup.serviceAccountEmail ?? undefined,
      activationUrl: setup.activationUrl ?? undefined,
    };
  }

  const sortedMissing = [...missing].sort((a, b) =>
    String(a.pos_point_name ?? "").localeCompare(String(b.pos_point_name ?? "")) ||
    String(a.category_name ?? "").localeCompare(String(b.category_name ?? "")) ||
    String(a.product_code ?? "").localeCompare(String(b.product_code ?? "")) ||
    String(a.product_name ?? "").localeCompare(String(b.product_name ?? ""))
  );
  const rowValues = sortedMissing.map(buildCatalogSheetRowValues);
  const csvFallback = buildCsvForProducts(sortedMissing, stats.mappedCount === 0);

  const { token, serviceAccountEmail } = await getGoogleSheetsAccessToken();
  if (!token) {
    return {
      ok: false,
      totalCatalog: catalogRows.length,
      existingInSheet: stats.mappedCount,
      missingCount: sortedMissing.length,
      syncedCount: 0,
      method: "unavailable",
      message: `Found ${sortedMissing.length} new POS product(s) not yet in Google Sheet. Enable Google Sheets API & share the sheet as Editor, or copy the CSV below.`,
      serviceAccountEmail: serviceAccountEmail ?? undefined,
      activationUrl: setup.activationUrl ?? undefined,
      csvFallback,
    };
  }

  // Resolve exact sheet tab name dynamically (supports "Products", "Sheet1", or any custom first tab)
  let targetTab = parsed.tabName;
  try {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${parsed.spreadsheetId}?fields=sheets.properties.title`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
    );
    if (metaRes.ok) {
      const metaJson = (await metaRes.json()) as {
        sheets?: { properties?: { title?: string } }[];
      };
      const titles = (metaJson.sheets ?? [])
        .map((s) => s.properties?.title)
        .filter((t): t is string => Boolean(t));
      if (titles.length > 0 && !titles.includes(targetTab)) {
        targetTab = titles[0];
      }
    }
  } catch {
    // keep default tab name
  }

  // Ensure header exists if sheet is empty
  const rowsToAppend: string[][] =
    (freshMapping?.rows.length ?? 0) === 0
      ? [
          [
            "product_id",
            "product_code",
            "pos_point_name",
            "category_name",
            "product_name",
            "pms_account_code",
            "price_ex_tax",
            "price_inc_tax",
            "account_group_1",
            "account_group_2",
            "account_group_3",
            "tags",
          ],
          ...rowValues,
        ]
      : rowValues;

  const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${parsed.spreadsheetId}/values/${encodeURIComponent(
    `${targetTab}!A1`
  )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const res = await fetch(appendUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ values: rowsToAppend }),
  });

  if (!res.ok) {
    const errText = await res.text();
    const needsEnable = /has not been used|SERVICE_DISABLED/i.test(errText);
    const needsShare = res.status === 403 && !needsEnable;
    const hint = needsEnable
      ? `Enable the Google Sheets API once in Google Cloud Console and share the sheet with ${serviceAccountEmail} as Editor.`
      : needsShare
        ? `Share your Google Sheet with ${serviceAccountEmail} as Editor so new POS products auto-append.`
        : `Google Sheets API returned HTTP ${res.status}.`;
    return {
      ok: false,
      totalCatalog: catalogRows.length,
      existingInSheet: stats.mappedCount,
      missingCount: sortedMissing.length,
      syncedCount: 0,
      method: "unavailable",
      message: `Detected ${sortedMissing.length} new POS item(s). ${hint}`,
      serviceAccountEmail: serviceAccountEmail ?? undefined,
      activationUrl: setup.activationUrl ?? undefined,
      csvFallback,
    };
  }

  for (const r of sortedMissing) {
    const pid = String(r.product_id ?? "").trim();
    if (pid) syncedIdsThisRun.add(`${propertyId}:${pid}`);
  }
  sheetCache.delete(parsed.rawUrl);

  return {
    ok: true,
    totalCatalog: catalogRows.length,
    existingInSheet: stats.mappedCount,
    missingCount: sortedMissing.length,
    syncedCount: sortedMissing.length,
    method: "sheets_api",
    message: `Auto-synced ${sortedMissing.length} new POS product(s) to Google Sheet.`,
    serviceAccountEmail: serviceAccountEmail ?? undefined,
    activationUrl: setup.activationUrl ?? undefined,
  };
}

/**
 * Automatically appends brand-new InnGenius POS products to the property's
 * linked Google Sheet (if Sheets API write access is enabled & shared), throttled cleanly.
 */
export async function maybeAutoSyncNewProducts(options: {
  propertyId: string;
  sheetUrl: string | undefined;
  catalogRows: NormalizedRow[];
}): Promise<{ autoSyncedCount: number; newlySyncedIds: Set<string> }> {
  const { propertyId, sheetUrl, catalogRows } = options;
  const empty = { autoSyncedCount: 0, newlySyncedIds: new Set<string>() };
  if (!sheetUrl?.trim() || catalogRows.length === 0) return empty;

  const now = Date.now();
  const last = autoSyncAttempted.get(propertyId) ?? 0;
  if (now - last < AUTO_SYNC_COOLDOWN_MS) return empty;

  autoSyncAttempted.set(propertyId, now);
  try {
    const res = await syncMissingProductsToGoogleSheet({
      propertyId,
      sheetUrl,
      catalogRows,
    });
    if (res.ok && res.syncedCount > 0) {
      const ids = new Set<string>();
      for (const r of catalogRows) {
        const pid = String(r.product_id ?? "").trim();
        if (pid && syncedIdsThisRun.has(`${propertyId}:${pid}`)) {
          ids.add(pid);
        }
      }
      return { autoSyncedCount: res.syncedCount, newlySyncedIds: ids };
    }
  } catch {
    // Non-blocking: UI still shows auto-classified items + Sync button
  }
  return empty;
}
