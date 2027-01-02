import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { verifyClientPortalToken } from "@/lib/client-access";
import { unsealJson } from "@/lib/crypto";
import {
  COMBINED_DATASET_REQUIREMENTS,
  DATASET_DEFINITIONS,
  isCombinedDataset,
} from "@/lib/datasets";
import { fetchPropertyDataset } from "@/lib/inngenius";
import { readStore } from "@/lib/storage";
import type { DatasetKey, PropertyConfig } from "@/types/pms";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      propertyId?: string;
      clientToken?: string;
      sealedProperty?: string;
      dataset?: DatasetKey;
      startDate?: string;
      endDate?: string;
      dateField?: string;
      maxPages?: number;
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
      !body.dataset ||
      !(body.dataset in DATASET_DEFINITIONS)
    ) {
      return NextResponse.json(
        { error: "propertyId (or client/sealed token) and valid dataset are required." },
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
    if (property.enabledDatasets.length > 0) {
      if (isCombinedDataset(body.dataset)) {
        const required = COMBINED_DATASET_REQUIREMENTS[body.dataset];
        const missing = required.filter(
          (reqKey) => !property.enabledDatasets.includes(reqKey)
        );
        if (missing.length > 0) {
          return NextResponse.json(
            {
              error: `Combined dataset "${body.dataset}" requires endpoints: ${missing.join(", ")}.`,
            },
            { status: 403 }
          );
        }
      } else if (!property.enabledDatasets.includes(body.dataset)) {
        return NextResponse.json(
          { error: `Dataset "${body.dataset}" is disabled for this property.` },
          { status: 403 }
        );
      }
    }

    const result = await fetchPropertyDataset({
      property,
      dataset: body.dataset,
      startDate: body.dataset === "FullProductList" ? undefined : body.startDate || undefined,
      endDate: body.dataset === "FullProductList" ? undefined : body.endDate || undefined,
      dateField: body.dateField || undefined,
      maxPages:
        body.dataset === "FullProductList"
          ? Math.max(body.maxPages ?? 12, 20)
          : body.startDate
            ? Math.max(body.maxPages ?? 12, 48)
            : body.maxPages ?? 12,
      forceRefresh: Boolean(body.forceRefresh),
    });

    return NextResponse.json({
      ok: true,
      property: {
        id: property.id,
        name: property.name,
        code: property.code,
        currency: property.currency,
        timezone: property.timezone,
      },
      dataset: body.dataset,
      ...result,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to query InnGenius PMS";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
