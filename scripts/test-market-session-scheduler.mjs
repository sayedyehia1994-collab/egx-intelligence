import assert from "node:assert/strict";
import { decideMarketSession } from "./market-session-scheduler.mjs";

const now = new Date("2026-12-29T15:00:00.000Z");
const weekday = decideMarketSession({ now, date: "2026-12-29" });
assert.equal(weekday.decision, "candidate_requires_official_confirmation");
assert.equal(weekday.confirmed, false);
assert.equal(weekday.evidenceUrl, null);

const sunday = decideMarketSession({ now, date: "2026-12-27" });
assert.equal(sunday.decision, "candidate_requires_official_confirmation");
const friday = decideMarketSession({ now, date: "2026-12-25" });
assert.equal(friday.decision, "weekend_no_session");
const saturday = decideMarketSession({ now, date: "2026-12-26" });
assert.equal(saturday.decision, "weekend_no_session");

const closure = decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29", evidenceUrl: "https://example.com/egx-holiday", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
});
assert.equal(closure.decision, "confirmed_holiday");
assert.equal(closure.confirmed, true);

const specialOpen = decideMarketSession({
  now, date: "2026-12-26",
  calendar: { specialOpenDays: [{ date: "2026-12-26", evidenceUrl: "https://example.com/egx-session", reviewer: "reviewer", reviewedAt: "2026-12-25" }] }
});
assert.equal(specialOpen.decision, "confirmed_trading");

assert.throws(() => decideMarketSession({ now, date: "2026-02-30" }), /real YYYY-MM-DD/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29" }] }
}), /require HTTPS evidenceUrl/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: {
    closures: [{ date: "2026-12-29", evidenceUrl: "https://example.com/c", reviewer: "r", reviewedAt: "2026-12-28" }],
    specialOpenDays: [{ date: "2026-12-29", evidenceUrl: "https://example.com/o", reviewer: "r", reviewedAt: "2026-12-28" }]
  }
}), /both closed and specially open/);

console.log(JSON.stringify({ status: "pass", checks: 10 }));
