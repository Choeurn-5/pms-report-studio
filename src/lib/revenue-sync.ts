"use client";

import { buildRevenueAnalysisRows } from "@/lib/datasets";
import { addDaysYmd } from "@/lib/dates";
import type { NormalizedRow, PublicPropertyConfig } from "@/types/pms";

const DB_NAME = "pms_revenue_cache_v1";
const DB_VERSION = 1;
const STORE_NAME = "kv";
const CHUNK_PAGES = 2;
const DEFAULT_LOOKBACK_DAYS = 365;
const SAFETY_MAX_RES_PAGES = 200;
const SAFETY_MAX_CHG_PAGES = 400;

export interface MetaSyncState {
  reachedEnd: boolean;
  oldestCreatedDay: string;
  highestId: number;
  pagesScanned: number;
  lastFullSyncAt: string;
  lastQuickSyncAt: string;
}

interface StoredDataset {
  meta: MetaSyncState;
  rowsByKey: Record<string, NormalizedRow>;
}

export interface RevenueSyncProgress {
  syncing: boolean;
  phase: "idle" | "reservations" | "charges" | "done" | "error" | "stopped";
  pagesFetched: number;
  resCount: number;
  chgCount: number;
  oldestResDay: string;
  oldestChgDay: string;
  resReachedEnd: boolean;
  chgReachedEnd: boolean;
  message: string;
  error?: string;
  fetchedAt?: string;
}

const memoryFallback = new Map<string, StoredDataset>();

function emptyMeta(): MetaSyncState {
  return {
    reachedEnd: false,
    oldestCreatedDay: "",
    highestId: 0,
    pagesScanned: 0,
    lastFullSyncAt: "",
    lastQuickSyncAt: "",
  };
}

function emptyDataset(): StoredDataset {
  return { meta: emptyMeta(), rowsByKey: {} };
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCachedDataset(key: string): Promise<StoredDataset> {
  const mem = memoryFallback.get(key);
  const db = await openCacheDb();
  if (!db) return mem ?? emptyDataset();

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = req.result as StoredDataset | undefined;
        db.close();
        if (val && val.meta && val.rowsByKey) {
          memoryFallback.set(key, val);
          resolve(val);
        } else {
          resolve(mem ?? emptyDataset());
        }
      };
      req.onerror = () => {
        db.close();
        resolve(mem ?? emptyDataset());
      };
    } catch {
      db.close();
      resolve(mem ?? emptyDataset());
    }
  });
}

async function writeCachedDataset(key: string, data: StoredDataset): Promise<void> {
  memoryFallback.set(key, data);
  const db = await openCacheDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(data, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function cacheKey(propertyId: string, meta: "reservationdetaileddb" | "chargesdb") {
  return `${propertyId}::${meta}`;
}

function resKey(r: NormalizedRow, fallbackIdx: number): string {
  const id = Number(r.id ?? 0);
  return id > 0 ? String(id) : `noid-${fallbackIdx}-${r.cindate ?? ""}-${r.roomno ?? ""}`;
}

function chgKey(c: NormalizedRow): string {
  return `${c.id}|${c.typeofcharge}|${c.tax_id ?? ""}|${c.folioitem_id}|${c.amount}|${c.tax}|${c.product}`;
}

export async function recomputeRevenueFromCache(params: {
  property: PublicPropertyConfig;
  startDate: string;
  endDate: string;
}): Promise<{
  rows: NormalizedRow[];
  resCount: number;
  chgCount: number;
  resMeta: MetaSyncState;
  chgMeta: MetaSyncState;
}> {
  const [resDs, chgDs] = await Promise.all([
    readCachedDataset(cacheKey(params.property.id, "reservationdetaileddb")),
    readCachedDataset(cacheKey(params.property.id, "chargesdb")),
  ]);
  const resRows = Object.values(resDs.rowsByKey);
  const chgRows = Object.values(chgDs.rowsByKey);
  const rows = buildRevenueAnalysisRows({
    reservations: resRows,
    charges: chgRows,
    hiddenRoomTypes: params.property.hiddenRoomTypes,
    startDate: params.startDate,
    endDate: params.endDate,
    timeZone: params.property.timezone || "Asia/Phnom_Penh",
  });
  return {
    rows,
    resCount: resRows.length,
    chgCount: chgRows.length,
    resMeta: resDs.meta,
    chgMeta: chgDs.meta,
  };
}

interface PageChunkResponse {
  ok: boolean;
  error?: string;
  meta: "reservationdetaileddb" | "chargesdb";
  startPage: number;
  pagesFetched: number;
  reachedEnd: boolean;
  rows: NormalizedRow[];
  oldestCreatedDay: string;
  newestCreatedDay: string;
  minId: number;
  maxId: number;
  rawRowCount: number;
  fetchedAt: string;
}

async function fetchChunk(params: {
  property: PublicPropertyConfig;
  clientToken?: string;
  meta: "reservationdetaileddb" | "chargesdb";
  startPage: number;
  pageCount: number;
  forceRefresh: boolean;
  signal: AbortSignal;
}): Promise<PageChunkResponse> {
  const res = await fetch("/api/reports/revenue-page", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      propertyId: params.property.id,
      clientToken: params.clientToken,
      sealedProperty: params.property.sealedToken,
      meta: params.meta,
      startPage: params.startPage,
      pageCount: params.pageCount,
      forceRefresh: params.forceRefresh,
    }),
    signal: params.signal,
  });
  const json = (await res.json()) as PageChunkResponse;
  if (!res.ok || !json.ok) {
    throw new Error(json.error || `Failed to load ${params.meta} page ${params.startPage}`);
  }
  return json;
}

