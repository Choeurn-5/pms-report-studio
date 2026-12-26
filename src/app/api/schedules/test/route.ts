import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { executeScheduleDelivery } from "@/lib/report-delivery";
import { readStore } from "@/lib/storage";
import type { ReportSchedule } from "@/types/pms";

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      scheduleId?: string;
      schedule?: Partial<ReportSchedule>;
    };

    const { store } = await readStore();
    let target: ReportSchedule | undefined;
    let persistStatus = false;

    if (body.scheduleId) {
      target = (store.schedules ?? []).find((s) => s.id === body.scheduleId);
      persistStatus = true;
    } else if (body.schedule?.propertyId && body.schedule?.templateId) {
      const now = new Date().toISOString();
      target = {
        id: body.schedule.id || "test-run",
        name: body.schedule.name || "Test Report",
        propertyId: body.schedule.propertyId,
        templateId: body.schedule.templateId,
        enabled: true,
        frequency: body.schedule.frequency || "daily",
        timeOfDay: body.schedule.timeOfDay || "07:30",
        timezone: body.schedule.timezone || "Asia/Phnom_Penh",
        dateRangeMode: body.schedule.dateRangeMode || "today",
        channel: body.schedule.channel || "both",
        telegramChatIds: body.schedule.telegramChatIds || [],
        emailRecipients: body.schedule.emailRecipients || [],
        includePdf: body.schedule.includePdf !== false,
        includeLink: body.schedule.includeLink !== false,
        createdAt: now,
        updatedAt: now,
      };
    }

    if (!target) {
      return NextResponse.json(
        { error: "Schedule not found." },
        { status: 404 }
      );
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      `${req.nextUrl.protocol}//${req.nextUrl.host}`;

    const result = await executeScheduleDelivery(target, {
      baseUrl: origin,
      persistStatus,
      isTestRun: true,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 207 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        errors: [err instanceof Error ? err.message : "Test delivery failed."],
      },
      { status: 500 }
    );
  }
}
