/** Time-zone helpers. Timestamps are stored in UTC; business days follow the configured zone. */

function dateTimePartsInZone(date: Date, timeZone: string) {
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
  const getPartValue = (type: string) => Number(parts.find((datePart) => datePart.type === type)?.value);
  return {
    y: getPartValue("year"),
    m: getPartValue("month"),
    d: getPartValue("day"),
    h: getPartValue("hour"),
    min: getPartValue("minute"),
    s: getPartValue("second"),
  };
}

/** Offset of the zone from UTC, in ms, at the given instant. */
function timeZoneOffsetMs(date: Date, timeZone: string) {
  const zonedDateParts = dateTimePartsInZone(date, timeZone);
  const zonedPartsAsUtc = Date.UTC(zonedDateParts.y, zonedDateParts.m - 1, zonedDateParts.d, zonedDateParts.h, zonedDateParts.min, zonedDateParts.s);
  return zonedPartsAsUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** YYYY-MM-DD of the instant in the given zone. */
export function zonedDay(date: Date, timeZone: string): string {
  const zonedDateParts = dateTimePartsInZone(date, timeZone);
  return `${zonedDateParts.y}-${String(zonedDateParts.m).padStart(2, "0")}-${String(zonedDateParts.d).padStart(2, "0")}`;
}

/** UTC instant at which the given local day (YYYY-MM-DD) starts in the zone. */
export function zonedDayStart(day: string, timeZone: string): Date {
  const [year, month, dayOfMonth] = day.split("-").map(Number) as [number, number, number];
  const utcMidnightGuess = Date.UTC(year, month - 1, dayOfMonth);
  let result = utcMidnightGuess - timeZoneOffsetMs(new Date(utcMidnightGuess), timeZone);
  // Re-evaluate once in case the offset differs at the corrected instant (DST).
  result = utcMidnightGuess - timeZoneOffsetMs(new Date(result), timeZone);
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
