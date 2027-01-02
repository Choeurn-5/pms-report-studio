import type { DatePreset } from "@/types/pms";

/**
 * Location-agnostic YYYY-MM-DD plain calendar date helpers.
 * Avoids legacy Date UTC-midnight drift across time zones.
 */

export interface PlainYmd {
  year: number;
  month: number;
  day: number;
}

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})/;

export function extractYmd(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = YMD_RE.exec(trimmed);
  if (!match) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function parseYmd(ymd: string): PlainYmd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatYmd(p: PlainYmd): string {
  const y = String(p.year).padStart(4, "0");
  const m = String(p.month).padStart(2, "0");
  const d = String(p.day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function daysInMonth(year: number, month: number): number {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const table = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return table[month - 1] ?? 30;
}

export function addDaysYmd(ymd: string, deltaDays: number): string {
  const parsed = parseYmd(ymd);
  if (!parsed) return ymd;
  // Pure Gregorian day serial math (no JS Date timezone offset drift)
  let { year, month, day } = parsed;
  day += deltaDays;
  while (day > daysInMonth(year, month)) {
    day -= daysInMonth(year, month);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  while (day < 1) {
    month -= 1;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
    day += daysInMonth(year, month);
  }
  return formatYmd({ year, month, day });
}

export function diffDaysYmd(startYmd: string | null, endYmd: string | null): number | null {
  if (!startYmd || !endYmd) return null;
  const a = parseYmd(startYmd);
  const b = parseYmd(endYmd);
  if (!a || !b) return null;
  const toDays = (p: PlainYmd) => {
    const y = p.month <= 2 ? p.year - 1 : p.year;
    const m = p.month <= 2 ? p.month + 12 : p.month;
    return (
      365 * y +
      Math.floor(y / 4) -
      Math.floor(y / 100) +
      Math.floor(y / 400) +
      Math.floor((153 * (m - 3) + 2) / 5) +
      p.day
    );
  };
  return toDays(b) - toDays(a);
}

export function getTodayYmd(timeZone?: string): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || undefined,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(new Date());
    const year = parts.find((p) => p.type === "year")?.value ?? "2026";
    const month = parts.find((p) => p.type === "month")?.value ?? "01";
    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${year}-${month}-${day}`;
  } catch {
    const now = new Date();
    return formatYmd({
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
    });
  }
}

export function resolveDatePreset(
  preset: DatePreset,
  timeZone?: string
): { startDate: string; endDate: string } {
  const today = getTodayYmd(timeZone);
  const parsed = parseYmd(today) ?? { year: 2026, month: 1, day: 1 };

  switch (preset) {
    case "today":
      return { startDate: today, endDate: today };
    case "yesterday": {
      const y = addDaysYmd(today, -1);
      return { startDate: y, endDate: y };
    }
    case "last_7_days":
      return { startDate: addDaysYmd(today, -6), endDate: today };
    case "last_30_days":
      return { startDate: addDaysYmd(today, -29), endDate: today };
    case "this_month":
      return {
        startDate: formatYmd({ year: parsed.year, month: parsed.month, day: 1 }),
        endDate: today,
      };
    case "last_month": {
      const prevMonth = parsed.month === 1 ? 12 : parsed.month - 1;
      const prevYear = parsed.month === 1 ? parsed.year - 1 : parsed.year;
      return {
        startDate: formatYmd({ year: prevYear, month: prevMonth, day: 1 }),
        endDate: formatYmd({
          year: prevYear,
          month: prevMonth,
          day: daysInMonth(prevYear, prevMonth),
        }),
      };
    }
    case "this_year":
      return {
        startDate: formatYmd({ year: parsed.year, month: 1, day: 1 }),
        endDate: today,
      };
    case "history_forecast_30":
      return {
        startDate: addDaysYmd(today, -14),
        endDate: addDaysYmd(today, 15),
      };
    case "all":
    case "custom":
    default:
      return { startDate: "", endDate: "" };
  }
}

export function formatReadableDate(value: string | null | undefined): string {
  if (!value) return "—";
  const ymd = extractYmd(value);
  if (!ymd) return String(value);
  return ymd;
}

export function formatReadableDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(value.trim());
  if (!match) return extractYmd(value) ?? String(value);
  return `${match[1]} ${match[2]}`;
}

/**
 * Converts a UTC ISO timestamp from InnGenius (e.g. chargesdb.datecreated
 * "2026-12-26T09:32:45.000") into HH:MM:SS in the hotel's local time zone
 * (defaulting to Asia/Phnom_Penh, UTC+7), independent of server location.
 */
export function utcIsoToLocalHms(
  timestamp: string | null | undefined,
  timeZone = "Asia/Phnom_Penh"
): string {
  if (!timestamp) return "";
  const trimmed = timestamp.trim();
  const match =
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2}(?:\.\d+)?)(Z|[+-]\d{2}:?\d{2})?$/i.exec(
      trimmed
    );
  if (!match) return "";
  const isoUtc = `${match[1]}T${match[2]}${match[3] || "Z"}`;
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "";
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone || "Asia/Phnom_Penh",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
    const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
    const ss = parts.find((p) => p.type === "second")?.value ?? "00";
    return `${hh}:${mm}:${ss}`;
  } catch {
    return match[2].slice(0, 8);
  }
}
