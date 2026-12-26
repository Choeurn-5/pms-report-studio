import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { findRecentTelegramChats } from "@/lib/report-delivery";

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  const result = await findRecentTelegramChats();
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
