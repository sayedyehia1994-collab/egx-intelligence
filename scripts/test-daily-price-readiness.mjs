import assert from "node:assert/strict";
import { readFile, access, readdir } from "node:fs/promises";
import { auditDailyPriceReadiness } from "./audit-daily-price-readiness.mjs";

const root = new URL("../", import.meta.url);
const load = async path => JSON.parse(await readFile(new URL(path, root), "utf8"));
const [sourceRegistry, permissionRegistry, calendar, tickerMaster, identityTemplate] = await Promise.all([
  load("data/reference/free-market-data-sources.json"),
  load("data/reference/source-permissions.json"),
  load("data/reference/market-calendar-overrides.json"),
  load("data/reference/ticker-master.json"),
  load("data/reference/temporal-instrument-identity-ledger.template.json")
]);
const identityLedger = await load("data/reference/temporal-instrument-identity-ledger.json").catch(() => identityTemplate);
const identityVerification = await load("data/reference/temporal-identity-byte-verification.json").catch(() => null);
const dailyPriceFiles = await readdir(new URL("../data/market-data/daily/", import.meta.url)).catch(() => []);
const report = auditDailyPriceReadiness({
  sourceRegistry, permissionRegistry, calendar, tickerMaster,
  temporalIdentityLedger: identityLedger, identityVerification,
  dailyPriceFiles: dailyPriceFiles.filter(name => name.endsWith(".json")),
  permissionEvidenceValid: false,
  assessedAt: "2026-12-30T15:00:00.000Z"
});

assert.equal(report.schemaVersion, "1.0.0");
assert.equal(report.sessionPricesAvailable, false, "readiness audit must never invent a current price session");
assert.equal(report.ingestionReady, false, "current registry must remain blocked until source rights, calendar and identity evidence are admitted");
assert.equal(report.status, "blocked");
assert.equal(report.sessionDate, null);
assert.equal(report.sourceId, null);
assert.deepEqual(report.requiredUses, ["collect", "store", "process", "display"]);
assert.equal(report.redistributionUse, "redistribute");
assert.deepEqual(report.redistributionEligibleSources, []);
assert.equal(report.rawRedistributionEnabled, false);
assert.equal(report.sourceAudit.length, permissionRegistry.sources.length, "audit must expose an independent decision for every registered source");
const publishedReadiness = await load("data/reference/price-session-readiness.json");
assert.deepEqual(publishedReadiness.sourceAudit, report.sourceAudit, "published readiness snapshot must match the audited per-source permission decisions");
assert.equal(publishedReadiness.redistributionUse, "redistribute");
assert.equal(publishedReadiness.rawRedistributionEnabled, false);
assert.ok(report.blockers.some(item => item.code === "NO_PRODUCTION_SOURCE_WITH_INGESTION_AND_DISPLAY_RIGHTS"));
assert.ok(report.blockers.some(item => item.code === "OFFICIAL_SESSION_CALENDAR_NOT_ADMITTED"));
assert.ok(report.blockers.some(item => item.code === "INSTRUMENT_IDENTITY_COVERAGE_INCOMPLETE"));
assert.ok(report.blockers.some(item => item.code === "NO_VALIDATED_DAILY_PRICE_BATCH"));
assert.ok(report.instrumentCoverage.sourceTickerCount > 0);
assert.ok(report.instrumentCoverage.verifiedCanonicalCount < report.instrumentCoverage.sourceTickerCount);
assert.equal(identityLedger.records.length, 0);
assert.equal(calendar.officialCalendar, null);

const fullyReadySource = {
  id: "licensed_feed", name: "Licensed feed", automation_status: "production_approved",
  storage_rights: "authorized", display_rights: "authorized"
};
const ready = auditDailyPriceReadiness({
  sourceRegistry: { sources: [fullyReadySource] },
  permissionRegistry: { sources: [{
    id: "licensed_feed", approval: { evidenceUrl: "https://example.com/approval" },
    uses: { collect: "approved", store: "approved", process: "approved", display: "approved", redistribute: "approved" }
  }] },
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://beta.egx.com.eg/en", reviewer: "reviewer", reviewedAt: "2026-12-29" } },
  tickerMaster: { instruments: [{ identity_status: "verified_exact_reuters_and_isin", canonical_instrument_id: "EGS000000000" }] },
  temporalIdentityLedger: { records: [{ record_id: "instrument-1" }] },
  identityVerification: { verified: true, verification_method: "sha256_of_retained_original_bytes", record_count: 1, verified_count: 1 },
  dailyPriceFiles: [],
  permissionEvidenceValid: true,
  assessedAt: "2026-12-30T15:00:00.000Z"
});
assert.equal(ready.ingestionReady, true, "four ingestion/display rights, official calendar and complete identity evidence should unlock ingestion");
assert.equal(ready.sessionPricesAvailable, false, "ingestion readiness is not proof that a price batch exists");
assert.equal(ready.status, "awaiting_daily_batch");
assert.deepEqual(ready.redistributionEligibleSources, ["licensed_feed"]);
assert.equal(ready.rawRedistributionEnabled, false, "an approved source permission does not itself publish or expose raw redistribution endpoints");


const displayOnlyReady = auditDailyPriceReadiness({
  sourceRegistry: { sources: [fullyReadySource] },
  permissionRegistry: { sources: [{
    id: "licensed_feed", approval: { evidenceUrl: "https://example.com/approval" },
    uses: { collect: "approved", store: "approved", process: "approved", display: "approved", redistribute: "denied" }
  }] },
  calendar: { officialCalendar: { from: "2026-01-01", through: "2026-12-31", evidenceUrl: "https://beta.egx.com.eg/en", reviewer: "reviewer", reviewedAt: "2026-12-29" } },
  tickerMaster: { instruments: [{ identity_status: "verified_exact_reuters_and_isin", canonical_instrument_id: "EGS000000000" }] },
  temporalIdentityLedger: { records: [{ record_id: "instrument-1" }] },
  identityVerification: { verified: true, verification_method: "sha256_of_retained_original_bytes", record_count: 1, verified_count: 1 },
  dailyPriceFiles: [], permissionEvidenceValid: true,
  assessedAt: "2026-12-30T15:00:00.000Z"
});
assert.equal(displayOnlyReady.ingestionReady, true, "in-platform daily analysis must not require raw redistribution rights");
assert.equal(displayOnlyReady.rawRedistributionEnabled, false, "raw downloads and public data APIs remain disabled without redistribution approval");
assert.equal(displayOnlyReady.sourceAudit[0].redistributionBlocked, true);
assert.deepEqual(displayOnlyReady.redistributionEligibleSources, []);

console.log(JSON.stringify({
  status: "pass",
  currentStatus: report.status,
  blockers: report.blockers.map(item => item.code),
  sourceTickerCount: report.instrumentCoverage.sourceTickerCount,
  verifiedCanonicalCount: report.instrumentCoverage.verifiedCanonicalCount
}));
