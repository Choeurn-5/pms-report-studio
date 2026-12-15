import { decryptSecret } from "@/lib/crypto";
import {
  buildCombinedDailyRows,
  buildCombinedLedgerRows,
  buildCombinedReservationRows,
  buildCombinedShiftRows,
  DATASET_DEFINITIONS,
  isCombinedDataset,
  normalizeDatasetRows,
} from "@/lib/datasets";
import { extractYmd } from "@/lib/dates";
import type {
  CombinedDatasetKey,
  DatasetKey,
  NormalizedRow,
  PropertyConfig,
  RawDatasetKey,
} from "@/types/pms";

const DEFAULT_BASE_URL = "https://app.inngeniuspms.com/hoteldesk/db.jsp";
const PAGE_SIZE = 200;
const CATALOG_TTL_MS = 10 * 60 * 1000;
const DEFAULT_PAGE_TTL_MS = 90 * 1000;
const MAX_CACHE_ENTRIES = 400;

interface CachedPageEntry {
  expiresAt: number;
  rows: Record<string, unknown>[];
}

const pageCache = new Map<string, CachedPageEntry>();
const inFlightPages = new Map<string, Promise<Record<string, unknown>[]>>();

function getPageTtlMs(meta: RawDatasetKey): number {
  return meta === "FullProductList" ? CATALOG_TTL_MS : DEFAULT_PAGE_TTL_MS;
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
  if (!forceRefresh) {
    const cached = pageCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.rows;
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
  const clampedMaxPages = Math.max(1, Math.min(25, maxPages));
  const rawCollected: Record<string, unknown>[] = [];
  let pagesFetched = 0;
  let truncated = false;

  const activeDateField =
    dateField || DATASET_DEFINITIONS[dataset].defaultDateField;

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

    if (startDate && dataset !== "FullProductList") {
      const normalizedPage = normalizeDatasetRows(dataset, pageRows);
      const dates = normalizedPage
        .map((r) => extractYmd(String(r[activeDateField] ?? "")))
        .filter((d): d is string => Boolean(d));
      if (dates.length > 0) {
        const newestOnPage = dates.reduce((a, b) => (a > b ? a : b));
        if (newestOnPage < startDate) {
          break;
        }
      }
    }

    if (page === clampedMaxPages - 1) {
      truncated = true;
    }
  }

  let normalized = normalizeDatasetRows(dataset, rawCollected);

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
  const lookupPages = Math.min(25, Math.max(4, maxPages));

  if (dataset === "combined_ledger") {
    const useDateStop = activeDateField === "activity_date" ? startDate : undefined;
    const [paymentsRes, chargesRes, resRes, shiftsRes, prodRes] = await Promise.all([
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
        maxPages: 3,
        forceRefresh,
      }),
    ]);

    const joined = buildCombinedLedgerRows({
      payments: paymentsRes.rows,
      charges: chargesRes.rows,
      reservations: resRes.rows,
      shifts: shiftsRes.rows,
      products: prodRes.rows,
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
    maxPages = 8,
    forceRefresh = false,
  } = options;
  const password = decryptSecret(property.passwordEncrypted);
  if (!property.username || !password) {
    throw new Error(`Missing credentials for property "${property.name}"`);
  }

  const authHeader = buildAuthHeader(property.username, password);

  if (isCombinedDataset(dataset)) {
    return fetchCombinedDataset({
      property,
      dataset,
      authHeader,
      startDate,
      endDate,
      dateField,
      maxPages,
      forceRefresh,
    });
  }

  return fetchRawDataset({
    property,
    dataset,
    authHeader,
    startDate,
    endDate,
    dateField,
    maxPages,
    forceRefresh,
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
