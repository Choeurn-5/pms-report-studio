import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { readStore, writeStore } from "@/lib/storage";
import { deletePropertyFromSyncBackend } from "@/lib/sync-client";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Invalid or missing admin passcode" }, { status: 401 });
  }

  const { id } = await context.params;
  const { store } = await readStore();
  const filtered = store.properties.filter((p) => p.id !== id);
  const health = await writeStore({ ...store, properties: filtered });
  void deletePropertyFromSyncBackend(id);

  return NextResponse.json({ ok: true, health });
}
