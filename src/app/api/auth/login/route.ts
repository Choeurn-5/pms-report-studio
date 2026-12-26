import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  isAdminAuthConfigured,
  isSecureRequest,
  sanitizeNextPath,
  verifyAdminCredentials,
} from "@/lib/admin-auth";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;

const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientKey(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "local";
}

function checkRateLimit(key: string): { allowed: boolean; retrySeconds: number } {
  const entry = failedAttempts.get(key);
  const now = Date.now();
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, retrySeconds: 0 };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return {
      allowed: false,
      retrySeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retrySeconds: 0 };
}

function recordFailure(key: string) {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    failedAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          "Admin login is not configured on this server. Set ADMIN_EMAIL and ADMIN_PASSWORD in environment variables.",
      },
      { status: 503 }
    );
  }

  const clientKey = getClientKey(req);
  const limit = checkRateLimit(clientKey);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed attempts. Try again in ${limit.retrySeconds} seconds.`,
      },
      { status: 429 }
    );
  }

  let body: {
    email?: string;
    password?: string;
    remember?: boolean;
    next?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email = (body.email || "").trim();
  const password = body.password || "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Please enter both email and password." },
      { status: 400 }
    );
  }

  if (!verifyAdminCredentials(email, password)) {
    recordFailure(clientKey);
    await new Promise((r) => setTimeout(r, 350));
    return NextResponse.json(
      { error: "Invalid admin email or password." },
      { status: 401 }
    );
  }

  failedAttempts.delete(clientKey);

  const { token, maxAge } = createAdminSessionToken(email, Boolean(body.remember));
  const redirectTo = sanitizeNextPath(body.next);

  const res = NextResponse.json({
    ok: true,
    email: email.toLowerCase(),
    redirectTo,
  });

  res.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge,
    secure: isSecureRequest(req),
  });

  return res;
}
