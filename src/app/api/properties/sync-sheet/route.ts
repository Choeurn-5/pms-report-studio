import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { unsealJson } from "@/lib/crypto";
import { fetchPropertyDataset } from "@/lib/inngenius";
import {
  getGoogleSheetsSetupInfo,
  syncMissingProductsToGoogleSheet,
} from "@/lib/product-sheet";
import { readStore } from "@/lib/storage";
import type { PropertyConfig } from "@/types/pms";

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  return NextResponse.json(getGoogleSheetsSetupInfo());
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      propertyId?: string;
      sealedToken?: string;
      sheetUrlOverride?: string;
    };

    const { store } = await readStore();
    let property: PropertyConfig | undefined = body.propertyId
      ? store.properties.find((p) => p.id === body.propertyId)
      : undefined;
    if (!property && body.sealedToken) {
      property = unsealJson<PropertyConfig>(body.sealedToken) ?? undefined;
    }

    if (!property) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const sheetUrl = (body.sheetUrlOverride ?? property.productSheetUrl ?? "").trim();
    if (!sheetUrl) {
      return NextResponse.json(
        { error: "Please set a Google Sheet URL for this property first." },
        { status: 400 }
      );
    }

    const catalogRes = await fetchPropertyDataset({
      property: { ...property, productSheetUrl: sheetUrl },
      dataset: "FullProductList",
      maxPages: 20,
      forceRefresh: true,
    });

    const result = await syncMissingProductsToGoogleSheet({
      propertyId: property.id,
      sheetUrl,
      catalogRows: catalogRes.rows,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Sheet sync failed",
      },
      { status: 500 }
    );
  }
}
