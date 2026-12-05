import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { decryptSecret } from "@/lib/crypto";
import { testInnGeniusConnection } from "@/lib/inngenius";
import { readStore } from "@/lib/storage";

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Invalid or missing admin passcode" }, { status: 401 });
  }

  const body = (await req.json()) as {
    propertyId?: string;
    baseUrl?: string;
    pid?: string;
    username?: string;
    password?: string;
  };

  let baseUrl = body.baseUrl || "https://app.inngeniuspms.com/hoteldesk/db.jsp";
  let pid = body.pid || "";
  if (pid.trim().startsWith("http://") || pid.trim().startsWith("https://")) {
    try {
      const u = new URL(pid.trim());
      pid = (u.searchParams.get("pid") || u.searchParams.get("hid") || pid).trim();
    } catch {
      pid = pid.trim();
    }
  }
  let username = body.username || "";
  let password = body.password || "";

  if (body.propertyId) {
    const { store } = await readStore();
    const found = store.properties.find((p) => p.id === body.propertyId);
    if (!found) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }
    baseUrl = body.baseUrl || found.baseUrl;
    pid = body.pid || found.pid;
    username = body.username || found.username;
    password = password || decryptSecret(found.passwordEncrypted);
  }

  if (!pid || !username || !password) {
    return NextResponse.json(
      { ok: false, latencyMs: 0, sampleCount: 0, error: "Missing PID, username, or password" },
      { status: 400 }
    );
  }

  const result = await testInnGeniusConnection({
    baseUrl,
    pid,
    username,
    password,
  });

  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
