import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { unsealJson } from "@/lib/crypto";
import { scanPropertyRoomTypes } from "@/lib/inngenius";
import { readStore, toPublicProperty, writeStore } from "@/lib/storage";
import { pushHiddenRoomTypesToSyncBackend } from "@/lib/sync-client";
import type { PropertyConfig } from "@/types/pms";

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      propertyId?: string;
      sealedToken?: string;
      action?: "scan" | "save";
      hiddenRoomTypes?: string[];
    };

    const { store } = await readStore();
    const idx = body.propertyId
      ? store.properties.findIndex((p) => p.id === body.propertyId)
      : -1;
    let property: PropertyConfig | undefined =
      idx >= 0 ? store.properties[idx] : undefined;

    if (!property && body.sealedToken) {
      property = unsealJson<PropertyConfig>(body.sealedToken) ?? undefined;
    }

    if (!property) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    if (body.action === "save" && Array.isArray(body.hiddenRoomTypes)) {
      const cleaned = Array.from(
        new Set(body.hiddenRoomTypes.map((s) => String(s).trim()).filter(Boolean))
      );
      const updatedProp: PropertyConfig = {
        ...property,
        hiddenRoomTypes: cleaned,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) {
        const nextProps = [...store.properties];
        nextProps[idx] = updatedProp;
        await writeStore({ ...store, properties: nextProps });
      }
      await pushHiddenRoomTypesToSyncBackend(updatedProp.id, cleaned);
      return NextResponse.json({
        ok: true,
        property: toPublicProperty(updatedProp),
        hiddenRoomTypes: cleaned,
      });
    }

    const roomTypes = await scanPropertyRoomTypes(property);
    return NextResponse.json({
      ok: true,
      roomTypes,
      hiddenRoomTypes: property.hiddenRoomTypes,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to inspect room types",
      },
      { status: 500 }
    );
  }
}
