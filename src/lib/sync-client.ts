import { decryptSecret } from "@/lib/crypto";
import type { NormalizedRow, PropertyConfig } from "@/types/pms";

function getSyncBaseUrl(): string {
  return (process.env.SYNC_BACKEND_URL || "").trim().replace(/\/+$/, "");
}

function getSyncApiKey(): string {
  return (process.env.SYNC_BACKEND_KEY || "").trim();
}

export function isSyncBackendConfigured(): boolean {
  return Boolean(getSyncBaseUrl() && getSyncApiKey());
}

export interface SyncBackendRevenueResponse {
  ok: boolean;
  rows: NormalizedRow[];
  pagesFetched: number;
  totalRawRows: number;
  truncated: boolean;
  fetchedAt: string;
  source?: string;
  syncStatus?: {
    resCount: number;
    chgCount: number;
    resReachedEnd: boolean;
    chgReachedEnd: boolean;
    oldestResDay?: string | null;
    oldestChgDay?: string | null;
    resLastSyncedAt?: string | null;
    chgLastSyncedAt?: string | null;
  };
}

async function fetchSyncedReport(
  endpoint: "/api/reports/revenue-analysis" | "/api/reports/history-forecast",
  params: {
    property: PropertyConfig;
    startDate?: string;
    endDate?: string;
  }
): Promise<SyncBackendRevenueResponse | null> {
  if (!isSyncBackendConfigured()) return null;

  const url = new URL(`${getSyncBaseUrl()}${endpoint}`);
  url.searchParams.set("propertyId", params.property.id);
  if (params.startDate) url.searchParams.set("startDate", params.startDate);
  if (params.endDate) url.searchParams.set("endDate", params.endDate);

  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "X-Sync-Api-Key": getSyncApiKey(),
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as SyncBackendRevenueResponse;
    if (!json.ok || !Array.isArray(json.rows)) return null;
    return json;
  } catch {
    return null;
  }
}

export async function fetchRevenueAnalysisFromSyncBackend(params: {
  property: PropertyConfig;
  startDate?: string;
  endDate?: string;
}): Promise<SyncBackendRevenueResponse | null> {
  return fetchSyncedReport("/api/reports/revenue-analysis", params);
}

export async function fetchHistoryForecastFromSyncBackend(params: {
  property: PropertyConfig;
  startDate?: string;
  endDate?: string;
}): Promise<SyncBackendRevenueResponse | null> {
  return fetchSyncedReport("/api/reports/history-forecast", params);
}

export async function pushPropertyToSyncBackend(
  property: PropertyConfig
): Promise<void> {
  if (!isSyncBackendConfigured()) return;
  try {
    const password = decryptSecret(property.passwordEncrypted);
    await fetch(`${getSyncBaseUrl()}/api/properties/upsert`, {
      method: "POST",
      headers: {
        "X-Sync-Api-Key": getSyncApiKey(),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        id: property.id,
        code: property.code,
        name: property.name,
        pid: property.pid,
        baseUrl: property.baseUrl,
        username: property.username,
        password: password || undefined,
        currency: property.currency,
        timezone: property.timezone,
        hiddenRoomTypes: property.hiddenRoomTypes ?? null,
        enabled: property.enabled,
      }),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    // Non-blocking best effort so Admin save always succeeds immediately
  }
}

export async function pushHiddenRoomTypesToSyncBackend(
  propertyId: string,
  hiddenRoomTypes: string[]
): Promise<void> {
  if (!isSyncBackendConfigured()) return;
  try {
    await fetch(
      `${getSyncBaseUrl()}/api/properties/${encodeURIComponent(propertyId)}/hidden-room-types`,
      {
        method: "POST",
        headers: {
          "X-Sync-Api-Key": getSyncApiKey(),
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ hiddenRoomTypes }),
        signal: AbortSignal.timeout(8000),
      }
    );
  } catch {
    // Non-blocking best effort
  }
}

export async function deletePropertyFromSyncBackend(
  propertyId: string
): Promise<void> {
  if (!isSyncBackendConfigured()) return;
  try {
    await fetch(
      `${getSyncBaseUrl()}/api/properties/${encodeURIComponent(propertyId)}`,
      {
        method: "DELETE",
        headers: {
          "X-Sync-Api-Key": getSyncApiKey(),
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      }
    );
  } catch {
    // Non-blocking best effort
  }
}
