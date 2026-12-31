import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildDailyMarketUpdate, persistDailyMarketUpdate } from "./daily-market-update.mjs";
import { loadContracts, validateRecord } from "./validate-data-contracts.mjs";

const permissions = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
const calendar = JSON.parse(await readFile(new URL("../data/reference/market-calendar-overrides.json", import.meta.url), "utf8"));
const calendarEvidenceRoot = mkdtempSync(join(tmpdir(), "egx-calendar-ledger-"));
mkdirSync(join(calendarEvidenceRoot, "evidence"));
const calendarEvidenceBytes = Buffer.from("synthetic calendar evidence for daily-ledger test; not an actual EGX notice");
const holidayEvidenceBytes = Buffer.from("synthetic holiday evidence for daily-ledger test; not an actual EGX notice");
writeFileSync(join(calendarEvidenceRoot, "evidence", "calendar.txt"), calendarEvidenceBytes);
writeFileSync(join(calendarEvidenceRoot, "evidence", "holiday.txt"), holidayEvidenceBytes);
const evidence = (file, bytes) => ({
  evidenceDocumentPath: "evidence/" + file,
  evidenceSha256: createHash("sha256").update(bytes).digest("hex")
});
process.on("exit", () => rmSync(calendarEvidenceRoot, { recursive: true, force: true }));

const unverifiedApproval = structuredClone(permissions);
unverifiedApproval.sources[0].uses.collect = "approved";
unverifiedApproval.sources[0].approval = {
  evidenceUrl: "https://example.com/permission-letter",
  reviewer: "synthetic reviewer",
  reviewedAt: "2026-12-28",
  scope: "synthetic test only",
  uses: ["collect"]
};
await assert.rejects(
  () => buildDailyMarketUpdate({ now: new Date("2026-12-29T15:00:00.000Z"), date: "2026-12-29", permissions: unverifiedApproval, calendar }),
  /source_permission_evidence_invalid.*unsafe_or_invalid_evidence_document_path/,
  "the daily ledger must reject approval metadata without retained, hash-verified permission evidence"
);
const now = new Date("2026-12-29T15:00:00.000Z");
const report = await buildDailyMarketUpdate({ now, date: "2026-12-29", permissions, calendar, runId: "test-run-1" });
assert.equal(report.pricesFetched, false);
assert.equal(report.sessionPublished, false);
assert.equal(report.coverageAssessment.status, "not_assessed");
assert.equal(report.coverageAssessment.complete, false);
assert.equal(report.coverageAssessment.universe, "not_defined");
assert.equal(report.coverageAssessment.expectedInstrumentCount, null);
assert.equal(report.coverageAssessment.observedInstrumentCount, null);
assert.equal(report.sessionCompleteness, "not_established");
assert.equal(report.calendar.decision, "candidate_requires_official_confirmation");
assert.equal(report.status, "session_unconfirmed");
assert.equal(report.skippedNoSessionCount, 0);
assert.equal(report.skippedSessionUnconfirmedCount, permissions.sources.length);
assert.equal(report.noAdapterCount, 0);
assert.equal(report.sourceCount, permissions.sources.length);
assert.equal(report.sources.length, permissions.sources.length);
assert.ok(report.sources.every(item => item.status === "skipped_session_unconfirmed"));
assert.ok(report.sources.every(item => item.rowsWritten === null && item.session === null));
assert.ok(report.sources.every(item => item.failureReason && item.permissionChecks.length === 3));

const confirmedCalendarReport = await buildDailyMarketUpdate({
  now, date: "2026-12-29", permissions,
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://beta.egx.com.eg/en/calendar", reviewer: "reviewer", reviewedAt: "2026-01-01", ...evidence("calendar.txt", calendarEvidenceBytes) } },
  repositoryRoot: calendarEvidenceRoot,
  runId: "test-confirmed-calendar"
});
assert.equal(confirmedCalendarReport.calendar.decision, "confirmed_trading");
assert.equal(confirmedCalendarReport.status, "blocked_no_source_permissions");
assert.equal(confirmedCalendarReport.skippedNoSessionCount, 0);
assert.equal(confirmedCalendarReport.skippedSessionUnconfirmedCount, 0);
assert.ok(confirmedCalendarReport.sources.every(item => item.status === "skipped_no_permission"));
assert.ok(confirmedCalendarReport.sources.every(item => item.session === null), "calendar confirmation alone must not claim that a source published data");

