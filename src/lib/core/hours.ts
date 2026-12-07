export interface OpeningHour {
  dayOfWeek: number; // 0 = Sunday
  opens: string; // HH:MM
  closes: string; // HH:MM (may be earlier than opens → closes after midnight)
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Current day-of-week and minutes-since-midnight in Asia/Dhaka (UTC+6, no DST). */
export function dhakaClock(now: Date): { day: number; minutes: number } {
  const t = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  return { day: t.getUTCDay(), minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

export function isOpenNow(hours: OpeningHour[], now: Date): boolean {
  if (hours.length === 0) return false;
  const { day, minutes } = dhakaClock(now);
  for (const h of hours) {
    const o = toMin(h.opens);
    const c = toMin(h.closes);
    if (o === c) {
      if (h.dayOfWeek === day) return true; // open 24h
      continue;
    }
    if (o < c) {
      if (h.dayOfWeek === day && minutes >= o && minutes < c) return true;
    } else {
      // spans midnight: today's late portion, or yesterday's after-midnight portion
      if (h.dayOfWeek === day && minutes >= o) return true;
      if ((h.dayOfWeek + 1) % 7 === day && minutes < c) return true;
    }
  }
  return false;
}

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
