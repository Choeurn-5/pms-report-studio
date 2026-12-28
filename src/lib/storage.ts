import fs from "fs/promises";
import path from "path";
import type { Firestore } from "firebase-admin/firestore";
import {
  createClientPortalToken,
  getEffectivePortalSlug,
} from "@/lib/client-access";
import { decryptSecret, encryptSecret, sealJson } from "@/lib/crypto";
import {
  DEFAULT_REPORT_TEMPLATES,
  isLegacyRemovedTemplateId,
} from "@/lib/datasets";
import { getAdminFirestore, isFirestoreConfigured } from "@/lib/firebase-admin";
import type {
  DatasetKey,
  DeliveryChannelStatus,
  DeliverySettings,
  PropertyConfig,
  PublicPropertyConfig,
  ReportSchedule,
  ReportTemplate,
  StorageHealth,
} from "@/types/pms";

interface StudioStore {
  properties: PropertyConfig[];
  templates: ReportTemplate[];
  schedules?: ReportSchedule[];
  deliverySettings?: DeliverySettings;
}

const PROPERTIES_COLLECTION = "studio_properties";
const TEMPLATES_COLLECTION = "studio_templates";
const SCHEDULES_COLLECTION = "studio_schedules";
const SETTINGS_COLLECTION = "studio_settings";
const DELIVERY_DOC_ID = "delivery";

export function resolveDeliveryConfig(settings?: DeliverySettings): {
  telegramBotToken: string;
  telegramSource: "admin" | "env" | "none";
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  smtpSource: "admin" | "env" | "none";
  cronSecret: string;
} {
  const uiToken = decryptSecret(settings?.telegramBotTokenEncrypted).trim();
  const envToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const telegramBotToken = uiToken || envToken;
  const telegramSource = uiToken ? "admin" : envToken ? "env" : "none";

  const uiHost = (settings?.smtpHost || "").trim();
  const envHost = (process.env.SMTP_HOST || "").trim();
  const smtpHost = uiHost || envHost;

  const uiUser = (settings?.smtpUser || "").trim();
  const envUser = (process.env.SMTP_USER || "").trim();
  const smtpUser = uiUser || envUser;

  const uiPass = decryptSecret(settings?.smtpPassEncrypted);
  const envPass = process.env.SMTP_PASS || "";
  const smtpPass = uiPass || envPass;

  const smtpPort = Number(settings?.smtpPort || process.env.SMTP_PORT || 465);
  const smtpSecure =
    settings?.smtpSecure !== undefined
      ? Boolean(settings.smtpSecure)
      : process.env.SMTP_SECURE === "true" ||
        process.env.SMTP_SECURE === "1" ||
        smtpPort === 465;

  const smtpFrom = (settings?.smtpFrom || process.env.SMTP_FROM || smtpUser).trim();
  const uiSmtpComplete = Boolean(uiHost && uiUser && uiPass);
  const envSmtpComplete = Boolean(envHost && envUser && envPass);
  const smtpSource = uiSmtpComplete ? "admin" : envSmtpComplete ? "env" : "none";

  const cronSecret =
    decryptSecret(settings?.cronSecretEncrypted).trim() ||
    (process.env.CRON_SECRET || "").trim();

  return {
    telegramBotToken,
    telegramSource,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    smtpSource,
    cronSecret,
  };
}

