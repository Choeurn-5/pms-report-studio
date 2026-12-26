import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { readStore, writeStore } from "@/lib/storage";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  const { id } = await context.params;
  const { store } = await readStore();
  const nextSchedules = (store.schedules ?? []).filter((s) => s.id !== id);
  const health = await writeStore({ ...store, schedules: nextSchedules });
  return NextResponse.json({ ok: true, health });
}
