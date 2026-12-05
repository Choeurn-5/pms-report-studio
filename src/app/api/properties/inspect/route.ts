import { NextRequest, NextResponse } from "next/server";
import { unsealJson } from "@/lib/crypto";
import { toPublicProperty } from "@/lib/storage";
import type { PropertyConfig } from "@/types/pms";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { sealedToken?: string };
    const prop = unsealJson<PropertyConfig>(body.sealedToken);
    if (!prop || !prop.pid || !prop.username || !prop.passwordEncrypted) {
      return NextResponse.json(
        { error: "Invalid or expired property share token." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      property: toPublicProperty(prop, {
        includeSealed: true,
        source: "browser",
      }),
    });
  } catch {
    return NextResponse.json(
      { error: "Could not inspect property token." },
      { status: 400 }
    );
  }
}
