import { decryptSecret } from "@/lib/crypto";
import {
  applyPropertyTextOverrides,
  buildBreakfastBreakdownRows,
  buildCombinedDailyRows,
  buildCombinedLedgerRows,
  buildCombinedReservationRows,
  buildCombinedShiftRows,
  buildNightAuditRows,
  buildPosCheckRows,
  buildRevenueAnalysisRows,
  DATASET_DEFINITIONS,
  isCombinedDataset,
  isDefaultHiddenRoomType,
  isHiddenRoomType,
  normalizeDatasetRows,
} from "@/lib/datasets";
import { addDaysYmd, extractYmd } from "@/lib/dates";
import {
  fetchProductSheetMapping,
  maybeAutoSyncNewProducts,
  mergeProductSheetOntoCatalogRows,
} from "@/lib/product-sheet";
import type {
  CombinedDatasetKey,
  DatasetKey,
  NormalizedRow,
  PropertyConfig,
  RawDatasetKey,
} from "@/types/pms";

const DEFAULT_BASE_URL = "https://app.inngeniuspms.com/hoteldesk/db.jsp";
const PAGE_SIZE = 200;
const CATALOG_TTL_MS = 5 * 60 * 1000;
const DEFAULT_PAGE_TTL_MS = 15 * 1000;
const MAX_CACHE_ENTRIES = 400;

interface CachedPageEntry {
  expiresAt: number;
  rows: Record<string, unknown>[];
}

const pageCache = new Map<string, CachedPageEntry>();
const inFlightPages = new Map<string, Promise<Record<string, unknown>[]>>();

function getPageTtlMs(meta: RawDatasetKey): number {
  if (meta === "FullProductList") return CATALOG_TTL_MS;
  if (meta === "reservationdetaileddb" || meta === "shift_activations") {
    return 60 * 1000;
  }
  return DEFAULT_PAGE_TTL_MS;
}

function setPageCache(key: string, rows: Record<string, unknown>[], ttlMs: number) {
  if (pageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = pageCache.keys().next().value;
    if (oldestKey) pageCache.delete(oldestKey);
  }
  pageCache.set(key, { expiresAt: Date.now() + ttlMs, rows });
}

export interface FetchDatasetResult {
  rows: NormalizedRow[];
  pagesFetched: number;
  totalRawRows: number;
  truncated: boolean;
  fetchedAt: string;
  sheetSync?: {
    sheetConfigured: boolean;
    sheetUrl?: string;
    sheetError?: string;
    mappedCount: number;
    newCount: number;
    autoSyncedCount: number;
  };
}

export function buildAuthHeader(username: string, password: string): string {
  const encoded = Buffer.from(`${username}:${password}`, "utf8").toString("base64");
  return `Basic ${encoded}`;
}

export function buildInnGeniusUrl(
  baseUrl: string,
  pid: string,
  meta: RawDatasetKey,
  page: number
): string {
  const url = new URL(baseUrl || DEFAULT_BASE_URL);
  url.searchParams.set("pid", pid.trim());
  url.searchParams.set("meta", meta);
  url.searchParams.set("page", String(page));
  return url.toString();
}

async function fetchSinglePage(
  baseUrl: string,
  pid: string,
  meta: RawDatasetKey,
  page: number,
  authHeader: string,
  forceRefresh = false
): Promise<Record<string, unknown>[]> {
  const cacheKey = `${baseUrl || DEFAULT_BASE_URL}::${pid.trim()}::${meta}::${page}`;
  const existingCached = pageCache.get(cacheKey);
  if (!forceRefresh) {
    if (existingCached && existingCached.expiresAt > Date.now()) {
      return existingCached.rows;
    }
    const pending = inFlightPages.get(cacheKey);
    if (pending) return pending;
  }

  const runFetch = async (): Promise<Record<string, unknown>[]> => {
    const url = buildInnGeniusUrl(baseUrl, pid, meta, page);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: authHeader,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: controller.signal,
      });

      const text = await res.text();
      if (!res.ok) {
        if (res.status === 429 && existingCached) {
          // Gracefully serve last fresh page if InnGenius briefly rate-limits a live sync
          return existingCached.rows;
        }
        let msg = `InnGenius API responded with HTTP ${res.status}`;
        try {
          const parsed = JSON.parse(text) as { error?: string };
          if (parsed.error) msg = parsed.error;
        } catch {
          // ignore JSON parse error
        }
        throw new Error(msg);
      }

      const parsed = JSON.parse(text) as unknown;
      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        "error" in parsed
      ) {
        throw new Error(String((parsed as { error: unknown }).error));
      }

      if (!Array.isArray(parsed)) {
        throw new Error("Unexpected response format from InnGenius PMS");
      }

      const rows = parsed as Record<string, unknown>[];
      setPageCache(cacheKey, rows, getPageTtlMs(meta));
      return rows;
    } finally {
      clearTimeout(timeout);
    }
  };

  const promise = runFetch().finally(() => {
    inFlightPages.delete(cacheKey);
  });
  inFlightPages.set(cacheKey, promise);
  return promise;
}

