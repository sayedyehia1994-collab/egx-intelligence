import assert from "node:assert/strict";
import { decideMarketSession } from "./market-session-scheduler.mjs";

const now = new Date("2026-12-29T15:00:00.000Z");
const weekday = decideMarketSession({ now, date: "2026-12-29" });
assert.equal(weekday.decision, "candidate_requires_official_confirmation");
assert.equal(weekday.confirmed, false);
assert.equal(weekday.evidenceUrl, null);

const coveredCalendar = {
  officialCalendar: {
    from: "2026-01-01", through: "2026-12-31",
    evidenceUrl: "https://beta.egx.com.eg/en/calendar",
    reviewer: "reviewer", reviewedAt: "2026-01-01",
    sourceDocumentPath: "evidence/calendar.pdf", sourceSha256: "a".repeat(64), sourceByteLength: 123
  }
};
const coveredWeekday = decideMarketSession({ now, date: "2026-12-29", calendar: coveredCalendar });
assert.equal(coveredWeekday.decision, "confirmed_trading");
assert.equal(coveredWeekday.evidenceUrl, coveredCalendar.officialCalendar.evidenceUrl);
assert.equal(coveredWeekday.reviewer, coveredCalendar.officialCalendar.reviewer);
assert.equal(coveredWeekday.sourceDocumentPath, coveredCalendar.officialCalendar.sourceDocumentPath);
assert.equal(coveredWeekday.sourceSha256, coveredCalendar.officialCalendar.sourceSha256);
assert.equal(coveredWeekday.sourceByteLength, coveredCalendar.officialCalendar.sourceByteLength);

const coveredHoliday = decideMarketSession({
  now, date: "2026-12-29",
  calendar: { ...coveredCalendar, closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/holiday", reviewer: "reviewer", reviewedAt: "2026-12-28", sourceDocumentPath: "evidence/calendar.pdf", sourceSha256: "a".repeat(64), sourceByteLength: 123 }] }
});
assert.equal(coveredHoliday.decision, "confirmed_holiday");

const sunday = decideMarketSession({ now, date: "2026-12-27" });
assert.equal(sunday.decision, "candidate_requires_official_confirmation");
const friday = decideMarketSession({ now, date: "2026-12-25" });
assert.equal(friday.decision, "weekend_no_session");
const saturday = decideMarketSession({ now, date: "2026-12-26" });
assert.equal(saturday.decision, "weekend_no_session");

const specialOpen = decideMarketSession({
  now, date: "2026-12-26",
  calendar: { specialOpenDays: [{ date: "2026-12-26", evidenceUrl: "https://beta.egx.com.eg/en/session", reviewer: "reviewer", reviewedAt: "2026-12-25", sourceDocumentPath: "evidence/calendar.pdf", sourceSha256: "a".repeat(64), sourceByteLength: 123 }] }
});
assert.equal(specialOpen.decision, "confirmed_trading");
assert.equal(specialOpen.reviewer, "reviewer");

assert.throws(() => decideMarketSession({ now, date: "2026-02-30" }), /real YYYY-MM-DD/);
assert.throws(() => decideMarketSession({ now, date: "0000-01-01" }), /real YYYY-MM-DD/);
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: { officialCalendar: { ...coveredCalendar.officialCalendar, reviewedAt: "2026-12-30" } } }), /reviewedAt cannot be in the future/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://beta.egx.com.eg/en/calendar", reviewer: "reviewer", reviewedAt: "2026-01-01" } }
}), /requires a safe repository-relative sourceDocumentPath/,
  "a calendar URL and reviewer without a retained artifact identity must not confirm trading");
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/holiday", reviewer: "reviewer", reviewedAt: "2026-12-28", sourceDocumentPath: "../calendar.pdf", sourceSha256: "a".repeat(64), sourceByteLength: 123 }] }
}), /requires a safe repository-relative sourceDocumentPath/,
  "calendar overrides must not accept traversal paths");
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: { closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/holiday", reviewer: "reviewer", reviewedAt: "2026-12-30", sourceDocumentPath: "evidence/calendar.pdf", sourceSha256: "a".repeat(64), sourceByteLength: 123 }] } }), /reviewedAt cannot be in the future/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
}), /require HTTPS evidenceUrl/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: {
    closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/closed", reviewer: "r", reviewedAt: "2026-12-28", sourceDocumentPath: "evidence/calendar.pdf", sourceSha256: "a".repeat(64), sourceByteLength: 123 }],
    specialOpenDays: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/open", reviewer: "r", reviewedAt: "2026-12-28", sourceDocumentPath: "evidence/calendar.pdf", sourceSha256: "a".repeat(64), sourceByteLength: 123 }]
  }
}), /both closed and specially open/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://beta.egx.com.eg/en/closedal" } }
}), /requires a valid date range/);

assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://example.com/calendar", reviewer: "reviewer", reviewedAt: "2026-01-01" } }
}), /requires a valid date range/,
  "an arbitrary HTTPS site must not be accepted as official EGX calendar evidence");
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29", evidenceUrl: "https://example.com/holiday", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
}), /require HTTPS evidenceUrl/,
  "an arbitrary HTTPS site must not confirm an EGX closure");
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { specialOpenDays: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg.evil.test/fake", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
}), /require HTTPS evidenceUrl/,
  "lookalike EGX hostnames must not be accepted as official evidence");
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { specialOpenDays: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg:8443/fake", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
}), /require HTTPS evidenceUrl/,
  "nonstandard ports must not be accepted as official EGX evidence");



console.log(JSON.stringify({ status: "pass", checks: 19 }));
