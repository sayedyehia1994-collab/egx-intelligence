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
    evidenceUrl: "https://beta.egx.com.eg/en/market/indices/overview",
    reviewer: "reviewer", reviewedAt: "2026-01-01"
  }
};
const coveredWeekday = decideMarketSession({ now, date: "2026-12-29", calendar: coveredCalendar });
assert.equal(coveredWeekday.decision, "confirmed_trading");
assert.equal(coveredWeekday.evidenceUrl, coveredCalendar.officialCalendar.evidenceUrl);

const coveredHoliday = decideMarketSession({
  now, date: "2026-12-29",
  calendar: { ...coveredCalendar, closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/news/holiday", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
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
  calendar: { specialOpenDays: [{ date: "2026-12-26", evidenceUrl: "https://beta.egx.com.eg/en/news/special-session", reviewer: "reviewer", reviewedAt: "2026-12-25" }] }
});
assert.equal(specialOpen.decision, "confirmed_trading");

assert.throws(() => decideMarketSession({ now, date: "2026-02-30" }), /real YYYY-MM-DD/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
}), /require official EGX HTTPS evidenceUrl/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: {
    closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/news/c", reviewer: "r", reviewedAt: "2026-12-28" }],
    specialOpenDays: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/news/o", reviewer: "r", reviewedAt: "2026-12-28" }]
  }
}), /both closed and specially open/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://beta.egx.com.eg/en/news/cal" } }
}), /requires a valid date range, official EGX HTTPS evidenceUrl/);


assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://egx.com.eg.attacker.invalid/calendar", reviewer: "r", reviewedAt: "2026-01-01" } }
}), /official EGX HTTPS evidenceUrl/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29", evidenceUrl: "https://example.com/holiday", reviewer: "r", reviewedAt: "2026-01-01" }] }
}), /official EGX HTTPS evidenceUrl/);
\nconsole.log(JSON.stringify({ status: "pass", checks: 15 }));
