import crypto from "crypto";
import { sealJson, unsealJson } from "@/lib/crypto";

export interface ClientPortalGrant {
  kind: "client-portal-v1";
  propertyId: string;
}

function getSlugHmacSecret(): string {
  return (
    process.env.STUDIO_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "report-studio-local-dev-key-change-in-vercel"
  );
}

export function sanitizeSlugPrefix(codeOrName: string | undefined): string {
  const clean = (codeOrName || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 8);
  return clean || "hotel";
}

function toBase36Suffix(buf: Buffer, length = 6): string {
  const chars = "0123456789abcdefghjkmnpqrstuvwxyz"; // unambiguous short alphabet
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[buf[i % buf.length] % chars.length];
  }
  return out;
}

/**
 * Generates a fresh random unguessable short slug like "rvt-8k3m9x".
 */
export function generateRandomPortalSlug(codeOrName: string | undefined): string {
  const prefix = sanitizeSlugPrefix(codeOrName);
  const rand = toBase36Suffix(crypto.randomBytes(6), 6);
  return `${prefix}-${rand}`;
}

/**
 * Computes a deterministic HMAC-derived short slug when a property doesn't
 * yet have an explicit portalSlug saved (e.g. env-only or legacy docs).
 */
export function getEffectivePortalSlug(prop: {
  id: string;
  code?: string;
  name?: string;
  portalSlug?: string;
}): string {
  const existing = (prop.portalSlug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "");
  if (existing.length >= 4) return existing;

  const prefix = sanitizeSlugPrefix(prop.code || prop.name);
  const digest = crypto
    .createHmac("sha256", getSlugHmacSecret())
    .update(`portal-slug-v1:${prop.id}`)
    .digest();
  return `${prefix}-${toBase36Suffix(digest, 6)}`;
}

export function createClientPortalToken(propertyId: string): string {
  if (!propertyId.trim()) return "";
  return sealJson<ClientPortalGrant>({
    kind: "client-portal-v1",
    propertyId: propertyId.trim(),
  });
}

export function verifyClientPortalToken(
  token: string | null | undefined
): ClientPortalGrant | null {
  if (!token) return null;
  const parsed = unsealJson<ClientPortalGrant>(token.trim());
  if (
    !parsed ||
    parsed.kind !== "client-portal-v1" ||
    typeof parsed.propertyId !== "string" ||
    !parsed.propertyId.trim()
  ) {
    return null;
  }
  return {
    kind: "client-portal-v1",
    propertyId: parsed.propertyId.trim(),
  };
}
