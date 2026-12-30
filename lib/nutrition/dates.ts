// Los días se calculan siempre en esta zona, sin depender de la del servidor.
export const APP_TIME_ZONE = "America/Argentina/Buenos_Aires";

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: APP_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

// Hora local de la app expresada como si fuera UTC, para poder operar con ella.
function toWallClockMs(date: Date): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of partsFormatter.formatToParts(date)) {
    parts[type] = Number(value);
  }
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
}

function fromWallClockMs(wallClockMs: number): Date {
  const offsetAt = (ms: number) => toWallClockMs(new Date(ms)) - ms;
  // La segunda pasada corrige el offset si cambió cerca de esa hora.
  const estimate = wallClockMs - offsetAt(wallClockMs);
  return new Date(wallClockMs - offsetAt(estimate));
}

/** Día calendario en la zona de la app, como "YYYY-MM-DD" (ordenable como texto). */
export function getDayKey(date: Date, offsetDays = 0): string {
  const day = new Date(toWallClockMs(date));
  day.setUTCDate(day.getUTCDate() + offsetDays);
  return day.toISOString().slice(0, 10);
}

/** Rango semiabierto del día que contiene a `date`: [start, end). */
export function getDayRange(date: Date): { start: Date; end: Date } {
  const startOf = (dayKey: string) => fromWallClockMs(Date.parse(`${dayKey}T00:00:00Z`));
  return { start: startOf(getDayKey(date)), end: startOf(getDayKey(date, 1)) };
}
