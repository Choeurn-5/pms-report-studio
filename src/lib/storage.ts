import fs from "fs/promises";
import path from "path";
import type { Firestore } from "firebase-admin/firestore";
import { createClientPortalToken } from "@/lib/client-access";
import { encryptSecret, sealJson } from "@/lib/crypto";
import { DEFAULT_REPORT_TEMPLATES } from "@/lib/datasets";
import { getAdminFirestore, isFirestoreConfigured } from "@/lib/firebase-admin";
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

const PROPERTIES_COLLECTION = "studio_properties";
const TEMPLATES_COLLECTION = "studio_templates";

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
        textOverrides: p.textOverrides || {},
        createdAt: p.createdAt || now,
        updatedAt: p.updatedAt || now,
      }));
  } catch {
    return [];
  }
}

async function withFirestoreRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function firestoreReadStore(db: Firestore): Promise<StudioStore> {
  const [propSnap, tplSnap] = await withFirestoreRetry(() =>
    Promise.all([
      db.collection(PROPERTIES_COLLECTION).get(),
      db.collection(TEMPLATES_COLLECTION).get(),
    ])
  );

  const properties = propSnap.docs.map((d) => d.data() as PropertyConfig);
  properties.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));

  const templates = tplSnap.docs.map((d) => d.data() as ReportTemplate);
  templates.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

  return { properties, templates };
}

async function firestoreWriteStore(db: Firestore, store: StudioStore): Promise<void> {
  await withFirestoreRetry(async () => {
    const [existingProps, existingTpls] = await Promise.all([
      db.collection(PROPERTIES_COLLECTION).select().get(),
      db.collection(TEMPLATES_COLLECTION).select().get(),
    ]);

    const keepPropIds = new Set(store.properties.map((p) => p.id));
    const keepTplIds = new Set(store.templates.map((t) => t.id));

    const batch = db.batch();

    for (const doc of existingProps.docs) {
      if (!keepPropIds.has(doc.id)) {
        batch.delete(doc.ref);
      }
    }
    for (const prop of store.properties) {
      const ref = db.collection(PROPERTIES_COLLECTION).doc(prop.id);
      batch.set(ref, prop);
    }

    for (const doc of existingTpls.docs) {
      if (!keepTplIds.has(doc.id)) {
        batch.delete(doc.ref);
      }
    }
    for (const tpl of store.templates) {
      const ref = db.collection(TEMPLATES_COLLECTION).doc(tpl.id);
      batch.set(ref, tpl);
    }

    await batch.commit();
  });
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

  const existingIds = new Set(baseTemplates.map((t) => t.id));
  if (!existingIds.has("tpl-pos-check-detail")) {
    const posTpl = DEFAULT_REPORT_TEMPLATES.find(
      (t) => t.id === "tpl-pos-check-detail"
    );
    if (posTpl) {
      baseTemplates = [posTpl, ...baseTemplates];
      existingIds.add(posTpl.id);
    }
  }
  const hasIgCatalog = baseTemplates.some((t) => t.id.startsWith("tpl-ig-"));
  if (!hasIgCatalog) {
    const igDefaults = DEFAULT_REPORT_TEMPLATES.filter(
      (t) => t.id.startsWith("tpl-ig-") && !existingIds.has(t.id)
    );
    baseTemplates = [...baseTemplates, ...igDefaults];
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
  const firestoreConfigured = isFirestoreConfigured();
  let firestoreError: string | undefined;

  if (firestoreConfigured) {
    const db = getAdminFirestore();
    if (db) {
      try {
        const fsStore = await firestoreReadStore(db);
        return {
          store: mergeWithDefaults(fsStore),
          health: {
            mode: "firestore",
            persistent: true,
            adminAuthEnabled,
            envSeededCount,
            firestoreConfigured: true,
          },
        };
      } catch (err) {
        firestoreError =
          err instanceof Error ? err.message : "Firestore connection error";
      }
    }
  }

  const { store, writable } = await readLocalFile();
  return {
    store: mergeWithDefaults(store),
    health: {
      mode: writable ? "local-file" : "stateless",
      persistent: writable,
      adminAuthEnabled,
      envSeededCount,
      firestoreConfigured,
      firestoreError,
    },
  };
}

export async function writeStore(store: StudioStore): Promise<StorageHealth> {
  const envSeededCount = parseEnvProperties().length;
  const adminAuthEnabled = Boolean(process.env.ADMIN_PASSWORD);
  const firestoreConfigured = isFirestoreConfigured();

  if (firestoreConfigured) {
    const db = getAdminFirestore();
    if (db) {
      await firestoreWriteStore(db, store);
      return {
        mode: "firestore",
        persistent: true,
        adminAuthEnabled,
        envSeededCount,
        firestoreConfigured: true,
      };
    }
  }

  const wrote = await writeLocalFile(store);
  return {
    mode: wrote ? "local-file" : "stateless",
    persistent: wrote,
    adminAuthEnabled,
    envSeededCount,
    firestoreConfigured,
  };
}

export function toPublicProperty(
  p: PropertyConfig,
  options?: {
    includeSealed?: boolean;
    source?: "firestore" | "env" | "local" | "browser";
  }
): PublicPropertyConfig {
  return {
    id: p.id,
    name: p.name,
    code: p.code,
    pid: p.pid,
    baseUrl: p.baseUrl,
    username: p.username,
    hasPassword: Boolean(p.passwordEncrypted),
    clientToken: createClientPortalToken(p.id),
    sealedToken: options?.includeSealed ? sealJson(p) : undefined,
    source: options?.source,
    currency: p.currency,
    timezone: p.timezone,
    accentColor: p.accentColor,
    enabled: p.enabled,
    enabledDatasets: p.enabledDatasets,
    notes: p.notes,
    textOverrides: p.textOverrides || {},
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
