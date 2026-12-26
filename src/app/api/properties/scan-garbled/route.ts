import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { unsealJson } from "@/lib/crypto";
import { scanPropertyGarbledText } from "@/lib/inngenius";
import { readStore } from "@/lib/storage";
import type { PropertyConfig } from "@/types/pms";

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json(
      { error: "Invalid or missing admin passcode" },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      propertyId?: string;
      sealedToken?: string;
    };

    const { store } = await readStore();
    let prop = body.propertyId
      ? store.properties.find((p) => p.id === body.propertyId)
      : undefined;

    if (!prop && body.sealedToken) {
      prop = unsealJson<PropertyConfig>(body.sealedToken) ?? undefined;
    }

    if (!prop) {
      return NextResponse.json({ error: "Property not found." }, { status: 404 });
    }

    const items = await scanPropertyGarbledText(prop);
    return NextResponse.json({ ok: true, items });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to scan PMS records",
      },
      { status: 502 }
    );
  }
}
