import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import {
  generateRandomPortalSlug,
  verifyClientPortalToken,
} from "@/lib/client-access";
import { encryptSecret, unsealJson } from "@/lib/crypto";
import { readStore, toPublicProperty, writeStore } from "@/lib/storage";
import {
  isSyncBackendConfigured,
  pushPropertyToSyncBackend,
} from "@/lib/sync-client";
import type { DatasetKey, PropertyConfig } from "@/types/pms";

const ALL_DATASETS: DatasetKey[] = [
  "paymentsdb",
  "reservationdetaileddb",
  "FullProductList",
  "chargesdb",
  "shift_activations",
];

function extractCleanPid(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const u = new URL(trimmed);
      return (u.searchParams.get("pid") || u.searchParams.get("hid") || trimmed).trim();
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

export async function GET(req: NextRequest) {
  const { store, health } = await readStore();
  const clientToken = req.nextUrl.searchParams.get("clientToken");
  const singlePropertyId = req.nextUrl.searchParams.get("propertyId");

  if (clientToken) {
    const grant = verifyClientPortalToken(clientToken);
    if (!grant) {
      return NextResponse.json(
        { error: "Invalid or expired client portal link." },
        { status: 403 }
      );
    }
    const matched = store.properties.find(
      (p) => p.id === grant.propertyId && p.enabled
    );
    if (!matched) {
      return NextResponse.json(
        { error: "This hotel portal is unavailable or disabled." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      properties: [toPublicProperty(matched)],
      health,
      syncBackend: isSyncBackendConfigured(),
      scoped: true,
    });
  }

  if (singlePropertyId) {
    if (!isAdminAuthorized(req)) {
      return NextResponse.json(
        { error: "Authentication required. Use your private hotel portal link or sign in as admin." },
        { status: 401 }
      );
    }
    const matched = store.properties.find(
      (p) => p.id === singlePropertyId && p.enabled
    );
    return NextResponse.json({
      properties: matched ? [toPublicProperty(matched)] : [],
      health,
      syncBackend: isSyncBackendConfigured(),
      scoped: true,
    });
  }

  if (!isAdminAuthorized(req)) {
    return NextResponse.json(
      { error: "Admin sign-in required." },
      { status: 401 }
    );
  }

  const enabledOnly = req.nextUrl.searchParams.get("enabledOnly") === "1";
  const list = enabledOnly
    ? store.properties.filter((p) => p.enabled)
    : store.properties;

  return NextResponse.json({
    properties: list.map((p) => toPublicProperty(p)),
    health,
    syncBackend: isSyncBackendConfigured(),
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json(
      { error: "Invalid or missing admin passcode" },
      { status: 401 }
    );
  }

  const body = (await req.json()) as Partial<PropertyConfig> & {
    password?: string;
    sealedToken?: string;
    regenerateSlug?: boolean;
  };

  if (!body.name?.trim() || !body.pid?.trim() || !body.username?.trim()) {
    return NextResponse.json(
      { error: "Property name, InnGenius PID, and username are required." },
      { status: 400 }
    );
  }

  const cleanPid = extractCleanPid(body.pid);
  const { store } = await readStore();
  const now = new Date().toISOString();
  const existingIdx = body.id
    ? store.properties.findIndex((p) => p.id === body.id)
    : -1;
  const existingFromStore = existingIdx >= 0 ? store.properties[existingIdx] : undefined;
  const existingFromSealed = body.sealedToken
    ? unsealJson<PropertyConfig>(body.sealedToken)
    : null;
  const existing = existingFromStore ?? existingFromSealed ?? undefined;

  const passwordEncrypted = body.password?.trim()
    ? encryptSecret(body.password.trim())
    : existing?.passwordEncrypted || "";

  if (!passwordEncrypted) {
    return NextResponse.json(
      { error: "Password is required for a new property." },
      { status: 400 }
    );
  }

  const sanitizeOverrides = (
    raw: Record<string, string> | undefined
  ): Record<string, string> => {
    const out: Record<string, string> = {};
    if (!raw || typeof raw !== "object") return out;
    for (const [k, v] of Object.entries(raw)) {
      const cleanK = k.trim();
      const cleanV = typeof v === "string" ? v.trim() : "";
      if (cleanK && cleanV) {
        out[cleanK] = cleanV;
      }
    }
    return out;
  };

  const targetId = existing?.id || body.id || `prop-${crypto.randomUUID().slice(0, 8)}`;
  const rawCandidateSlug = body.regenerateSlug
    ? generateRandomPortalSlug(body.code || body.name)
    : body.portalSlug?.trim()
      ? body.portalSlug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, "")
      : existing?.portalSlug || generateRandomPortalSlug(body.code || body.name);

  const duplicateSlug = store.properties.some(
    (p) =>
      p.id !== targetId &&
      (p.portalSlug || "").toLowerCase() === rawCandidateSlug.toLowerCase()
  );
  if (duplicateSlug) {
    return NextResponse.json(
      {
        error: `Short portal slug "${rawCandidateSlug}" is already used by another property.`,
      },
      { status: 409 }
    );
  }

  const nextProp: PropertyConfig = {
    id: targetId,
    name: body.name.trim(),
    code: (body.code?.trim() || body.name.trim().slice(0, 6)).toUpperCase(),
    pid: cleanPid,
    baseUrl:
      body.baseUrl?.trim() || "https://app.inngeniuspms.com/hoteldesk/db.jsp",
    username: body.username.trim(),
    passwordEncrypted,
    currency: body.currency?.trim() || "USD",
    timezone: body.timezone?.trim() || "Asia/Phnom_Penh",
    accentColor: body.accentColor?.trim() || "#0ea5e9",
    enabled: body.enabled !== false,
    enabledDatasets:
      Array.isArray(body.enabledDatasets) && body.enabledDatasets.length > 0
        ? body.enabledDatasets
        : ALL_DATASETS,
    notes: body.notes?.trim() || "",
    portalSlug: rawCandidateSlug,
    productSheetUrl:
      body.productSheetUrl !== undefined
        ? body.productSheetUrl.trim()
        : existing?.productSheetUrl || "",
    hiddenRoomTypes:
      body.hiddenRoomTypes !== undefined
        ? Array.from(
            new Set(
              body.hiddenRoomTypes
                .map((s) => String(s).trim())
                .filter(Boolean)
            )
          )
        : existing?.hiddenRoomTypes,
    textOverrides:
      body.textOverrides !== undefined
        ? sanitizeOverrides(body.textOverrides)
        : existing?.textOverrides || {},
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  const nextProperties = [...store.properties];
  if (existingIdx >= 0) {
    nextProperties[existingIdx] = nextProp;
  } else {
    nextProperties.push(nextProp);
  }

  const health = await writeStore({
    ...store,
    properties: nextProperties,
  });

  // Non-blocking push into optional Laravel + MySQL sync backend
  void pushPropertyToSyncBackend(nextProp);

  return NextResponse.json({
    property: toPublicProperty(nextProp, {
      includeSealed: !health.persistent,
      source:
        health.mode === "firestore"
          ? "firestore"
          : health.persistent
            ? "local"
            : "browser",
    }),
    health,
  });
}
