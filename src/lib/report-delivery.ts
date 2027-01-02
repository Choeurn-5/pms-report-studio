import nodemailer from "nodemailer";
import { getEffectivePortalSlug } from "@/lib/client-access";
import { fetchPropertyDataset } from "@/lib/inngenius";
import {
  buildServerReportPackage,
  resolveScheduleDateRange,
} from "@/lib/server-report-pdf";
import { readStore, resolveDeliveryConfig, writeStore } from "@/lib/storage";
import type { ReportSchedule } from "@/types/pms";

export interface TelegramChatInfo {
  id: string;
  title: string;
  type: string;
  username?: string;
}

export async function findRecentTelegramChats(): Promise<{
  ok: boolean;
  chats: TelegramChatInfo[];
  error?: string;
}> {
  const { store } = await readStore();
  const { telegramBotToken: token } = resolveDeliveryConfig(store.deliverySettings);
  if (!token) {
    return {
      ok: false,
      chats: [],
      error:
        "No Telegram Bot Token saved yet. Click 'Configure Bot Token' above, paste your token from @BotFather, and click Save & Verify.",
    };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
      cache: "no-store",
    });
    const data = (await res.json()) as {
      ok?: boolean;
      description?: string;
      result?: Array<{
        message?: {
          chat?: {
            id?: number;
            title?: string;
            first_name?: string;
            last_name?: string;
            username?: string;
            type?: string;
          };
        };
        my_chat_member?: {
          chat?: {
            id?: number;
            title?: string;
            first_name?: string;
            type?: string;
          };
        };
      }>;
    };
    if (!data.ok) {
      return {
        ok: false,
        chats: [],
        error: data.description || "Telegram API error.",
      };
    }

    const seen = new Map<string, TelegramChatInfo>();
    for (const upd of data.result ?? []) {
      const chat = upd.message?.chat || upd.my_chat_member?.chat;
      if (!chat || chat.id === undefined) continue;
      const id = String(chat.id);
      if (seen.has(id)) continue;
      const title =
        chat.title ||
        [chat.first_name, "last_name" in chat ? chat.last_name : ""]
          .filter(Boolean)
          .join(" ") ||
        `Chat ${id}`;
      seen.set(id, {
        id,
        title,
        type: chat.type || "private",
        username:
          "username" in chat && typeof chat.username === "string"
            ? chat.username
            : undefined,
      });
    }
    return { ok: true, chats: Array.from(seen.values()) };
  } catch (err) {
    return {
      ok: false,
      chats: [],
      error: err instanceof Error ? err.message : "Failed to reach Telegram API.",
    };
  }
}

