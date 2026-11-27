// Calendar dates without time zones.
// DEVNOTE 03: we only care about the DAY (expiry dates have no hour), so all
// math happens in UTC, where there is no daylight saving time to shift days.

import type { IsoDate } from "./types.js";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** Validates "YYYY-MM-DD" and returns it as an IsoDate. Throws on bad input. */
export function isoDate(text: string): IsoDate {
  if (!ISO_DATE.test(text)) {
    throw new RangeError(`expected YYYY-MM-DD, got "${text}"`);
  }
  // new Date("2027-02-30") silently becomes March 2nd, so we round-trip to
  // check that the date really exists.
  const parsed = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
    throw new RangeError(`"${text}" is not a real date`);
  }
  return text as IsoDate;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10) as IsoDate;
}

/** Whole days from `from` to `to` (negative if `to` is in the past). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/**
 * A product can be sold up to and including its expiry day.
 * ISO dates compare correctly as plain strings: "2027-01-31" < "2027-02-01".
 */
export function isExpired(expiresOn: IsoDate, today: IsoDate): boolean {
  return expiresOn < today;
}
