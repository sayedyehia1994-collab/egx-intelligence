import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { decideMarketSession } from "./market-session-scheduler.mjs";

const originalCwd = process.cwd();
const evidenceRoot = mkdtempSync(path.join(tmpdir(), "egx-calendar-evidence-"));
mkdirSync(path.join(evidenceRoot, "evidence"));
const evidenceBytes = Buffer.from("synthetic EGX calendar evidence fixture; not an actual exchange calendar");
writeFileSync(path.join(evidenceRoot, "evidence", "calendar.txt"), evidenceBytes);
const evidenceFields = { evidenceDocumentPath: "evidence/calendar.txt", evidenceSha256: createHash("sha256").update(evidenceBytes).digest("hex") };
const outsideEvidencePath = path.join(tmpdir(), "egx-calendar-outside-" + process.pid + ".txt");
writeFileSync(outsideEvidencePath, evidenceBytes);
symlinkSync(outsideEvidencePath, path.join(evidenceRoot, "evidence", "escape.txt"));
process.chdir(evidenceRoot);
process.on("exit", () => { process.chdir(originalCwd); rmSync(evidenceRoot, { recursive: true, force: true }); rmSync(outsideEvidencePath, { force: true }); });

const now = new Date("2026-12-29T15:00:00.000Z");
const weekday = decideMarketSession({ now, date: "2026-12-29" });
assert.equal(weekday.decision, "candidate_requires_official_confirmation");
assert.equal(weekday.confirmed, false);
assert.equal(weekday.evidenceUrl, null);

const coveredCalendar = {
  officialCalendar: {
    from: "2026-01-01", through: "2026-12-31",
    evidenceUrl: "https://beta.egx.com.eg/en/calendar",
    reviewer: "reviewer", reviewedAt: "2026-01-01", ...evidenceFields
  }
};
const coveredWeekday = decideMarketSession({ now, date: "2026-12-29", calendar: coveredCalendar });
assert.equal(coveredWeekday.decision, "confirmed_trading");
assert.equal(coveredWeekday.evidenceUrl, coveredCalendar.officialCalendar.evidenceUrl);
assert.equal(coveredWeekday.reviewer, coveredCalendar.officialCalendar.reviewer);

const coveredHoliday = decideMarketSession({
  now, date: "2026-12-29",
  calendar: { ...coveredCalendar, closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/holiday", reviewer: "reviewer", reviewedAt: "2026-12-28", ...evidenceFields }] }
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
  calendar: { specialOpenDays: [{ date: "2026-12-26", evidenceUrl: "https://beta.egx.com.eg/en/session", reviewer: "reviewer", reviewedAt: "2026-12-25", ...evidenceFields }] }
});
assert.equal(specialOpen.decision, "confirmed_trading");
assert.equal(specialOpen.reviewer, "reviewer");

const tamperedEvidence = { ...coveredCalendar, officialCalendar: { ...coveredCalendar.officialCalendar, evidenceSha256: "0".repeat(64) } };
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: tamperedEvidence }), /SHA-256 mismatch/);
const missingEvidence = { ...coveredCalendar, officialCalendar: { ...coveredCalendar.officialCalendar, evidenceDocumentPath: "evidence/missing.txt" } };
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: missingEvidence }), /evidence file is unavailable/);
const traversingEvidence = { ...coveredCalendar, officialCalendar: { ...coveredCalendar.officialCalendar, evidenceDocumentPath: "../outside.txt" } };
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: traversingEvidence }), /safe retained evidence path/);
const symlinkEscape = { ...coveredCalendar, officialCalendar: { ...coveredCalendar.officialCalendar, evidenceDocumentPath: "evidence/escape.txt" } };
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: symlinkEscape }), /path escapes the repository/);

assert.throws(() => decideMarketSession({ now, date: "2026-02-30" }), /real YYYY-MM-DD/);
assert.throws(() => decideMarketSession({ now, date: "0000-01-01" }), /real YYYY-MM-DD/);
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: { officialCalendar: { ...coveredCalendar.officialCalendar, reviewedAt: "2026-12-30", ...evidenceFields } } }), /reviewedAt cannot be in the future/);
assert.throws(() => decideMarketSession({ now, date: "2026-12-29", calendar: { closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/holiday", reviewer: "reviewer", reviewedAt: "2026-12-30", ...evidenceFields }] } }), /reviewedAt cannot be in the future/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: { closures: [{ date: "2026-12-29", reviewer: "reviewer", reviewedAt: "2026-12-28" }] }
}), /require HTTPS evidenceUrl/);
assert.throws(() => decideMarketSession({
  now, date: "2026-12-29",
  calendar: {
    closures: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/closed", reviewer: "r", reviewedAt: "2026-12-28" }],
    specialOpenDays: [{ date: "2026-12-29", evidenceUrl: "https://beta.egx.com.eg/en/open", reviewer: "r", reviewedAt: "2026-12-28" }]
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



console.log(JSON.stringify({ status: "pass", checks: 17 }));