/**
 * Progressively syncs reservations and roomRates charges into browser IndexedDB
 * for any property and any date range — no hardcoding, no fixed 30-page cutoff,
 * and zero Vercel serverless timeouts.
 */
export async function syncRevenueAnalysis(params: {
  property: PublicPropertyConfig;
  clientToken?: string;
  startDate: string;
  endDate: string;
  mode: "auto" | "delta" | "full" | "older";
  forceRefresh?: boolean;
  signal: AbortSignal;
  onUpdate: (payload: {
    rows: NormalizedRow[];
    progress: RevenueSyncProgress;
  }) => void;
}): Promise<void> {
  const { property, clientToken, startDate, endDate, mode, signal, onUpdate } = params;
  const forceRefresh = Boolean(params.forceRefresh);
  const resCacheKey = cacheKey(property.id, "reservationdetaileddb");
  const chgCacheKey = cacheKey(property.id, "chargesdb");

  let resDs = mode === "full" ? emptyDataset() : await readCachedDataset(resCacheKey);
  let chgDs = mode === "full" ? emptyDataset() : await readCachedDataset(chgCacheKey);

  const buildRows = () =>
    buildRevenueAnalysisRows({
      reservations: Object.values(resDs.rowsByKey),
      charges: Object.values(chgDs.rowsByKey),
      hiddenRoomTypes: property.hiddenRoomTypes,
      startDate,
      endDate,
      timeZone: property.timezone || "Asia/Phnom_Penh",
    });

  let totalPagesFetched = 0;
  const oldestTargetCutoff =
    mode === "older" ? "" : addDaysYmd(startDate || endDate, -DEFAULT_LOOKBACK_DAYS);

  const emit = (
    phase: RevenueSyncProgress["phase"],
    syncing: boolean,
    message: string,
    extra?: Partial<RevenueSyncProgress>
  ) => {
    onUpdate({
      rows: buildRows(),
      progress: {
        syncing,
        phase,
        pagesFetched: totalPagesFetched,
        resCount: Object.keys(resDs.rowsByKey).length,
        chgCount: Object.keys(chgDs.rowsByKey).length,
        oldestResDay: resDs.meta.oldestCreatedDay,
        oldestChgDay: chgDs.meta.oldestCreatedDay,
        resReachedEnd: resDs.meta.reachedEnd,
        chgReachedEnd: chgDs.meta.reachedEnd,
        message,
        fetchedAt: new Date().toISOString(),
        ...extra,
      },
    });
  };

  // Emit cached snapshot immediately so switching dates or reopening is instant
  const hasCachedData =
    Object.keys(resDs.rowsByKey).length > 0 || Object.keys(chgDs.rowsByKey).length > 0;
  if (hasCachedData && mode !== "full") {
    emit(
      "reservations",
      true,
      mode === "delta" ? "Checking latest bookings & charges…" : "Loaded cache — checking PMS updates…"
    );
  } else {
    emit("reservations", true, "Starting live PMS sync…");
  }

  const syncMeta = async (
    meta: "reservationdetaileddb" | "chargesdb",
    ds: StoredDataset,
    dsKey: string,
    safetyMaxPages: number
  ): Promise<StoredDataset> => {
    const label = meta === "reservationdetaileddb" ? "reservations" : "room-rate charges";
    const prevHighestId = ds.meta.highestId;
    const isInitialOrFull = mode === "full" || ds.meta.pagesScanned === 0;
    const needHeadDelta = mode !== "older";
    const nowIso = new Date().toISOString();

    const mergeRows = (rows: NormalizedRow[]) => {
      if (meta === "reservationdetaileddb") {
        let idx = 0;
        for (const r of rows) {
          ds.rowsByKey[resKey(r, idx++)] = r;
        }
      } else {
        for (const c of rows) {
          ds.rowsByKey[chgKey(c)] = c;
        }
      }
    };

    const updateBounds = (chunk: PageChunkResponse, nextScanned: number) => {
      if (chunk.maxId > ds.meta.highestId) ds.meta.highestId = chunk.maxId;
      if (
        chunk.oldestCreatedDay &&
        (!ds.meta.oldestCreatedDay || chunk.oldestCreatedDay < ds.meta.oldestCreatedDay)
      ) {
        ds.meta.oldestCreatedDay = chunk.oldestCreatedDay;
      }
      if (nextScanned > ds.meta.pagesScanned) {
        ds.meta.pagesScanned = nextScanned;
      }
      if (chunk.reachedEnd) {
        ds.meta.reachedEnd = true;
      }
    };

    // 1. Head sync from page 0: picks up all new bookings, room-rate charges, and late edits
    if (needHeadDelta) {
      let page = 0;
      const maxHeadPages = mode === "delta" ? 4 : safetyMaxPages;
      while (page < maxHeadPages && !signal.aborted) {
        const chunkPages = mode === "delta" ? 1 : CHUNK_PAGES;
        const chunk = await fetchChunk({
          property,
          clientToken,
          meta,
          startPage: page,
          pageCount: chunkPages,
          forceRefresh: forceRefresh || page < 2,
          signal,
        });
        totalPagesFetched += chunk.pagesFetched;
        mergeRows(chunk.rows);
        updateBounds(chunk, page + chunk.pagesFetched);
        await writeCachedDataset(dsKey, ds);

        emit(
          meta === "reservationdetaileddb" ? "reservations" : "charges",
          true,
          `Syncing ${label}… ${totalPagesFetched} pages${
            ds.meta.oldestCreatedDay ? ` · back to ${ds.meta.oldestCreatedDay}` : ""
          }`
        );

        if (chunk.reachedEnd) break;

        // If we already have older pages synced and hit previously seen IDs, stop head sync
        if (
          !isInitialOrFull &&
          prevHighestId > 0 &&
          chunk.minId > 0 &&
          chunk.minId <= prevHighestId &&
          !(forceRefresh && meta === "reservationdetaileddb" && page < 2)
        ) {
          break;
        }

        // Stop initial/full sync once created_day passes our lookback cutoff (or end of DB)
        if (
          isInitialOrFull &&
          oldestTargetCutoff &&
          chunk.oldestCreatedDay &&
          chunk.oldestCreatedDay < oldestTargetCutoff
        ) {
          break;
        }

        page += chunk.pagesFetched;
      }
      ds.meta.lastQuickSyncAt = nowIso;
      if (isInitialOrFull && (ds.meta.reachedEnd || (oldestTargetCutoff && ds.meta.oldestCreatedDay < oldestTargetCutoff))) {
        ds.meta.lastFullSyncAt = nowIso;
      }
      await writeCachedDataset(dsKey, ds);
    }

    // 2. Resume backfill if the selected date range needs older history (or user clicked Sync Older History)
    const needsOlder =
      !ds.meta.reachedEnd &&
      (mode === "older" ||
        (mode === "auto" &&
          oldestTargetCutoff &&
          (!ds.meta.oldestCreatedDay || ds.meta.oldestCreatedDay >= oldestTargetCutoff)));

    if (needsOlder && !signal.aborted) {
      let page = Math.max(0, ds.meta.pagesScanned - 2);
      while (page < safetyMaxPages && !signal.aborted) {
        const chunk = await fetchChunk({
          property,
          clientToken,
          meta,
          startPage: page,
          pageCount: CHUNK_PAGES,
          forceRefresh: false,
          signal,
        });
        totalPagesFetched += chunk.pagesFetched;
        mergeRows(chunk.rows);
        updateBounds(chunk, page + chunk.pagesFetched);
        await writeCachedDataset(dsKey, ds);

        emit(
          meta === "reservationdetaileddb" ? "reservations" : "charges",
          true,
          `Loading ${label} history… ${totalPagesFetched} pages${
            ds.meta.oldestCreatedDay ? ` · back to ${ds.meta.oldestCreatedDay}` : ""
          }`
        );

        if (chunk.reachedEnd) break;
        if (
          mode !== "older" &&
          oldestTargetCutoff &&
          chunk.oldestCreatedDay &&
          chunk.oldestCreatedDay < oldestTargetCutoff
        ) {
          break;
        }
        page += chunk.pagesFetched;
      }
      ds.meta.lastFullSyncAt = new Date().toISOString();
      await writeCachedDataset(dsKey, ds);
    }

    return ds;
  };

  try {
    resDs = await syncMeta(
      "reservationdetaileddb",
      resDs,
      resCacheKey,
      SAFETY_MAX_RES_PAGES
    );
    if (signal.aborted) {
      emit("stopped", false, "Sync paused.");
      return;
    }

    chgDs = await syncMeta("chargesdb", chgDs, chgCacheKey, SAFETY_MAX_CHG_PAGES);
    if (signal.aborted) {
      emit("stopped", false, "Sync paused.");
      return;
    }

    const doneMsg =
      resDs.meta.reachedEnd && chgDs.meta.reachedEnd
        ? "Complete PMS history synced"
        : `Synced back to ${chgDs.meta.oldestCreatedDay || resDs.meta.oldestCreatedDay || "latest"}`;
    emit("done", false, doneMsg);
  } catch (err) {
    if (signal.aborted || (err instanceof Error && err.name === "AbortError")) {
      emit("stopped", false, "Sync paused.");
      return;
    }
    emit("error", false, "Sync interrupted — showing loaded data.", {
      error: err instanceof Error ? err.message : "Sync failed",
    });
  }
}
