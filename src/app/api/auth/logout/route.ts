import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, isSecureRequest } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: isSecureRequest(req),
  });
  return res;
}
