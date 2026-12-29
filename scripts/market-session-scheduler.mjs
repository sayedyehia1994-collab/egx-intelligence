#!/usr/bin/env node
/**
 * EGX session calendar decision helper.
 * Weekday rules are candidates only. A trading/holiday session is confirmed
 * exclusively by an explicitly reviewed exchange-calendar override.
 */
export const MARKET_TIME_ZONE = "Africa/Cairo";
export const MARKET_WEEKDAYS_UTC = [0, 1, 2, 3, 4]; // Sunday through Thursday

function partsFor(date, timeZone = MARKET_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const isoDate = values.year + "-" + values.month + "-" + values.day;
  const weekdayIndex = new Date(isoDate + "T00:00:00Z").getUTCDay();
  return { isoDate, weekdayIndex, weekday: values.weekday };
}

function validateOverride(item, label) {
  if (!item || typeof item !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date || "")) {
    throw new TypeError(label + " entries need a YYYY-MM-DD date");
  }
  const parsed = new Date(item.date + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== item.date) {
    throw new TypeError(label + " contains an invalid calendar date");
  }
  if (typeof item.evidenceUrl !== "string" || !/^https:\/\//.test(item.evidenceUrl) ||
      typeof item.reviewer !== "string" || !item.reviewer.trim() ||
      typeof item.reviewedAt !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.reviewedAt)) {
    throw new TypeError(label + " entries require HTTPS evidenceUrl, reviewer and reviewedAt");
  }
}

export function decideMarketSession({ now = new Date(), date = null, calendar = {}, timeZone = MARKET_TIME_ZONE } = {}) {
  const instant = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(instant.getTime())) throw new TypeError("now must be a valid date");
  const selected = date || partsFor(instant, timeZone).isoDate;
  const parsed = new Date(selected + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(selected) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== selected) {
    throw new TypeError("date must be a real YYYY-MM-DD date");
  }
  const day = parsed.getUTCDay();
  const closures = calendar.closures || [];
  const specialOpenDays = calendar.specialOpenDays || [];
  if (!Array.isArray(closures) || !Array.isArray(specialOpenDays)) throw new TypeError("calendar overrides must be arrays");
  closures.forEach(item => validateOverride(item, "closures"));
  specialOpenDays.forEach(item => validateOverride(item, "specialOpenDays"));
  if (new Set(closures.map(x => x.date)).size !== closures.length ||
      new Set(specialOpenDays.map(x => x.date)).size !== specialOpenDays.length) {
    throw new TypeError("calendar override dates must be unique within each list");
  }
  const closed = closures.find(item => item.date === selected);
  const opened = specialOpenDays.find(item => item.date === selected);
  if (closed && opened) throw new TypeError("a date cannot be both closed and specially open");
  const base = { sessionDate: selected, timeZone, weekday: day, generatedAt: instant.toISOString() };
  if (closed) return { ...base, decision: "confirmed_holiday", confirmed: true, evidenceUrl: closed.evidenceUrl, reviewedAt: closed.reviewedAt };
  if (opened) return { ...base, decision: "confirmed_trading", confirmed: true, evidenceUrl: opened.evidenceUrl, reviewedAt: opened.reviewedAt };
  if (MARKET_WEEKDAYS_UTC.includes(day)) {
    return { ...base, decision: "candidate_requires_official_confirmation", confirmed: false, evidenceUrl: null,
      note: "Sunday-Thursday is only a weekday candidate. No official exchange holiday/trading calendar evidence is registered for this date." };
  }
  return { ...base, decision: "weekend_no_session", confirmed: true, evidenceUrl: null,
    note: "Friday/Saturday are treated as non-trading weekdays; no session record is created." };
}
