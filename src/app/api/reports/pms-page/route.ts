import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { verifyClientPortalToken } from "@/lib/client-access";
import { unsealJson } from "@/lib/crypto";
import { RAW_DATASET_KEYS } from "@/lib/datasets";
import { fetchRawPmsPages } from "@/lib/inngenius";
import { readStore } from "@/lib/storage";
import type { PropertyConfig, RawDatasetKey } from "@/types/pms";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      propertyId?: string;
      clientToken?: string;
      sealedProperty?: string;
      meta?: RawDatasetKey;
      startPage?: number;
      pageCount?: number;
      mode?: "raw" | "normalized";
      forceRefresh?: boolean;
    };

    let resolvedPropertyId = body.propertyId;
    if (body.clientToken) {
      const grant = verifyClientPortalToken(body.clientToken);
      if (!grant) {
        return NextResponse.json(
          { error: "Invalid or expired client portal token." },
          { status: 403 }
        );
      }
      if (resolvedPropertyId && resolvedPropertyId !== grant.propertyId) {
        return NextResponse.json(
          { error: "Access denied: client link is locked to a single hotel." },
          { status: 403 }
        );
      }
      resolvedPropertyId = grant.propertyId;
    } else if (!body.sealedProperty && !isAdminAuthorized(req)) {
      return NextResponse.json(
        { error: "Admin sign-in or valid client portal link required." },
        { status: 401 }
      );
    }

    if (
      (!resolvedPropertyId && !body.sealedProperty) ||
      !body.meta ||
      !RAW_DATASET_KEYS.includes(body.meta)
    ) {
      return NextResponse.json(
        { error: "propertyId (or token) and valid InnGenius meta table are required." },
        { status: 400 }
      );
    }

    const { store } = await readStore();
    let property: PropertyConfig | undefined = resolvedPropertyId
      ? store.properties.find((p) => p.id === resolvedPropertyId)
      : undefined;

    if (!property && body.sealedProperty) {
      property = unsealJson<PropertyConfig>(body.sealedProperty) ?? undefined;
    }

    if (!property) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }
    if (!property.enabled) {
      return NextResponse.json(
        { error: "This property is currently disabled." },
        { status: 403 }
      );
    }
    if (
      property.enabledDatasets.length > 0 &&
      !property.enabledDatasets.includes(body.meta)
    ) {
      return NextResponse.json(
        { error: `Dataset "${body.meta}" is disabled for this property.` },
        { status: 403 }
      );
    }

    const chunk = await fetchRawPmsPages({
      property,
      meta: body.meta,
      startPage: Number(body.startPage ?? 0),
      pageCount: Number(body.pageCount ?? 3),
      mode: body.mode === "raw" ? "raw" : "normalized",
      forceRefresh: Boolean(body.forceRefresh),
    });

    return NextResponse.json({ ok: true, ...chunk });
  } catch (err) {
    console.error("POST /api/reports/pms-page error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to fetch InnGenius PMS page chunk.",
      },
      { status: 500 }
    );
  }
}
