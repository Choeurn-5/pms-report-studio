import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { readStore, toPublicProperty, writeStore } from "@/lib/storage";
import type { PropertyConfig, ReportTemplate } from "@/types/pms";

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Invalid or missing admin passcode" }, { status: 401 });
  }
  const { store, health } = await readStore();
  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    health,
    properties: store.properties.map((p) => toPublicProperty(p)),
    templates: store.templates,
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Invalid or missing admin passcode" }, { status: 401 });
  }
  const body = (await req.json()) as {
    templates?: ReportTemplate[];
    properties?: PropertyConfig[];
  };
  const { store } = await readStore();

  const nextTemplates = Array.isArray(body.templates)
    ? body.templates
    : store.templates;

  // Keep encrypted passwords from existing properties if omitted in import
  const nextProperties = Array.isArray(body.properties)
    ? body.properties.map((incoming) => {
        const existing = store.properties.find((p) => p.id === incoming.id);
        return {
          ...incoming,
          passwordEncrypted:
            incoming.passwordEncrypted || existing?.passwordEncrypted || "",
        };
      })
    : store.properties;

  const health = await writeStore({
    properties: nextProperties,
    templates: nextTemplates,
  });

  return NextResponse.json({
    ok: true,
    health,
    propertyCount: nextProperties.length,
    templateCount: nextTemplates.length,
  });
}