export async function sendTelegramReport(input: {
  chatIds: string[];
  summaryText: string;
  pdfBuffer?: Buffer;
  pdfFilename?: string;
  portalUrl?: string;
}): Promise<{ sent: number; failed: string[] }> {
  const { store } = await readStore();
  const { telegramBotToken: token } = resolveDeliveryConfig(store.deliverySettings);
  if (!token) {
    return {
      sent: 0,
      failed: [
        "No Telegram Bot Token configured. Click 'Configure Bot Token' in Auto Send settings.",
      ],
    };
  }

  let sent = 0;
  const failed: string[] = [];

  for (const rawId of input.chatIds) {
    const chatId = rawId.trim();
    if (!chatId) continue;
    try {
      const isPublicHttpsUrl =
        Boolean(input.portalUrl) &&
        /^https:\/\/(?!localhost\b|127\.0\.0\.1\b)/i.test(input.portalUrl || "");
      const replyMarkup = isPublicHttpsUrl
        ? JSON.stringify({
            inline_keyboard: [[{ text: "📊 Open Live Report", url: input.portalUrl }]],
          })
        : undefined;

      if (input.pdfBuffer && input.pdfFilename) {
        const form = new FormData();
        form.append("chat_id", chatId);
        form.append("caption", input.summaryText.slice(0, 1020));
        if (replyMarkup) form.append("reply_markup", replyMarkup);
        const bytes = new Uint8Array(input.pdfBuffer);
        form.append(
          "document",
          new Blob([bytes], { type: "application/pdf" }),
          input.pdfFilename
        );

        const res = await fetch(
          `https://api.telegram.org/bot${token}/sendDocument`,
          { method: "POST", body: form }
        );
        const json = (await res.json()) as { ok?: boolean; description?: string };
        if (!json.ok) {
          failed.push(`Telegram ${chatId}: ${json.description || "sendDocument failed"}`);
        } else {
          sent += 1;
        }
      } else {
        const payload: Record<string, unknown> = {
          chat_id: chatId,
          text: input.summaryText,
        };
        if (replyMarkup) payload.reply_markup = JSON.parse(replyMarkup);
        const res = await fetch(
          `https://api.telegram.org/bot${token}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const json = (await res.json()) as { ok?: boolean; description?: string };
        if (!json.ok) {
          failed.push(`Telegram ${chatId}: ${json.description || "sendMessage failed"}`);
        } else {
          sent += 1;
        }
      }
    } catch (err) {
      failed.push(
        `Telegram ${chatId}: ${err instanceof Error ? err.message : "Network error"}`
      );
    }
  }

  return { sent, failed };
}

export async function sendEmailReport(input: {
  recipients: string[];
  subject: string;
  summaryText: string;
  summaryHtml: string;
  pdfBuffer?: Buffer;
  pdfFilename?: string;
}): Promise<{ sent: number; failed: string[] }> {
  const { store } = await readStore();
  const {
    smtpHost: host,
    smtpPort: port,
    smtpSecure: secure,
    smtpUser: user,
    smtpPass: pass,
    smtpFrom: from,
  } = resolveDeliveryConfig(store.deliverySettings);

  if (!host || !user || !pass) {
    return {
      sent: 0,
      failed: [
        "SMTP is not configured. Click 'Configure SMTP' in Auto Send settings.",
      ],
    };
  }

  const validRecipients = input.recipients.map((e) => e.trim()).filter(Boolean);
  if (validRecipients.length === 0) {
    return { sent: 0, failed: ["No email recipients provided."] };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: from || user,
      to: validRecipients.join(", "),
      subject: input.subject,
      text: input.summaryText,
      html: input.summaryHtml,
      attachments:
        input.pdfBuffer && input.pdfFilename
          ? [
              {
                filename: input.pdfFilename,
                content: input.pdfBuffer,
                contentType: "application/pdf",
              },
            ]
          : undefined,
    });

    return { sent: validRecipients.length, failed: [] };
  } catch (err) {
    return {
      sent: 0,
      failed: [`SMTP: ${err instanceof Error ? err.message : "Failed to send email"}`],
    };
  }
}

export interface DeliveryResult {
  ok: boolean;
  scheduleId: string;
  periodKey: string;
  telegram?: { sent: number; failed: string[] };
  email?: { sent: number; failed: string[] };
  errors: string[];
}

export async function executeScheduleDelivery(
  schedule: ReportSchedule,
  options?: { baseUrl?: string; persistStatus?: boolean; isTestRun?: boolean }
): Promise<DeliveryResult> {
  const { store } = await readStore();
  const property = store.properties.find((p) => p.id === schedule.propertyId);
  const template = store.templates.find((t) => t.id === schedule.templateId);

  if (!property) {
    return {
      ok: false,
      scheduleId: schedule.id,
      periodKey: "",
      errors: [`Property not found (${schedule.propertyId}).`],
    };
  }
  if (!template) {
    return {
      ok: false,
      scheduleId: schedule.id,
      periodKey: "",
      errors: [`Template not found (${schedule.templateId}).`],
    };
  }

  const tz = schedule.timezone || property.timezone || "Asia/Phnom_Penh";
  const range = resolveScheduleDateRange(schedule.dateRangeMode, tz);
  const origin =
    options?.baseUrl ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

  const portalUrl = schedule.includeLink
    ? `${origin.replace(/\/$/, "")}/p/${encodeURIComponent(
        getEffectivePortalSlug(property)
      )}?report=${encodeURIComponent(template.id)}`
    : undefined;

  const queryResult = await fetchPropertyDataset({
    property,
    dataset: template.dataset,
    startDate: range.startDate,
    endDate: range.endDate,
    dateField: template.dateField,
    maxPages: range.startDate ? 48 : 12,
    forceRefresh: true,
  });

  const pkg = buildServerReportPackage({
    property,
    template,
    rows: queryResult.rows,
    startDate: range.startDate,
    endDate: range.endDate,
    dateRangeLabel: range.label,
    portalUrl,
  });

  const errors: string[] = [];
  let telegramResult: { sent: number; failed: string[] } | undefined;
  let emailResult: { sent: number; failed: string[] } | undefined;

  if (schedule.channel === "telegram" || schedule.channel === "both") {
    telegramResult = await sendTelegramReport({
      chatIds: schedule.telegramChatIds,
      summaryText: pkg.summaryText,
      pdfBuffer: schedule.includePdf ? pkg.pdfBuffer : undefined,
      pdfFilename: schedule.includePdf ? pkg.pdfFilename : undefined,
      portalUrl,
    });
    errors.push(...telegramResult.failed);
  }

  if (schedule.channel === "email" || schedule.channel === "both") {
    emailResult = await sendEmailReport({
      recipients: schedule.emailRecipients,
      subject: `[${property.code}] ${template.name} — ${range.label}`,
      summaryText: pkg.summaryText,
      summaryHtml: pkg.summaryHtml,
      pdfBuffer: schedule.includePdf ? pkg.pdfBuffer : undefined,
      pdfFilename: schedule.includePdf ? pkg.pdfFilename : undefined,
    });
    errors.push(...emailResult.failed);
  }

  const totalSent = (telegramResult?.sent ?? 0) + (emailResult?.sent ?? 0);
  const ok = totalSent > 0 && errors.length === 0;
  const status: ReportSchedule["lastStatus"] =
    totalSent > 0 && errors.length === 0
      ? "success"
      : totalSent > 0
        ? "partial"
        : "error";

  if (options?.persistStatus !== false) {
    const fresh = await readStore();
    const list = fresh.store.schedules ?? [];
    const idx = list.findIndex((s) => s.id === schedule.id);
    if (idx >= 0) {
      const nextList = [...list];
      nextList[idx] = {
        ...nextList[idx],
        lastSentAt: new Date().toISOString(),
        lastPeriodKey:
          !options?.isTestRun && (status === "success" || status === "partial")
            ? range.periodKey
            : nextList[idx].lastPeriodKey,
        lastStatus: status,
        lastError: errors.length > 0 ? errors.join(" | ") : undefined,
        updatedAt: new Date().toISOString(),
      };
      await writeStore({ ...fresh.store, schedules: nextList });
    }
  }

  return {
    ok,
    scheduleId: schedule.id,
    periodKey: range.periodKey,
    telegram: telegramResult,
    email: emailResult,
    errors,
  };
}

export function isScheduleDueNow(schedule: ReportSchedule, now = new Date()): boolean {
  if (!schedule.enabled) return false;
  const tz = schedule.timezone || "Asia/Phnom_Penh";
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  });
  const parts = fmt.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const hh = Number(get("hour"));
  const mm = Number(get("minute"));
  const dayNum = Number(get("day"));
  const weekdayMap: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };
  const dow = weekdayMap[get("weekday")] ?? 0;

  const [targetH, targetM] = (schedule.timeOfDay || "07:30")
    .split(":")
    .map((n) => Number(n));
  const nowMinutes = hh * 60 + mm;
  const targetMinutes = (targetH || 0) * 60 + (targetM || 0);

  // Trigger within a 30-minute window after scheduled time (and prevent duplicates via lastPeriodKey)
  if (nowMinutes < targetMinutes || nowMinutes > targetMinutes + 30) {
    return false;
  }

  if (schedule.frequency === "weekly" && Number(schedule.dayOfWeek ?? 1) !== dow) {
    return false;
  }
  if (schedule.frequency === "monthly" && Number(schedule.dayOfMonth ?? 1) !== dayNum) {
    return false;
  }

  const range = resolveScheduleDateRange(schedule.dateRangeMode, tz);
  if (schedule.lastPeriodKey === range.periodKey) {
    return false;
  }

  return true;
}
