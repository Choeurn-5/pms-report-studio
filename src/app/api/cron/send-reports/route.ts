import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import {
  executeScheduleDelivery,
  isScheduleDueNow,
} from "@/lib/report-delivery";
import { readStore, resolveDeliveryConfig } from "@/lib/storage";

function isCronAuthorized(req: NextRequest, storedCronSecret?: string): boolean {
  const secret = (storedCronSecret || process.env.CRON_SECRET || "").trim();
  if (secret) {
    const authHeader = req.headers.get("authorization") || "";
    const provided =
      authHeader.replace(/^Bearer\s+/i, "").trim() ||
      req.headers.get("x-cron-secret") ||
      req.nextUrl.searchParams.get("secret") ||
      "";
    if (provided === secret) return true;
  }
  return isAdminAuthorized(req);
}

async function runDueSchedules(req: NextRequest) {
  const { store } = await readStore();
  const { cronSecret } = resolveDeliveryConfig(store.deliverySettings);
  if (!isCronAuthorized(req, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized cron call." }, { status: 401 });
  }
  const allSchedules = store.schedules ?? [];
  const forceAll = req.nextUrl.searchParams.get("force") === "1";
  const now = new Date();
  const due = forceAll
    ? allSchedules.filter((s) => s.enabled)
    : allSchedules.filter((s) => isScheduleDueNow(s, now));

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : `${req.nextUrl.protocol}//${req.nextUrl.host}`);

  const results = [];
  for (const sched of due) {
    const r = await executeScheduleDelivery(sched, {
      baseUrl: origin,
      persistStatus: true,
    });
    results.push({ name: sched.name, ...r });
  }

  return NextResponse.json({
    ok: true,
    checkedAt: now.toISOString(),
    totalSchedules: allSchedules.length,
    dueCount: due.length,
    results,
  });
}

export async function GET(req: NextRequest) {
  return runDueSchedules(req);
}

export async function POST(req: NextRequest) {
  return runDueSchedules(req);
}
