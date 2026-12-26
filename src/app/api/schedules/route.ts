import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { getDeliveryChannelStatus, readStore, writeStore } from "@/lib/storage";
import type {
  ReportSchedule,
  ScheduleChannel,
  ScheduleDateMode,
  ScheduleFrequency,
} from "@/types/pms";

const VALID_FREQ = new Set<ScheduleFrequency>(["daily", "weekly", "monthly"]);
const VALID_CH = new Set<ScheduleChannel>(["telegram", "email", "both"]);
const VALID_MODE = new Set<ScheduleDateMode>([
  "yesterday",
  "today",
  "last_7_days",
  "last_month",
  "this_month",
]);

function cleanList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(/[,;\n]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  const { store, health } = await readStore();
  return NextResponse.json({
    schedules: store.schedules ?? [],
    channels: getDeliveryChannelStatus(store.deliverySettings),
    health,
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }

  const body = (await req.json()) as Partial<ReportSchedule>;
  if (!body.name?.trim() || !body.propertyId?.trim() || !body.templateId?.trim()) {
    return NextResponse.json(
      { error: "Schedule name, property, and report template are required." },
      { status: 400 }
    );
  }

  const channel: ScheduleChannel =
    body.channel && VALID_CH.has(body.channel) ? body.channel : "telegram";
  const telegramChatIds = cleanList(body.telegramChatIds);
  const emailRecipients = cleanList(body.emailRecipients);

  if ((channel === "telegram" || channel === "both") && telegramChatIds.length === 0) {
    return NextResponse.json(
      { error: "Enter at least one Telegram Chat ID." },
      { status: 400 }
    );
  }
  if ((channel === "email" || channel === "both") && emailRecipients.length === 0) {
    return NextResponse.json(
      { error: "Enter at least one Email recipient." },
      { status: 400 }
    );
  }

  const frequency: ScheduleFrequency =
    body.frequency && VALID_FREQ.has(body.frequency) ? body.frequency : "daily";
  const dateRangeMode: ScheduleDateMode =
    body.dateRangeMode && VALID_MODE.has(body.dateRangeMode)
      ? body.dateRangeMode
      : frequency === "monthly"
        ? "last_month"
        : "yesterday";

  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((body.timeOfDay || "07:30").trim());
  const timeOfDay = timeMatch ? `${timeMatch[1]}:${timeMatch[2]}` : "07:30";

  const { store } = await readStore();
  const list = [...(store.schedules ?? [])];
  const existingIdx = body.id ? list.findIndex((s) => s.id === body.id) : -1;
  const existing = existingIdx >= 0 ? list[existingIdx] : undefined;
  const now = new Date().toISOString();

  const timingChanged =
    existing &&
    (existing.timeOfDay !== timeOfDay ||
      existing.frequency !== frequency ||
      existing.dateRangeMode !== dateRangeMode ||
      existing.dayOfWeek !==
        (frequency === "weekly"
          ? Math.max(0, Math.min(6, Number(body.dayOfWeek ?? 1)))
          : undefined) ||
      existing.dayOfMonth !==
        (frequency === "monthly"
          ? Math.max(1, Math.min(28, Number(body.dayOfMonth ?? 1)))
          : undefined));

  const nextSchedule: ReportSchedule = {
    id: existing?.id || body.id || `sched-${crypto.randomUUID().slice(0, 8)}`,
    name: body.name.trim(),
    propertyId: body.propertyId.trim(),
    templateId: body.templateId.trim(),
    enabled: body.enabled !== false,
    frequency,
    timeOfDay,
    dayOfWeek:
      frequency === "weekly"
        ? Math.max(0, Math.min(6, Number(body.dayOfWeek ?? 1)))
        : undefined,
    dayOfMonth:
      frequency === "monthly"
        ? Math.max(1, Math.min(28, Number(body.dayOfMonth ?? 1)))
        : undefined,
    timezone: body.timezone?.trim() || "Asia/Phnom_Penh",
    dateRangeMode,
    channel,
    telegramChatIds,
    emailRecipients,
    includePdf: body.includePdf !== false,
    includeLink: body.includeLink !== false,
    lastSentAt: existing?.lastSentAt,
    lastPeriodKey: timingChanged ? undefined : existing?.lastPeriodKey,
    lastStatus: existing?.lastStatus,
    lastError: existing?.lastError,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  if (existingIdx >= 0) {
    list[existingIdx] = nextSchedule;
  } else {
    list.unshift(nextSchedule);
  }

  const health = await writeStore({ ...store, schedules: list });
  return NextResponse.json({ schedule: nextSchedule, health });
}
