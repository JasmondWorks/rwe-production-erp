/**
 * Dates are exchanged as YYYY-MM-DD strings in LOCAL time.
 *
 * `new Date('2026-12-07')` parses as UTC midnight and `toISOString()` converts
 * back to UTC, so both shift the day at a positive UTC offset — a delivery
 * recorded on the 7th in Lagos would be stored as the 6th. en-CA formatting
 * yields YYYY-MM-DD in the user's own timezone.
 */
export function todayLocal(): string {
  return new Date().toLocaleDateString("en-CA");
}

export function toLocalDateString(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleDateString("en-CA");
}