const weekendReport = await buildDailyMarketUpdate({ now, date: "2026-12-25", permissions, calendar, runId: "test-weekend" });
assert.equal(weekendReport.calendar.decision, "weekend_no_session");
assert.equal(weekendReport.status, "no_market_session");
assert.equal(weekendReport.skippedNoSessionCount, permissions.sources.length);
assert.equal(weekendReport.skippedSessionUnconfirmedCount, 0);
assert.equal(weekendReport.noAdapterCount, 0);
assert.ok(weekendReport.sources.every(item => item.status === "skipped_no_session"));
assert.ok(weekendReport.sources.every(item => item.session === null));
assert.ok(weekendReport.sources.every(item => item.failureReason.includes("no EGX trading session")));

const holidayReport = await buildDailyMarketUpdate({
  now, date: "2026-12-27", permissions,
  calendar: { closures: [{ date: "2026-12-27", evidenceUrl: "https://egx.com.eg/en/notice", reviewer: "reviewer", reviewedAt: "2026-12-27", ...evidence("holiday.txt", holidayEvidenceBytes) }] },
  repositoryRoot: calendarEvidenceRoot,
  runId: "test-holiday"
});
assert.equal(holidayReport.calendar.decision, "confirmed_holiday");
assert.equal(holidayReport.status, "no_market_session");
assert.equal(holidayReport.skippedNoSessionCount, permissions.sources.length);
assert.equal(holidayReport.noAdapterCount, 0);
assert.ok(holidayReport.sources.every(item => item.status === "skipped_no_session"));

const updateRunSchema = (await loadContracts()).get("update-run");
assert.ok(report.sources.every(item => validateRecord(updateRunSchema, item).length === 0), "every persisted source outcome must satisfy update-run contract");
assert.ok(validateRecord(updateRunSchema, null).length > 0, "null records must return validation errors instead of throwing");
assert.ok(validateRecord(updateRunSchema, { status: 42 }).length > 0, "malformed status types must return validation errors instead of throwing");

const dir = await mkdtemp(join(tmpdir(), "egx-ledger-"));
try {
  const ledgerDir = new URL("ledger/", "file://" + dir + "/");
  const statusPath = join(dir, "update-status.json");
  await persistDailyMarketUpdate(report, { ledgerDir, statusPath });
  const ledgerPath = new URL("2026-12.jsonl", ledgerDir);
  const first = await readFile(ledgerPath, "utf8");
  assert.equal(first.trim().split("\n").length, permissions.sources.length);
  await persistDailyMarketUpdate(report, { ledgerDir, statusPath });
  const second = await readFile(ledgerPath, "utf8");
  assert.equal(second, first, "same run must not be appended twice");
  const conflictingReport = {
    ...report,
    sources: report.sources.map((source, index) => index === 0
      ? { ...source, failureReason: source.failureReason + " (conflicting replay)" }
      : source)
  };
  await assert.rejects(
    () => persistDailyMarketUpdate(conflictingReport, { ledgerDir, statusPath }),
    /daily_ledger_run_id_conflict/,
    "reusing a run ID with different audit content must fail closed"
  );
  assert.equal(await readFile(ledgerPath, "utf8"), first, "a conflicting replay must not mutate the ledger");
  const maliciousReport = {
    ...report,
    sources: report.sources.map(source => ({ ...source, prices: [{ date: "2026-12-29", close: 9999 }], bars: [{ close: 9999 }] }))
  };
  const safeDir = new URL("safe-ledger/", "file://" + dir + "/");
  await persistDailyMarketUpdate(maliciousReport, { ledgerDir: safeDir, statusPath: join(dir, "safe-status.json") });
  const safeLedger = await readFile(new URL("2026-12.jsonl", safeDir), "utf8");
  assert.ok(!safeLedger.includes('"prices"') && !safeLedger.includes('"bars"'), "audit persistence must whitelist fields and never persist adapter price payloads");
  await assert.rejects(() => persistDailyMarketUpdate({ ...report, asOf: "../escape" }, {
    ledgerDir, statusPath: join(dir, "escape-status.json")
  }), /valid non-price audit report/);
  await assert.rejects(() => persistDailyMarketUpdate({ ...report, sources: report.sources.map(source => ({ ...source, session: { prices: [] } })) }, {
    ledgerDir, statusPath: join(dir, "malformed-status.json")
  }), /audit-only persistence contract/);
  const snapshot = JSON.parse(await readFile(statusPath, "utf8"));
  assert.equal(snapshot.pricesFetched, false);
  assert.equal(snapshot.sessionPublished, false);
  assert.equal(snapshot.coverageAssessment.status, "not_assessed");
  assert.equal(snapshot.coverageAssessment.complete, false);
  assert.equal(snapshot.sessionCompleteness, "not_established");
  assert.equal(snapshot.status, "session_unconfirmed");
  assert.equal(snapshot.sources.length, permissions.sources.length);
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(JSON.stringify({ status: "pass", sources: permissions.sources.length, calendarGates: "pass", persistence: "pass" }));
