#!/usr/bin/env node
/**
 * EGX session calendar decision helper.
 * A normal trading day is confirmed only inside a reviewed official calendar
 * coverage window. Outside it, weekdays remain candidates and fail closed.
 */
export const MARKET_TIME_ZONE = "Africa/Cairo";
export const MARKET_WEEKDAYS_UTC = [0, 1, 2, 3, 4]; // Sunday through Thursday

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

function partsFor(date, timeZone = MARKET_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const isoDate = values.year + "-" + values.month + "-" + values.day;
  return { isoDate, weekdayIndex: new Date(isoDate + "T00:00:00Z").getUTCDay() };
}

function isOfficialEgxEvidenceUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      ["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"].includes(url.hostname) &&
      !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

function retainedEvidenceFields(item) {
  return {
    sourceDocumentPath: item.sourceDocumentPath,
    sourceSha256: item.sourceSha256,
    sourceByteLength: item.sourceByteLength
  };
}

function validateRetainedEvidence(item, label) {
  const path = item.sourceDocumentPath;
  const safeRelativePath = typeof path === "string" && path.trim() &&
    !path.startsWith("/") && !path.includes("\\") &&
    path.split("/").every(segment => segment && segment !== "." && segment !== "..");
  if (!safeRelativePath || !/^[a-f0-9]{64}$/i.test(String(item.sourceSha256 ?? "")) ||
      !Number.isSafeInteger(item.sourceByteLength) || item.sourceByteLength <= 0) {
    throw new TypeError(label + " requires a safe repository-relative sourceDocumentPath, SHA-256 and positive sourceByteLength");
  }
}

function validateEvidence(item, label) {
  if (!item || typeof item !== "object" || !validDate(item.date)) {
    throw new TypeError(label + " entries need a real YYYY-MM-DD date");
  }
  if (!isOfficialEgxEvidenceUrl(item.evidenceUrl) ||
      typeof item.reviewer !== "string" || !item.reviewer.trim() || !validDate(item.reviewedAt)) {
    throw new TypeError(label + " entries require HTTPS evidenceUrl, reviewer and valid reviewedAt");
  }
  validateRetainedEvidence(item, label);
}

function validateOfficialCalendar(officialCalendar) {
  if (officialCalendar === null || officialCalendar === undefined) return null;
  if (!validDate(officialCalendar.from) || !validDate(officialCalendar.through) || officialCalendar.from > officialCalendar.through ||
      !isOfficialEgxEvidenceUrl(officialCalendar.evidenceUrl) ||
      typeof officialCalendar.reviewer !== "string" || !officialCalendar.reviewer.trim() ||
      !validDate(officialCalendar.reviewedAt)) {
    throw new TypeError("officialCalendar requires a valid date range, HTTPS evidenceUrl, reviewer and reviewedAt");
  }
  validateRetainedEvidence(officialCalendar, "officialCalendar");
  return officialCalendar;
}

export function decideMarketSession({ now = new Date(), date = null, calendar = {}, timeZone = MARKET_TIME_ZONE } = {}) {
  const instant = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(instant.getTime())) throw new TypeError("now must be a valid date");
  const selected = date || partsFor(instant, timeZone).isoDate;
  if (!validDate(selected)) throw new TypeError("date must be a real YYYY-MM-DD date");
  const day = new Date(selected + "T00:00:00Z").getUTCDay();
  const closures = calendar.closures || [];
  const specialOpenDays = calendar.specialOpenDays || [];
  if (!Array.isArray(closures) || !Array.isArray(specialOpenDays)) throw new TypeError("calendar overrides must be arrays");
  closures.forEach(item => validateEvidence(item, "closures"));
  specialOpenDays.forEach(item => validateEvidence(item, "specialOpenDays"));
  if (new Set(closures.map(x => x.date)).size !== closures.length ||
      new Set(specialOpenDays.map(x => x.date)).size !== specialOpenDays.length) {
    throw new TypeError("calendar override dates must be unique within each list");
  }
  const officialCalendar = validateOfficialCalendar(calendar.officialCalendar);
  const currentCairoDate = partsFor(instant, timeZone).isoDate;
  for (const item of [...closures, ...specialOpenDays]) {
    if (item.reviewedAt > currentCairoDate) throw new TypeError("calendar evidence reviewedAt cannot be in the future");
  }
  if (officialCalendar && officialCalendar.reviewedAt > currentCairoDate) {
    throw new TypeError("official calendar reviewedAt cannot be in the future");
  }
  const closed = closures.find(item => item.date === selected);
  const opened = specialOpenDays.find(item => item.date === selected);
  if (closed && opened) throw new TypeError("a date cannot be both closed and specially open");
  const base = { sessionDate: selected, timeZone, weekday: day, generatedAt: instant.toISOString() };
  if (closed) return { ...base, decision: "confirmed_holiday", confirmed: true, evidenceUrl: closed.evidenceUrl, reviewer: closed.reviewer, reviewedAt: closed.reviewedAt, ...retainedEvidenceFields(closed) };
  if (opened) return { ...base, decision: "confirmed_trading", confirmed: true, evidenceUrl: opened.evidenceUrl, reviewer: opened.reviewer, reviewedAt: opened.reviewedAt, ...retainedEvidenceFields(opened) };
  if (!MARKET_WEEKDAYS_UTC.includes(day)) {
    return { ...base, decision: "weekend_no_session", confirmed: true, evidenceUrl: null,
      note: "Friday/Saturday are treated as non-trading weekdays; no session record is created." };
  }
  if (officialCalendar && selected >= officialCalendar.from && selected <= officialCalendar.through) {
    return { ...base, decision: "confirmed_trading", confirmed: true,
      evidenceUrl: officialCalendar.evidenceUrl, reviewer: officialCalendar.reviewer, reviewedAt: officialCalendar.reviewedAt, ...retainedEvidenceFields(officialCalendar) };
  }
  return { ...base, decision: "candidate_requires_official_confirmation", confirmed: false, evidenceUrl: null,
    note: "Sunday-Thursday is only a weekday candidate outside the reviewed official calendar coverage window." };
}
