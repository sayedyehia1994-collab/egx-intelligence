import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildDailyMarketUpdate, persistDailyMarketUpdate } from "./daily-market-update.mjs";\nimport { loadContracts, validateRecord } from "./validate-data-contracts.mjs";

const permissions = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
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
assert.ok(report.sources.every(item => item.failureReason));\nconst updateRunSchema = (await loadContracts()).get("update-run");\nassert.ok(report.sources.every(item => validateRecord(updateRunSchema, item).length === 0), "every persisted source outcome must satisfy update-run contract");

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
