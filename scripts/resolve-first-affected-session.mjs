const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

/**
 * Resolve the first exchange session that could reflect an issuer announcement.
 * The supplied session calendar is authoritative; this function never invents weekdays or holidays.
 * Unknown timing is handled conservatively as after-close for daily-bar studies.
 */
export function resolveFirstAffectedSession(announcementDate, announcementTiming, sessionDates) {
  if (!validDate(announcementDate)) {
    return { date: null, status: "unavailable", reason: "invalid_or_missing_announcement_date", timingConfidence: "none" };
  }
  if (!Array.isArray(sessionDates) || !sessionDates.length ||
      sessionDates.some((date, index) => !validDate(date) || (index > 0 && date <= sessionDates[index - 1]))) {
    return { date: null, status: "unavailable", reason: "invalid_or_missing_exchange_session_calendar", timingConfidence: "none" };
  }
  if (announcementDate < sessionDates[0]) {
    return { date: null, status: "unavailable", reason: "announcement_precedes_calendar_coverage", timingConfidence: "none" };
  }
  const allowed = new Set(["before_open", "during_session", "after_close", "unknown"]);
  const timing = allowed.has(announcementTiming) ? announcementTiming : "unknown";
  const sameDayEligible = timing === "before_open" || timing === "during_session";
  const date = sameDayEligible && sessionDates.includes(announcementDate)
    ? announcementDate
    : sessionDates.find(session => session > announcementDate) || null;
  if (!date) {
    return { date: null, status: "unavailable", reason: "no_later_exchange_session_in_calendar", timingConfidence: "none", timing };
  }
  return {
    date,
    status: "resolved",
    timing,
    rule: sameDayEligible && date === announcementDate ? "same_session" : "next_exchange_session",
    timingConfidence: timing === "unknown" ? "low" : "calendar_resolved",
    announcementDate,
    announcementDateWasSession: sessionDates.includes(announcementDate),
    dailyBarsCannotResolveIntradayReaction: timing === "during_session" || timing === "unknown"
  };
}
