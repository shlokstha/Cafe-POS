/** Time-zone helpers. Timestamps are stored in UTC; business days follow the configured zone. */

function partsIn(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    y: get("year"),
    m: get("month"),
    d: get("day"),
    h: get("hour"),
    min: get("minute"),
    s: get("second"),
  };
}

/** Offset of the zone from UTC, in ms, at the given instant. */
function offsetMs(date: Date, timeZone: string) {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** YYYY-MM-DD of the instant in the given zone. */
export function zonedDay(date: Date, timeZone: string): string {
  const p = partsIn(date, timeZone);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** UTC instant at which the given local day (YYYY-MM-DD) starts in the zone. */
export function zonedDayStart(day: string, timeZone: string): Date {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const guess = Date.UTC(y, m - 1, d);
  let result = guess - offsetMs(new Date(guess), timeZone);
  // Re-evaluate once in case the offset differs at the corrected instant (DST).
  result = guess - offsetMs(new Date(result), timeZone);
  return new Date(result);
}

/** Half-open UTC range [start, end) covering local days from..to inclusive. */
export function zonedDayRange(from: string, to: string, timeZone: string) {
  const end = new Date(`${to}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return {
    gte: zonedDayStart(from, timeZone),
    lt: zonedDayStart(end.toISOString().slice(0, 10), timeZone),
  };
}
