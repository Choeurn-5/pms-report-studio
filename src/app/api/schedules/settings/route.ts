import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { encryptSecret } from "@/lib/crypto";
import { getDeliveryChannelStatus, readStore, writeStore } from "@/lib/storage";
import type { DeliverySettings } from "@/types/pms";

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  const { store } = await readStore();
  return NextResponse.json({
    channels: getDeliveryChannelStatus(store.deliverySettings),
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }

  const body = (await req.json()) as {
    telegramBotToken?: string;
    clearTelegramToken?: boolean;
    smtpHost?: string;
    smtpPort?: number;
    smtpSecure?: boolean;
    smtpUser?: string;
    smtpPass?: string;
    clearSmtpPass?: boolean;
    smtpFrom?: string;
    cronSecret?: string;
  };

  const { store } = await readStore();
  const prev = store.deliverySettings ?? {};
  const next: DeliverySettings = {
    ...prev,
    updatedAt: new Date().toISOString(),
  };

  if (body.clearTelegramToken) {
    next.telegramBotTokenEncrypted = "";
  } else if (body.telegramBotToken?.trim()) {
    const token = body.telegramBotToken.trim();
    if (!/^\d{6,}:[A-Za-z0-9_-]{20,}$/.test(token)) {
      return NextResponse.json(
        {
          error:
            "That doesn't look like a valid Telegram Bot Token (expected format like 123456789:AAH...).",
        },
        { status: 400 }
      );
    }
    // Verify token live with Telegram getMe before saving
    try {
      const checkRes = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
        cache: "no-store",
      });
      const checkJson = (await checkRes.json()) as {
        ok?: boolean;
        description?: string;
        result?: { username?: string; first_name?: string };
      };
      if (!checkJson.ok) {
        return NextResponse.json(
          {
            error: `Telegram rejected this Bot Token: ${checkJson.description || "Unauthorized"}`,
          },
          { status: 400 }
        );
      }
      next.telegramBotTokenEncrypted = encryptSecret(token);
      await writeStore({ ...store, deliverySettings: next });
      return NextResponse.json({
        ok: true,
        botUsername: checkJson.result?.username,
        botName: checkJson.result?.first_name,
        channels: getDeliveryChannelStatus(next),
      });
    } catch (err) {
      return NextResponse.json(
        {
          error: `Could not reach Telegram to verify token: ${err instanceof Error ? err.message : "Network error"}`,
        },
        { status: 502 }
      );
    }
  }

  if (body.smtpHost !== undefined) next.smtpHost = body.smtpHost.trim();
  if (body.smtpPort !== undefined && Number(body.smtpPort) > 0) {
    next.smtpPort = Number(body.smtpPort);
  }
  if (body.smtpSecure !== undefined) next.smtpSecure = Boolean(body.smtpSecure);
  if (body.smtpUser !== undefined) next.smtpUser = body.smtpUser.trim();
  if (body.smtpFrom !== undefined) next.smtpFrom = body.smtpFrom.trim();
  if (body.clearSmtpPass) {
    next.smtpPassEncrypted = "";
  } else if (body.smtpPass) {
    next.smtpPassEncrypted = encryptSecret(body.smtpPass);
  }
  if (body.cronSecret?.trim()) {
    next.cronSecretEncrypted = encryptSecret(body.cronSecret.trim());
  }

  await writeStore({ ...store, deliverySettings: next });
  return NextResponse.json({
    ok: true,
    channels: getDeliveryChannelStatus(next),
  });
}
