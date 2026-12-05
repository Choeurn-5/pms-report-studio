import { NextRequest } from "next/server";

export function isAdminAuthorized(req: NextRequest): boolean {
  const required = process.env.ADMIN_PASSWORD;
  if (!required) return true;
  const provided = req.headers.get("x-admin-password") || "";
  return provided === required;
}
