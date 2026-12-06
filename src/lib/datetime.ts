// Chennai/Asia-Kolkata is a fixed UTC+5:30 offset with no DST, year-round.
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export interface IstParts {
  year: number;
  month: number; // 0-indexed
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday
}

export function toIstParts(isoUtc: string): IstParts {
  const d = new Date(new Date(isoUtc).getTime() + IST_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
  };
}

/** Start of the IST calendar day (00:00 local) for `date`, returned as a UTC ISO instant. */
export function istDayStartUtcIso(date: Date, dayOffset = 0): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear(), m = ist.getUTCMonth(), d = ist.getUTCDate() + dayOffset;
  const localMidnightAsUtc = Date.UTC(y, m, d, 0, 0, 0);
  return new Date(localMidnightAsUtc - IST_OFFSET_MS).toISOString();
}

export type DateRangeKey = "today" | "weekend" | "next7" | "all" | "custom";

export function resolveDateRange(
  key: DateRangeKey,
  custom?: { from?: string; to?: string }
): { from: string | null; to: string | null } {
  const now = new Date();
  if (key === "today") {
    return { from: istDayStartUtcIso(now, 0), to: istDayStartUtcIso(now, 1) };
  }
  if (key === "next7") {
    return { from: istDayStartUtcIso(now, 0), to: istDayStartUtcIso(now, 7) };
  }
  if (key === "weekend") {
    const todayWeekday = toIstParts(now.toISOString()).weekday; // 0 Sun..6 Sat
    const daysUntilSat = (6 - todayWeekday + 7) % 7;
    const satOffset = todayWeekday === 6 ? 0 : todayWeekday === 0 ? -1 : daysUntilSat;
    // If it's currently Sunday, "this weekend" still means the weekend we're in (Sat was yesterday).
    const from = istDayStartUtcIso(now, todayWeekday === 0 ? -1 : satOffset);
    const to = istDayStartUtcIso(now, (todayWeekday === 0 ? -1 : satOffset) + 2);
    return { from, to };
  }
  if (key === "custom") {
    return { from: custom?.from ?? null, to: custom?.to ?? null };
  }
  return { from: null, to: null };
}

export function timeOfDayBucket(hour: number): "morning" | "afternoon" | "evening" {
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

export function formatIst(isoUtc: string, locale: "en" | "ta" = "en"): string {
  const p = toIstParts(isoUtc);
  const date = new Date(Date.UTC(p.year, p.month, p.day, p.hour, p.minute));
  const dateFmt = new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
  return dateFmt.format(date);
}
