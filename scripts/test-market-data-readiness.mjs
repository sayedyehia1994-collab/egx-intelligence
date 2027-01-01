import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifyApprovalEvidenceRegistrySync } from "./audit-source-permission-evidence.mjs";
import { loadRegistry, USES } from "./source-permission-gate.mjs";
import { buildMarketDataReadiness } from "./audit-market-data-readiness.mjs";

const sourceRegistry = { sources: [
  { id: "licensed", name: "Licensed feed", class: "test", automation_status: "approved", storage_rights: "authorized", display_rights: "authorized", url: "https://example.test" },
  { id: "blocked", name: "Blocked feed", class: "test", automation_status: "blocked_by_published_terms", storage_rights: "not_verified", display_rights: "not_verified" }
]};
const permissionRegistry = {
  schemaVersion: "1.0.0",
  policy: "fail_closed_independent_source_permission_keys",
  defaultDecision: "denied",
  uses: USES,
  sources: [
    {
      id: "licensed", name: "Licensed feed", class: "test",
      uses: { collect: "approved", store: "approved", process: "approved", display: "approved", redistribute: "denied" },
      approval: {
        reviewer: "Synthetic reviewer",
        scope: "Test only",
        reviewedAt: "2026-12-30",
        evidenceUrl: "https://example.test/approval",
        evidenceDocumentPath: "missing-approval.txt",
        uses: ["collect", "store", "process", "display"]
      }
    },
    { id: "blocked", name: "Blocked feed", class: "test", uses: { collect: "prohibited", store: "denied", process: "denied", display: "denied", redistribute: "denied" } }
  ]
};
const evidenceResult = { ok: true };
const report = buildMarketDataReadiness({ sourceRegistry, permissionRegistry, evidenceResult });
assert.equal(report.productionReady, false);
assert.equal(report.pricesFetched, false);
assert.equal(report.marketSessionPublished, false);
assert.equal(report.sourceCount, 2);
assert.equal(report.sources[0].permissions.collect.allowed, true);
assert.ok(report.sources[0].blockers.includes("no_production_adapter_attested_by_readiness_audit"));
assert.ok(report.sources[1].blockers.includes("published_terms_block_automation"));
assert.equal(report.sources[1].productionReady, false);
assert.equal(report.permissionEvidenceVerified, true);
assert.throws(() => buildMarketDataReadiness({ sourceRegistry: {}, permissionRegistry, evidenceResult }), /source_registry_sources_required/);
const root = await mkdtemp(join(tmpdir(), "egx-readiness-evidence-"));
try {
  const failedEvidence = verifyApprovalEvidenceRegistrySync(permissionRegistry, { repositoryRoot: root });
  assert.equal(failedEvidence.ok, false);
  assert.match(failedEvidence.errors[0], /^source licensed: .*missing-approval.txt/);
  const failedReport = buildMarketDataReadiness({ sourceRegistry, permissionRegistry, evidenceResult: failedEvidence });
  assert.equal(failedReport.permissionEvidenceVerified, false);
  assert.deepEqual(failedReport.permissionEvidenceErrors, failedEvidence.errors);
  assert.deepEqual(failedReport.sources[0].permissionEvidenceErrors, failedEvidence.errors);
  assert.ok(failedReport.sources[0].blockers.includes("permission_evidence_not_verified"));
  assert.equal(failedReport.sources[0].permissions.collect.allowed, true);
  assert.deepEqual(failedReport.sources[1], report.sources[1]);
} finally {
  await rm(root, { recursive: true, force: true });
}

const catalogue = JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json", import.meta.url), "utf8"));
const catalogueReport = buildMarketDataReadiness({
  sourceRegistry: catalogue,
  permissionRegistry: await loadRegistry(),
  evidenceResult
});
const byId = new Map(catalogueReport.sources.map(source => [source.sourceId, source]));
for (const id of ["yahoo_yfinance", "egx_data_yahoo_frontend"]) {
  assert.ok(byId.get(id).blockers.includes("published_terms_block_automation"), id);
}
const sika = byId.get("sikafinance_egx_index_csv");
assert.ok(sika.blockers.includes("display_rights_not_verified"));
assert.equal(sika.displayRights, "not_verified; website states all rights reserved");
const twelveData = byId.get("twelve_data_global_api");
assert.ok(twelveData.blockers.includes("storage_rights_not_verified"));
assert.ok(twelveData.blockers.includes("display_rights_not_verified"));
for (const id of [
  "borsa_open_source_aggregator",
  "egxapi_unverified",
  "egid_authorized_distributor",
  "twelve_data_global_api",
  "egxlytics_greenedge"
]) {
  const source = byId.get(id);
  assert.ok(source.blockers.includes("automated_access_not_verified"), id);
  assert.ok(!source.blockers.includes("published_terms_block_automation"), id);
}
const tradingView = byId.get("tradingview_market_data");
assert.ok(tradingView.blockers.includes("display_rights_not_verified"));
assert.ok(!tradingView.blockers.includes("storage_rights_not_verified"));
assert.ok(byId.get("borsa_open_source_aggregator").blockers.includes("storage_rights_not_verified"));
const eodhd = byId.get("eodhd_global_api");
assert.ok(eodhd.blockers.includes("project_use_not_eligible"));
assert.ok(!eodhd.blockers.includes("published_terms_block_automation"));
assert.ok(!eodhd.blockers.includes("automated_access_not_verified"));
assert.ok(!eodhd.blockers.includes("display_rights_not_verified"));
for (const source of catalogueReport.sources.filter(row => row.automationStatus.startsWith("bounded_"))) {
  assert.ok(!source.blockers.includes("automated_access_not_verified"), source.sourceId);
  assert.ok(!source.blockers.includes("published_terms_block_automation"), source.sourceId);
}
console.log("Market-data readiness audit tests passed.");
