import { cert, getApps, initializeApp, type App, type ServiceAccount } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

let cachedDb: Firestore | null = null;
let settingsApplied = false;

function parseServiceAccountFromEnv(): ServiceAccount | null {
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim();
  if (b64) {
    try {
      const json = Buffer.from(b64, "base64").toString("utf8");
      const parsed = JSON.parse(json) as Record<string, string>;
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      // fall through
    }
  }

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as Record<string, string>;
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      // fall through
    }
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

export function getServiceAccountCredentials(): {
  projectId: string;
  clientEmail: string;
  privateKey: string;
} | null {
  const sa = parseServiceAccountFromEnv();
  if (!sa || !sa.projectId || !sa.clientEmail || !sa.privateKey) return null;
  return {
    projectId: sa.projectId,
    clientEmail: sa.clientEmail,
    privateKey: sa.privateKey,
  };
}

export function isFirestoreConfigured(): boolean {
  return parseServiceAccountFromEnv() !== null;
}

export function getAdminFirestore(): Firestore | null {
  if (cachedDb) return cachedDb;

  const serviceAccount = parseServiceAccountFromEnv();
  if (!serviceAccount) return null;

  const existingApps = getApps();
  const app: App =
    existingApps.length > 0
      ? existingApps[0]
      : initializeApp({
          credential: cert(serviceAccount),
          projectId: serviceAccount.projectId,
        });

  const dbId = process.env.FIREBASE_DATABASE_ID?.trim();
  const db = dbId ? getFirestore(app, dbId) : getFirestore(app);

  if (!settingsApplied) {
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      // settings already initialized on hot reload
    }
    settingsApplied = true;
  }

  cachedDb = db;
  return cachedDb;
}