export function getDeliveryChannelStatus(
  settings?: DeliverySettings
): DeliveryChannelStatus {
  const cfg = resolveDeliveryConfig(settings);
  return {
    telegramConfigured: Boolean(cfg.telegramBotToken),
    telegramSource: cfg.telegramSource,
    smtpConfigured: Boolean(cfg.smtpHost && cfg.smtpUser && cfg.smtpPass),
    smtpSource: cfg.smtpSource,
    smtpHost: cfg.smtpHost || undefined,
    smtpPort: cfg.smtpPort,
    smtpSecure: cfg.smtpSecure,
    smtpUser: cfg.smtpUser || undefined,
    smtpFrom: cfg.smtpFrom || undefined,
    cronSecretConfigured: Boolean(cfg.cronSecret),
  };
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
        portalSlug: p.portalSlug || undefined,
        productSheetUrl: p.productSheetUrl || "",
        hiddenRoomTypes: Array.isArray(p.hiddenRoomTypes) ? p.hiddenRoomTypes : undefined,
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
  const [propSnap, tplSnap, schedSnap, deliveryDoc] = await withFirestoreRetry(() =>
    Promise.all([
      db.collection(PROPERTIES_COLLECTION).get(),
      db.collection(TEMPLATES_COLLECTION).get(),
      db.collection(SCHEDULES_COLLECTION).get(),
      db.collection(SETTINGS_COLLECTION).doc(DELIVERY_DOC_ID).get(),
    ])
  );

  const properties = propSnap.docs.map((d) => d.data() as PropertyConfig);
  properties.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));

  const templates = tplSnap.docs.map((d) => d.data() as ReportTemplate);
  templates.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

  const schedules = schedSnap.docs.map((d) => d.data() as ReportSchedule);
  schedules.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

  const deliverySettings = deliveryDoc.exists
    ? (deliveryDoc.data() as DeliverySettings)
    : undefined;

  return { properties, templates, schedules, deliverySettings };
}

async function firestoreWriteStore(db: Firestore, store: StudioStore): Promise<void> {
  await withFirestoreRetry(async () => {
    const [existingProps, existingTpls, existingScheds] = await Promise.all([
      db.collection(PROPERTIES_COLLECTION).select().get(),
      db.collection(TEMPLATES_COLLECTION).select().get(),
      db.collection(SCHEDULES_COLLECTION).select().get(),
    ]);

    const keepPropIds = new Set(store.properties.map((p) => p.id));
    const keepTplIds = new Set(store.templates.map((t) => t.id));
    const schedules = store.schedules ?? [];
    const keepSchedIds = new Set(schedules.map((s) => s.id));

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

    if (store.schedules !== undefined) {
      for (const doc of existingScheds.docs) {
        if (!keepSchedIds.has(doc.id)) {
          batch.delete(doc.ref);
        }
      }
      for (const sched of schedules) {
        const ref = db.collection(SCHEDULES_COLLECTION).doc(sched.id);
        batch.set(ref, sched);
      }
    }

    if (store.deliverySettings !== undefined) {
      const ref = db.collection(SETTINGS_COLLECTION).doc(DELIVERY_DOC_ID);
      batch.set(ref, store.deliverySettings);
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

  const savedTemplates = (raw?.templates ?? []).filter(
    (t) => !isLegacyRemovedTemplateId(t.id)
  );
  const baseTemplates = [...savedTemplates];
  const existingIds = new Set(baseTemplates.map((t) => t.id));

  for (const defTpl of DEFAULT_REPORT_TEMPLATES) {
    if (!existingIds.has(defTpl.id)) {
      baseTemplates.push(defTpl);
      existingIds.add(defTpl.id);
    }
  }

  return {
    properties: baseProps,
    templates: baseTemplates,
    schedules: Array.isArray(raw?.schedules) ? raw.schedules : [],
    deliverySettings: raw?.deliverySettings,
  };
}

export async function readStore(): Promise<{
  store: StudioStore;
  health: StorageHealth;
}> {
  const envSeededCount = parseEnvProperties().length;
  const adminAuthEnabled = Boolean(
    process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD
  );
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
  const adminAuthEnabled = Boolean(
    process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD
  );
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
    portalSlug: getEffectivePortalSlug(p),
    productSheetUrl: p.productSheetUrl || "",
    hiddenRoomTypes: Array.isArray(p.hiddenRoomTypes) ? p.hiddenRoomTypes : undefined,
    textOverrides: p.textOverrides || {},
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
