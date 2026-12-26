import { sealJson, unsealJson } from "@/lib/crypto";

export interface ClientPortalGrant {
  kind: "client-portal-v1";
  propertyId: string;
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
