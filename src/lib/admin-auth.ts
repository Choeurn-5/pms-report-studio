import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { sealJson, unsealJson } from "@/lib/crypto";

export const ADMIN_SESSION_COOKIE = "studio_admin_session";
export const ADMIN_SESSION_MAX_AGE_DEFAULT = 60 * 60 * 24; // 1 day
export const ADMIN_SESSION_MAX_AGE_REMEMBER = 60 * 60 * 24 * 7; // 7 days

export interface AdminSessionPayload {
  kind: "admin-session-v1";
  email: string;
  iat: number;
  exp: number;
}

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function safeEqualString(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

export function getConfiguredAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
}

export function getConfiguredAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || "";
}

export function isAdminAuthConfigured(): boolean {
  return Boolean(getConfiguredAdminEmail() && getConfiguredAdminPassword());
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const expectedEmail = getConfiguredAdminEmail();
  const expectedPassword = getConfiguredAdminPassword();
  if (!expectedEmail || !expectedPassword) return false;
  const emailOk = safeEqualString(email.trim().toLowerCase(), expectedEmail);
  const passOk = safeEqualString(password, expectedPassword);
  return emailOk && passOk;
}

export function createAdminSessionToken(
  email: string,
  remember = false
): { token: string; maxAge: number; expiresAt: number } {
  const now = Date.now();
  const maxAge = remember
    ? ADMIN_SESSION_MAX_AGE_REMEMBER
    : ADMIN_SESSION_MAX_AGE_DEFAULT;
  const exp = now + maxAge * 1000;
  const token = sealJson<AdminSessionPayload>({
    kind: "admin-session-v1",
    email: email.trim().toLowerCase(),
    iat: now,
    exp,
  });
  return { token, maxAge, expiresAt: exp };
}

export function verifyAdminSessionToken(
  token: string | null | undefined
): AdminSessionPayload | null {
  if (!token) return null;
  const payload = unsealJson<AdminSessionPayload>(token.trim());
  if (
    !payload ||
    payload.kind !== "admin-session-v1" ||
    typeof payload.email !== "string" ||
    typeof payload.exp !== "number"
  ) {
    return null;
  }
  if (payload.exp <= Date.now()) {
    return null;
  }
  const expectedEmail = getConfiguredAdminEmail();
  if (expectedEmail && !safeEqualString(payload.email.toLowerCase(), expectedEmail)) {
    return null;
  }
  return payload;
}

export function isSecureRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) {
    return proto.split(",")[0].trim().toLowerCase() === "https";
  }
  return req.nextUrl.protocol === "https:";
}

export function isAdminAuthorized(req: NextRequest): boolean {
  // 1. Primary: HttpOnly encrypted session cookie
  const cookieToken = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (verifyAdminSessionToken(cookieToken)) {
    return true;
  }

  // 2. Fallback: explicit admin password header for scripted API clients
  const required = getConfiguredAdminPassword();
  if (!required) return false;
  const provided = req.headers.get("x-admin-password") || "";
  if (!provided) return false;
  return safeEqualString(provided, required);
}

export async function getServerAdminSession(): Promise<AdminSessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token);
}

export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/login")) {
    return "/";
  }
  return trimmed;
}