async function fetchRawDataset(options: {
  property: PropertyConfig;
  dataset: RawDatasetKey;
  authHeader: string;
  startDate?: string;
  endDate?: string;
  dateField?: string;
  stopDateField?: string;
  stopStartDate?: string;
  maxPages: number;
  forceRefresh?: boolean;
}): Promise<FetchDatasetResult> {
  const {
    property,
    dataset,
    authHeader,
    startDate,
    endDate,
    dateField,
    stopDateField,
    stopStartDate,
    maxPages,
    forceRefresh = false,
  } = options;
  const clampedMaxPages = Math.max(1, Math.min(30, maxPages));
  const rawCollected: Record<string, unknown>[] = [];
  let pagesFetched = 0;
  let truncated = false;

  const activeDateField =
    dateField || DATASET_DEFINITIONS[dataset].defaultDateField;
  const effectiveStopField = stopDateField || activeDateField;
  const effectiveStopStart = stopStartDate || startDate;

  for (let page = 0; page < clampedMaxPages; page++) {
    const pageRows = await fetchSinglePage(
      property.baseUrl,
      property.pid,
      dataset,
      page,
      authHeader,
      forceRefresh
    );
    pagesFetched += 1;

    if (pageRows.length === 0) {
      break;
    }

    rawCollected.push(...pageRows);

    if (pageRows.length < PAGE_SIZE) {
      break;
    }

    if (effectiveStopStart && dataset !== "FullProductList") {
      const normalizedPage = normalizeDatasetRows(dataset, pageRows);
      const dates = normalizedPage
        .map((r) => extractYmd(String(r[effectiveStopField] ?? "")))
        .filter((d): d is string => Boolean(d));
      if (dates.length > 0) {
        const newestOnPage = dates.reduce((a, b) => (a > b ? a : b));
        if (newestOnPage < effectiveStopStart) {
          break;
        }
      }
    }

    if (page === clampedMaxPages - 1) {
      truncated = true;
    }
  }

  let normalized = normalizeDatasetRows(dataset, rawCollected);

  // Deduplicate InnGenius page-boundary overlaps (same record returned on adjacent pages)
  if (dataset === "chargesdb") {
    const seen = new Set<string>();
    normalized = normalized.filter((r) => {
      const k = `${r.id}|${r.typeofcharge}|${r.tax_id ?? ""}|${r.folioitem_id}|${r.amount}|${r.tax}|${r.product}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  } else if (dataset === "paymentsdb") {
    const seen = new Set<string>();
    normalized = normalized.filter((r) => {
      const k = `${r.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  if (startDate || endDate) {
    normalized = normalized.filter((row) => {
      const val = extractYmd(String(row[activeDateField] ?? ""));
      if (!val) return false;
      if (startDate && val < startDate) return false;
      if (endDate && val > endDate) return false;
      return true;
    });
  }

  return {
    rows: normalized,
    pagesFetched,
    totalRawRows: rawCollected.length,
    truncated,
    fetchedAt: new Date().toISOString(),
  };
}

function filterByDateRange(
  rows: NormalizedRow[],
  dateField: string,
  startDate?: string,
  endDate?: string
): NormalizedRow[] {
  if (!startDate && !endDate) return rows;
  return rows.filter((row) => {
    const val = extractYmd(String(row[dateField] ?? ""));
    if (!val) return false;
    if (startDate && val < startDate) return false;
    if (endDate && val > endDate) return false;
    return true;
  });
}

async function fetchCombinedDataset(options: {
  property: PropertyConfig;
  dataset: CombinedDatasetKey;
  authHeader: string;
  startDate?: string;
  endDate?: string;
  dateField?: string;
  maxPages: number;
  forceRefresh?: boolean;
}): Promise<FetchDatasetResult> {
  const {
    property,
    dataset,
    authHeader,
    startDate,
    endDate,
    dateField,
    maxPages,
    forceRefresh = false,
  } = options;
  const activeDateField =
    dateField || DATASET_DEFINITIONS[dataset].defaultDateField;
  const lookupPages = Math.min(30, Math.max(6, maxPages));

  if (dataset === "combined_ledger") {
    const useDateStop = activeDateField === "activity_date" ? startDate : undefined;
    const [paymentsRes, chargesRes, resRes, shiftsRes, prodRes, sheetMapping] =
      await Promise.all([
        fetchRawDataset({
          property,
          dataset: "paymentsdb",
          authHeader,
          startDate: useDateStop,
          dateField: "date_day",
          maxPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "chargesdb",
          authHeader,
          startDate: useDateStop,
          dateField: "chargedate",
          maxPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "reservationdetaileddb",
          authHeader,
          maxPages: lookupPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "shift_activations",
          authHeader,
          maxPages: lookupPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "FullProductList",
          authHeader,
          maxPages: 20,
          forceRefresh,
        }),
        fetchProductSheetMapping(property.productSheetUrl, forceRefresh),
      ]);

    const { rows: enrichedProducts } = mergeProductSheetOntoCatalogRows(
      prodRes.rows,
      sheetMapping
    );

    const joined = buildCombinedLedgerRows({
      payments: paymentsRes.rows,
      charges: chargesRes.rows,
      reservations: resRes.rows,
      shifts: shiftsRes.rows,
      products: enrichedProducts,
    });

    const filtered = filterByDateRange(joined, activeDateField, startDate, endDate);
    return {
      rows: filtered,
      pagesFetched:
        paymentsRes.pagesFetched +
        chargesRes.pagesFetched +
        resRes.pagesFetched +
        shiftsRes.pagesFetched +
        prodRes.pagesFetched,
      totalRawRows:
        paymentsRes.totalRawRows +
        chargesRes.totalRawRows +
        resRes.totalRawRows +
        shiftsRes.totalRawRows +
        prodRes.totalRawRows,
      truncated:
        paymentsRes.truncated ||
        chargesRes.truncated ||
        resRes.truncated ||
        shiftsRes.truncated,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (dataset === "combined_reservations") {
    const [resRes, chargesRes, paymentsRes, shiftsRes] = await Promise.all([
      fetchRawDataset({
        property,
        dataset: "reservationdetaileddb",
        authHeader,
        startDate,
        endDate,
        dateField: activeDateField,
        maxPages,
        forceRefresh,
      }),
      fetchRawDataset({
        property,
        dataset: "chargesdb",
        authHeader,
        maxPages: lookupPages,
        forceRefresh,
      }),
      fetchRawDataset({
        property,
        dataset: "paymentsdb",
        authHeader,
        maxPages: lookupPages,
        forceRefresh,
      }),
      fetchRawDataset({
        property,
        dataset: "shift_activations",
        authHeader,
        maxPages: lookupPages,
        forceRefresh,
      }),
    ]);

    const joined = buildCombinedReservationRows({
      reservations: resRes.rows,
      charges: chargesRes.rows,
      payments: paymentsRes.rows,
      shifts: shiftsRes.rows,
    });

    return {
      rows: joined,
      pagesFetched:
        resRes.pagesFetched +
        chargesRes.pagesFetched +
        paymentsRes.pagesFetched +
        shiftsRes.pagesFetched,
      totalRawRows:
        resRes.totalRawRows +
        chargesRes.totalRawRows +
        paymentsRes.totalRawRows +
        shiftsRes.totalRawRows,
      truncated:
        resRes.truncated || chargesRes.truncated || paymentsRes.truncated,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (dataset === "combined_daily") {
    const [resRes, chargesRes, paymentsRes] = await Promise.all([
      fetchRawDataset({
        property,
        dataset: "reservationdetaileddb",
        authHeader,
        maxPages: lookupPages,
        forceRefresh,
      }),
      fetchRawDataset({
        property,
        dataset: "chargesdb",
        authHeader,
        maxPages: lookupPages,
        forceRefresh,
      }),
      fetchRawDataset({
        property,
        dataset: "paymentsdb",
        authHeader,
        maxPages: lookupPages,
        forceRefresh,
      }),
    ]);

    const daily = buildCombinedDailyRows({
      reservations: resRes.rows,
      charges: chargesRes.rows,
      payments: paymentsRes.rows,
      startDate,
      endDate,
      timeZone: property.timezone,
    });

    return {
      rows: daily,
      pagesFetched:
        resRes.pagesFetched + chargesRes.pagesFetched + paymentsRes.pagesFetched,
      totalRawRows:
        resRes.totalRawRows + chargesRes.totalRawRows + paymentsRes.totalRawRows,
      truncated:
        resRes.truncated || chargesRes.truncated || paymentsRes.truncated,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (dataset === "pos_checks") {
    const safeStopDate = startDate ? addDaysYmd(startDate, -1) : undefined;
    const [chargesRes, paymentsRes, prodRes, resRes, shiftsRes, sheetMapping] =
      await Promise.all([
        fetchRawDataset({
          property,
          dataset: "chargesdb",
          authHeader,
          startDate,
          dateField: "chargedate",
          stopDateField: "created_day",
          stopStartDate: safeStopDate,
          maxPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "paymentsdb",
          authHeader,
          startDate: safeStopDate,
          dateField: "date_day",
          maxPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "FullProductList",
          authHeader,
          maxPages: 20,
          forceRefresh: false,
        }),
        fetchRawDataset({
          property,
          dataset: "reservationdetaileddb",
          authHeader,
          maxPages: Math.min(4, lookupPages),
          forceRefresh: false,
        }),
        fetchRawDataset({
          property,
          dataset: "shift_activations",
          authHeader,
          maxPages: Math.min(4, lookupPages),
          forceRefresh: false,
        }),
        fetchProductSheetMapping(property.productSheetUrl, forceRefresh),
      ]);

    const { rows: enrichedProducts } = mergeProductSheetOntoCatalogRows(
      prodRes.rows,
      sheetMapping
    );

    const rows = buildPosCheckRows({
      charges: chargesRes.rows,
      payments: paymentsRes.rows,
      products: enrichedProducts,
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
        chargesRes.totalRawRows +
        paymentsRes.totalRawRows +
        prodRes.totalRawRows +
        resRes.totalRawRows +
        shiftsRes.totalRawRows,
      truncated: chargesRes.truncated || paymentsRes.truncated,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (dataset === "night_audit") {
    const safeStopDate = startDate ? addDaysYmd(startDate, -1) : undefined;
    const [resRes, chargesRes, paymentsRes, prodRes, shiftsRes, sheetMapping] =
      await Promise.all([
        fetchRawDataset({
          property,
          dataset: "reservationdetaileddb",
          authHeader,
          maxPages: Math.max(lookupPages, 12),
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "chargesdb",
          authHeader,
          stopDateField: "created_day",
          stopStartDate: safeStopDate ? addDaysYmd(safeStopDate, -30) : undefined,
          maxPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "paymentsdb",
          authHeader,
          startDate: safeStopDate,
          dateField: "date_day",
          maxPages,
          forceRefresh,
        }),
        fetchRawDataset({
          property,
          dataset: "FullProductList",
          authHeader,
          maxPages: 20,
          forceRefresh: false,
        }),
        fetchRawDataset({
          property,
          dataset: "shift_activations",
          authHeader,
          maxPages: Math.min(4, lookupPages),
          forceRefresh: false,
        }),
        fetchProductSheetMapping(property.productSheetUrl, forceRefresh),
      ]);

    const { rows: enrichedProducts } = mergeProductSheetOntoCatalogRows(
      prodRes.rows,
      sheetMapping
    );

    const rows = buildNightAuditRows({
      reservations: resRes.rows,
      charges: chargesRes.rows,
      payments: paymentsRes.rows,
      products: enrichedProducts,
      shifts: shiftsRes.rows,
      hiddenRoomTypes: property.hiddenRoomTypes,
      startDate,
      endDate,
      timeZone: property.timezone || "Asia/Phnom_Penh",
    });

    return {
      rows,
      pagesFetched:
        resRes.pagesFetched +
        chargesRes.pagesFetched +
        paymentsRes.pagesFetched +
        prodRes.pagesFetched +
        shiftsRes.pagesFetched,
      totalRawRows:
        resRes.totalRawRows +
        chargesRes.totalRawRows +
        paymentsRes.totalRawRows +
        prodRes.totalRawRows +
        shiftsRes.totalRawRows,
      truncated:
        resRes.truncated || chargesRes.truncated || paymentsRes.truncated,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (dataset === "breakfast_breakdown") {
    const targetDate = startDate || endDate;
    const [resRes, chargesRes] = await Promise.all([
      fetchRawDataset({
        property,
        dataset: "reservationdetaileddb",
        authHeader,
        maxPages: Math.max(lookupPages, 12),
        forceRefresh,
      }),
      fetchRawDataset({
        property,
        dataset: "chargesdb",
        authHeader,
        stopDateField: "created_day",
        stopStartDate: targetDate ? addDaysYmd(targetDate, -30) : undefined,
        maxPages: Math.min(maxPages, 8),
        forceRefresh: false,
      }),
    ]);

    const rows = buildBreakfastBreakdownRows({
      reservations: resRes.rows,
      charges: chargesRes.rows,
      hiddenRoomTypes: property.hiddenRoomTypes,
      targetDate,
      timeZone: property.timezone || "Asia/Phnom_Penh",
    });

    return {
      rows,
      pagesFetched: resRes.pagesFetched + chargesRes.pagesFetched,
      totalRawRows: resRes.totalRawRows + chargesRes.totalRawRows,
      truncated: resRes.truncated,
      fetchedAt: new Date().toISOString(),
    };
  }

  if (dataset === "revenue_analysis") {
    const safeStopDate = startDate ? addDaysYmd(startDate, -1) : undefined;
    const [resRes, chargesRes] = await Promise.all([
      fetchRawDataset({
        property,
        dataset: "reservationdetaileddb",
        authHeader,
        maxPages: Math.max(maxPages, 25),
        forceRefresh,
      }),
      fetchRawDataset({
        property,
        dataset: "chargesdb",
        authHeader,
        stopDateField: "created_day",
        stopStartDate: safeStopDate ? addDaysYmd(safeStopDate, -120) : undefined,
        maxPages: Math.max(maxPages, 30),
        forceRefresh,
      }),
    ]);

    const rows = buildRevenueAnalysisRows({
      reservations: resRes.rows,
      charges: chargesRes.rows,
      hiddenRoomTypes: property.hiddenRoomTypes,
      startDate,
      endDate,
      timeZone: property.timezone || "Asia/Phnom_Penh",
    });

    return {
      rows,
      pagesFetched: resRes.pagesFetched + chargesRes.pagesFetched,
      totalRawRows: resRes.totalRawRows + chargesRes.totalRawRows,
      truncated: resRes.truncated || chargesRes.truncated,
      fetchedAt: new Date().toISOString(),
    };
  }

  // combined_shifts
  const [shiftsRes, paymentsRes] = await Promise.all([
    fetchRawDataset({
      property,
      dataset: "shift_activations",
      authHeader,
      startDate,
      endDate,
      dateField: activeDateField,
      maxPages,
      forceRefresh,
    }),
    fetchRawDataset({
      property,
      dataset: "paymentsdb",
      authHeader,
      maxPages: lookupPages,
      forceRefresh,
    }),
  ]);

  const joined = buildCombinedShiftRows({
    shifts: shiftsRes.rows,
    payments: paymentsRes.rows,
  });

  return {
    rows: joined,
    pagesFetched: shiftsRes.pagesFetched + paymentsRes.pagesFetched,
    totalRawRows: shiftsRes.totalRawRows + paymentsRes.totalRawRows,
    truncated: shiftsRes.truncated || paymentsRes.truncated,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchPropertyDataset(options: {
  property: PropertyConfig;
  dataset: DatasetKey;
  startDate?: string;
  endDate?: string;
  dateField?: string;
  maxPages?: number;
  forceRefresh?: boolean;
}): Promise<FetchDatasetResult> {
  const {
    property,
    dataset,
    startDate,
    endDate,
    dateField,
    maxPages = 12,
    forceRefresh = false,
  } = options;
  const password = decryptSecret(property.passwordEncrypted);
  if (!property.username || !password) {
    throw new Error(`Missing credentials for property "${property.name}"`);
  }

  const authHeader = buildAuthHeader(property.username, password);

  const result = isCombinedDataset(dataset)
    ? await fetchCombinedDataset({
        property,
        dataset,
        authHeader,
        startDate,
        endDate,
        dateField,
        maxPages,
        forceRefresh,
      })
    : await fetchRawDataset({
        property,
        dataset,
        authHeader,
        startDate,
        endDate,
        dateField,
        maxPages,
        forceRefresh,
      });

  if (dataset === "FullProductList") {
    const sheetMapping = await fetchProductSheetMapping(
      property.productSheetUrl,
      forceRefresh
    );
    const initialMerge = mergeProductSheetOntoCatalogRows(result.rows, sheetMapping);
    let finalRows = initialMerge.rows;
    let autoSyncedCount = 0;

    if (
      property.productSheetUrl?.trim() &&
      sheetMapping &&
      !sheetMapping.error &&
      initialMerge.stats.newMissingRows.length > 0
    ) {
      const syncOut = await maybeAutoSyncNewProducts({
        propertyId: property.id,
        sheetUrl: property.productSheetUrl,
        catalogRows: result.rows,
      });
      autoSyncedCount = syncOut.autoSyncedCount;
      if (autoSyncedCount > 0) {
        const refreshedMapping = await fetchProductSheetMapping(
          property.productSheetUrl,
          true
        );
        finalRows = mergeProductSheetOntoCatalogRows(
          result.rows,
          refreshedMapping,
          syncOut.newlySyncedIds
        ).rows;
      }
    }

    return {
      ...result,
      rows: applyPropertyTextOverrides(finalRows, property.textOverrides),
      sheetSync: {
        sheetConfigured: Boolean(property.productSheetUrl?.trim()),
        sheetUrl: property.productSheetUrl?.trim() || undefined,
        sheetError: sheetMapping?.error,
        mappedCount: initialMerge.stats.mappedCount,
        newCount: Math.max(0, initialMerge.stats.newMissingRows.length - autoSyncedCount),
        autoSyncedCount,
      },
    };
  }

  return {
    ...result,
    rows: applyPropertyTextOverrides(result.rows, property.textOverrides),
  };
}

export interface GarbledTextCandidate {
  overrideKey: string;
  kind: "product" | "category" | "charge" | "guest";
  rawText: string;
  code?: string;
  category?: string;
  price?: string;
  currentOverride: string;
}

export async function scanPropertyGarbledText(
  property: PropertyConfig
): Promise<GarbledTextCandidate[]> {
  const password = decryptSecret(property.passwordEncrypted);
  if (!property.username || !password) {
    throw new Error(`Missing credentials for property "${property.name}"`);
  }
  const authHeader = buildAuthHeader(property.username, password);

  const [prodRes, chgRes] = await Promise.all([
    fetchRawDataset({
      property,
      dataset: "FullProductList",
      authHeader,
      maxPages: 20,
      forceRefresh: false,
    }),
    fetchRawDataset({
      property,
      dataset: "chargesdb",
      authHeader,
      maxPages: 2,
      forceRefresh: false,
    }),
  ]);

  const overrides = property.textOverrides ?? {};
  const found = new Map<string, GarbledTextCandidate>();
  const hasGarbled = (s: unknown) => typeof s === "string" && /\?\?/.test(s);

  for (const p of prodRes.rows) {
    const pid = Number(p.product_id ?? 0);
    const code = String(p.product_code ?? "").trim();
    const pname = String(p.product_name ?? "").trim();
    const catId = Number(p.category_id ?? 0);
    const catName = String(p.category_name ?? "").trim();
    const price = String(p.price_excluding_tax ?? "0.00");

    if (hasGarbled(pname)) {
      const overrideKey = pid > 0 ? `id:${pid}` : code ? `code:${code}` : pname;
      found.set(overrideKey, {
        overrideKey,
        kind: "product",
        rawText: pname,
        code: code || String(pid),
        category: catName,
        price,
        currentOverride: overrides[overrideKey] || (code ? overrides[`code:${code}`] : "") || overrides[pname] || "",
      });
    }

    if (hasGarbled(catName)) {
      const catKey = catId > 0 ? `cat:${catId}` : catName;
      if (!found.has(catKey)) {
        found.set(catKey, {
          overrideKey: catKey,
          kind: "category",
          rawText: catName,
          code: catId > 0 ? `CAT-${catId}` : undefined,
          currentOverride: overrides[catKey] || overrides[catName] || "",
        });
      }
    }
  }

  for (const c of chgRes.rows) {
    const prodText = String(c.product ?? "").trim();
    if (hasGarbled(prodText)) {
      // Only add fallback raw key if not already covered by an override or exact product string
      if (!found.has(prodText)) {
        const matchedProd = prodRes.rows.find(
          (p) => String(p.product_name ?? "").trim().toLowerCase() === prodText.toLowerCase()
        );
        if (!matchedProd) {
          found.set(prodText, {
            overrideKey: prodText,
            kind: "charge",
            rawText: prodText,
            price: String(c.amount ?? ""),
            currentOverride: overrides[prodText] || "",
          });
        }
      }
    }
  }

  return Array.from(found.values());
}

export interface RoomTypeCandidate {
  roomType: string;
  roomCount: number;
  rooms: string[];
  reservationCount: number;
  hidden: boolean;
  defaultHidden: boolean;
}

export async function scanPropertyRoomTypes(
  property: PropertyConfig
): Promise<RoomTypeCandidate[]> {
  const password = decryptSecret(property.passwordEncrypted);
  if (!property.username || !password) {
    throw new Error(`Missing credentials for property "${property.name}"`);
  }
  const authHeader = buildAuthHeader(property.username, password);
  const resRes = await fetchRawDataset({
    property,
    dataset: "reservationdetaileddb",
    authHeader,
    maxPages: 15,
    forceRefresh: false,
  });

  const byType = new Map<
    string,
    { rooms: Set<string>; resCount: number; sampleRoom: string }
  >();
  for (const r of resRes.rows) {
    const rt = String(r.roomtype ?? "").trim();
    if (!rt || /^unknown[-_\s]/i.test(rt)) continue;
    const rm = String(r.roomno ?? "").trim();
    const cur = byType.get(rt) ?? {
      rooms: new Set<string>(),
      resCount: 0,
      sampleRoom: rm,
    };
    cur.resCount += 1;
    if (rm && rm !== "-" && rm !== "—") cur.rooms.add(rm);
    if (!cur.sampleRoom && rm) cur.sampleRoom = rm;
    byType.set(rt, cur);
  }

  return Array.from(byType.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([roomType, info]) => {
      const defHidden = isDefaultHiddenRoomType(roomType, info.sampleRoom);
      return {
        roomType,
        roomCount: info.rooms.size,
        rooms: Array.from(info.rooms).sort(),
        reservationCount: info.resCount,
        hidden: isHiddenRoomType(roomType, info.sampleRoom, property.hiddenRoomTypes),
        defaultHidden: defHidden,
      };
    });
}

export async function testInnGeniusConnection(params: {
  baseUrl: string;
  pid: string;
  username: string;
  password: string;
}): Promise<{
  ok: boolean;
  latencyMs: number;
  sampleCount: number;
  error?: string;
}> {
  const started = Date.now();
  try {
    const authHeader = buildAuthHeader(params.username, params.password);
    const rows = await fetchSinglePage(
      params.baseUrl || DEFAULT_BASE_URL,
      params.pid,
      "FullProductList",
      0,
      authHeader
    );
    return {
      ok: true,
      latencyMs: Date.now() - started,
      sampleCount: rows.length,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      sampleCount: 0,
      error: err instanceof Error ? err.message : "Connection failed",
    };
  }
}
