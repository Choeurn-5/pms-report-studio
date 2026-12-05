import fs from "fs/promises";
import path from "path";
import { encryptSecret, sealJson } from "@/lib/crypto";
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

const ALL_DATASETS: DatasetKey[] = [
  "paymentsdb",
  "reservationdetaileddb",
  "FullProductList",
  "chargesdb",
  "shift_activations",
];

function getLocalFilePath(): string {
  return path.join(process.cwd(), ".data", "report-studio.json");
}

export function parseEnvProperties(): PropertyConfig[] {
  const raw = process.env.PMS_PROPERTIES_JSON;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Array<
      Partial<PropertyConfig> & { password?: string }
    >;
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

async function readLocalFile(): Promise<{
  store: StudioStore | null;
  writable: boolean;
}> {
  const localPath = getLocalFilePath();
  try {
    const content = await fs.readFile(localPath, "utf8");
    return { store: JSON.parse(content) as StudioStore, writable: true };
  } catch {
    return { store: null, writable: !process.env.VERCEL };
  }
}

async function writeLocalFile(store: StudioStore): Promise<boolean> {
  const localPath = getLocalFilePath();
  try {
    await fs.mkdir(path.dirname(localPath), { recursive: true });
    await fs.writeFile(localPath, JSON.stringify(store, null, 2), "utf8");
    return true;
  } catch {
    return false;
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

  let baseTemplates =
    raw?.templates && raw.templates.length > 0
      ? [...raw.templates]
      : [...DEFAULT_REPORT_TEMPLATES];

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

export async function readStore(): Promise<{
  store: StudioStore;
  health: StorageHealth;
}> {
  const envSeededCount = parseEnvProperties().length;
  const adminAuthEnabled = Boolean(process.env.ADMIN_PASSWORD);
  const { store, writable } = await readLocalFile();

  return {
    store: mergeWithDefaults(store),
    health: {
      mode: writable ? "local-file" : "stateless",
      persistent: writable,
      adminAuthEnabled,
      envSeededCount,
    },
  };
}

export async function writeStore(store: StudioStore): Promise<StorageHealth> {
  const envSeededCount = parseEnvProperties().length;
  const adminAuthEnabled = Boolean(process.env.ADMIN_PASSWORD);
  const wrote = await writeLocalFile(store);

  return {
    mode: wrote ? "local-file" : "stateless",
    persistent: wrote,
    adminAuthEnabled,
    envSeededCount,
  };
}

export function toPublicProperty(
  p: PropertyConfig,
  options?: { includeSealed?: boolean; source?: "env" | "local" | "browser" }
): PublicPropertyConfig {
  return {
    id: p.id,
    name: p.name,
    code: p.code,
    pid: p.pid,
    baseUrl: p.baseUrl,
    username: p.username,
    hasPassword: Boolean(p.passwordEncrypted),
    sealedToken: options?.includeSealed ? sealJson(p) : undefined,
    source: options?.source,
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
