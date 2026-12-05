import fs from "fs/promises";
import path from "path";
import { encryptSecret } from "@/lib/crypto";
import { DEFAULT_REPORT_TEMPLATES } from "@/lib/datasets";
import type {
  DatasetKey,
  PropertyConfig,
  PublicPropertyConfig,
  ReportTemplate,
  StorageHealth,
} from "@/types/pms";

interface StudioStore {
  properties: PropertyConfig[];
  templates: ReportTemplate[];
}

const KV_KEY = "pms_report_studio_v1";
const ALL_DATASETS: DatasetKey[] = [
  "paymentsdb",
  "reservationdetaileddb",
  "FullProductList",
  "chargesdb",
  "shift_activations",
];

function getKvConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return { url: url.replace(/\/$/, ""), token };
  return null;
}

async function kvGet(url: string, token: string): Promise<StudioStore | null> {
  const res = await fetch(`${url}/get/${encodeURIComponent(KV_KEY)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { result?: string | null };
  if (!data.result) return null;
  const parsed = JSON.parse(data.result) as unknown;
  if (typeof parsed === "string") {
    return JSON.parse(parsed) as StudioStore;
  }
  return parsed as StudioStore;
}

async function kvSet(url: string, token: string, store: StudioStore): Promise<void> {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["SET", KV_KEY, JSON.stringify(store)]),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`KV storage write failed (${res.status})`);
  }
}

function getLocalFilePath(): string {
  return path.join(process.cwd(), ".data", "report-studio.json");
}

function getTmpFilePath(): string {
  return path.join("/tmp", "pms-report-studio.json");
}

function parseEnvProperties(): PropertyConfig[] {
  const raw = process.env.PMS_PROPERTIES_JSON;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Array<Partial<PropertyConfig> & { password?: string }>;
    if (!Array.isArray(parsed)) return [];
    const now = new Date().toISOString();
    return parsed
      .filter((p) => p.pid && p.name)
      .map((p, idx) => ({
        id: p.id || `env-prop-${idx + 1}`,
        name: String(p.name),
        code: p.code || `PROP-${idx + 1}`,
        pid: String(p.pid),
        baseUrl: p.baseUrl || "https://app.inngeniuspms.com/hoteldesk/db.jsp",
        username: p.username || "",
        passwordEncrypted: p.password
          ? encryptSecret(p.password)
          : p.passwordEncrypted || "",
        currency: p.currency || "USD",
        timezone: p.timezone || "Asia/Phnom_Penh",
        accentColor: p.accentColor || "#0ea5e9",
        enabled: p.enabled !== false,
        enabledDatasets:
          Array.isArray(p.enabledDatasets) && p.enabledDatasets.length > 0
            ? p.enabledDatasets
            : ALL_DATASETS,
        notes: p.notes || "Loaded from PMS_PROPERTIES_JSON",
        createdAt: p.createdAt || now,
        updatedAt: p.updatedAt || now,
      }));
  } catch {
    return [];
  }
}

async function readLocalOrTmp(): Promise<{
  store: StudioStore | null;
  mode: "local-file" | "tmp-ephemeral";
}> {
  const localPath = getLocalFilePath();
  try {
    const content = await fs.readFile(localPath, "utf8");
    return { store: JSON.parse(content) as StudioStore, mode: "local-file" };
  } catch {
    // Try /tmp fallback (e.g. serverless without KV)
    try {
      const tmpContent = await fs.readFile(getTmpFilePath(), "utf8");
      return { store: JSON.parse(tmpContent) as StudioStore, mode: "tmp-ephemeral" };
    } catch {
      const isVercel = Boolean(process.env.VERCEL);
      return { store: null, mode: isVercel ? "tmp-ephemeral" : "local-file" };
    }
  }
}

async function writeLocalOrTmp(store: StudioStore): Promise<"local-file" | "tmp-ephemeral"> {
  const json = JSON.stringify(store, null, 2);
  const localPath = getLocalFilePath();
  try {
    await fs.mkdir(path.dirname(localPath), { recursive: true });
    await fs.writeFile(localPath, json, "utf8");
    return "local-file";
  } catch {
    const tmpPath = getTmpFilePath();
    await fs.writeFile(tmpPath, json, "utf8");
    return "tmp-ephemeral";
  }
}

function mergeWithDefaults(raw: StudioStore | null): StudioStore {
  const envProps = parseEnvProperties();
  const baseProps = raw?.properties ? [...raw.properties] : [];
  for (const ep of envProps) {
    if (!baseProps.some((bp) => bp.id === ep.id || bp.pid === ep.pid)) {
      baseProps.push(ep);
    }
  }

  let baseTemplates = raw?.templates && raw.templates.length > 0
    ? [...raw.templates]
    : [...DEFAULT_REPORT_TEMPLATES];

  // Auto-add combined built-in templates if upgrading an existing store
  const hasAnyCombined = baseTemplates.some((t) =>
    t.id.startsWith("tpl-combined-")
  );
  if (!hasAnyCombined) {
    const combinedDefaults = DEFAULT_REPORT_TEMPLATES.filter((t) =>
      t.id.startsWith("tpl-combined-")
    );
    baseTemplates = [...combinedDefaults, ...baseTemplates];
  }

  return {
    properties: baseProps,
    templates: baseTemplates,
  };
}

export async function readStore(): Promise<{ store: StudioStore; health: StorageHealth }> {
  const kv = getKvConfig();
  const envSeededCount = parseEnvProperties().length;
  const adminAuthEnabled = Boolean(process.env.ADMIN_PASSWORD);

  if (kv) {
    try {
      const kvStore = await kvGet(kv.url, kv.token);
      return {
        store: mergeWithDefaults(kvStore),
        health: {
          mode: "kv",
          persistent: true,
          adminAuthEnabled,
          envSeededCount,
        },
      };
    } catch {
      // Fall through cleanly if KV temporarily unreachable
    }
  }

  const { store, mode } = await readLocalOrTmp();
  return {
    store: mergeWithDefaults(store),
    health: {
      mode,
      persistent: mode === "local-file",
      adminAuthEnabled,
      envSeededCount,
    },
  };
}

export async function writeStore(store: StudioStore): Promise<StorageHealth> {
  const kv = getKvConfig();
  const envSeededCount = parseEnvProperties().length;
  const adminAuthEnabled = Boolean(process.env.ADMIN_PASSWORD);

  if (kv) {
    await kvSet(kv.url, kv.token, store);
    return {
      mode: "kv",
      persistent: true,
      adminAuthEnabled,
      envSeededCount,
    };
  }

  const mode = await writeLocalOrTmp(store);
  return {
    mode,
    persistent: mode === "local-file",
    adminAuthEnabled,
    envSeededCount,
  };
}

export function toPublicProperty(p: PropertyConfig): PublicPropertyConfig {
  return {
    id: p.id,
    name: p.name,
    code: p.code,
    pid: p.pid,
    baseUrl: p.baseUrl,
    username: p.username,
    hasPassword: Boolean(p.passwordEncrypted),
    currency: p.currency,
    timezone: p.timezone,
    accentColor: p.accentColor,
    enabled: p.enabled,
    enabledDatasets: p.enabledDatasets,
    notes: p.notes,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
