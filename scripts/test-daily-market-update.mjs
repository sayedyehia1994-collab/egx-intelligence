import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildDailyMarketUpdate, persistDailyMarketUpdate } from "./daily-market-update.mjs";
import { loadContracts, validateRecord } from "./validate-data-contracts.mjs";

const permissions = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
const workflow = await readFile(new URL("../.github/workflows/daily-market-session.yml", import.meta.url), "utf8");
assert.match(workflow, /permissions:\\s+contents:\\s+read/, "scheduled ledger must remain read-only against repository contents");
assert.match(workflow, /retention-days:\\s*90/, "daily audit artifacts must use the reviewed 90-day retention window");
assert.doesNotMatch(workflow, /git push|contents: write/, "scheduled ledger must not write commits or mutate main");
const calendar = JSON.parse(await readFile(new URL("../data/reference/market-calendar-overrides.json", import.meta.url), "utf8"));
const now = new Date("2026-12-29T15:00:00.000Z");
const report = await buildDailyMarketUpdate({ now, date: "2026-12-29", permissions, calendar, runId: "test-run-1" });
assert.equal(report.pricesFetched, false);
assert.equal(report.sessionPublished, false);
assert.equal(report.calendar.decision, "candidate_requires_official_confirmation");
assert.equal(report.sourceCount, permissions.sources.length);
assert.equal(report.sources.length, permissions.sources.length);
assert.ok(report.sources.every(item => item.status === "skipped_no_permission"));
assert.ok(report.sources.every(item => item.rowsWritten === null && item.session === null));
const confirmedCalendarReport = await buildDailyMarketUpdate({
  now, date: "2026-12-29", permissions,
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://example.com/calendar", reviewer: "reviewer", reviewedAt: "2026-01-01" } },
  runId: "test-confirmed-calendar"
});
assert.equal(confirmedCalendarReport.calendar.decision, "confirmed_trading");
assert.ok(confirmedCalendarReport.sources.every(item => item.session === null), "calendar confirmation alone must not claim that a source published data");
const forgedPermissions = structuredClone(permissions);
const egxPermission = forgedPermissions.sources.find(source => source.id === "egx_official");
egxPermission.uses.store = "approved";
egxPermission.approval = {
  evidenceUrl: "https://example.com/synthetic-approval",
  evidenceDocumentPath: "data/reference/source-permissions.json",
  evidenceSha256: "0".repeat(64),
  reviewer: "synthetic test only",
  reviewedAt: "2026-12-30",
  scope: "synthetic fixture only",
  uses: ["store"]
};
await assert.rejects(
  buildDailyMarketUpdate({ now, date: "2026-12-29", permissions: forgedPermissions, calendar, runId: "forged-permission-test" }),
  /source_permission_evidence_invalid.*sha256_mismatch/
);
assert.ok(report.sources.every(item => item.failureReason));
const updateRunSchema = (await loadContracts()).get("update-run");
const contractFailures = report.sources.map(item => ({ sourceId: item.sourceId, errors: validateRecord(updateRunSchema, item) })).filter(item => item.errors.length);
assert.equal(contractFailures.length, 0, "every persisted source outcome must satisfy update-run contract: " + JSON.stringify(contractFailures));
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
  const snapshot = JSON.parse(await readFile(statusPath, "utf8"));
  assert.equal(snapshot.pricesFetched, false);
  assert.equal(snapshot.sessionPublished, false);
  assert.equal(snapshot.sources.length, permissions.sources.length);
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(JSON.stringify({ status: "pass", sources: permissions.sources.length, persistence: "pass" }));
