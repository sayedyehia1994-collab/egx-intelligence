import assert from "node:assert/strict";
import { buildMarketDataReadiness } from "./audit-market-data-readiness.mjs";

const sourceRegistry = { sources: [
  { id: "licensed", name: "Licensed feed", class: "test", automation_status: "approved", storage_rights: "authorized", display_rights: "authorized", url: "https://example.test" },
  { id: "blocked", name: "Blocked feed", class: "test", automation_status: "blocked_by_published_terms", storage_rights: "not_verified", display_rights: "not_verified" }
]};
const permissionRegistry = {
  schemaVersion: "1.0.0",
  policy: "fail_closed_independent_source_permission_keys",
  defaultDecision: "denied",
  sources: [
    { id: "licensed", uses: { collect: "approved", store: "approved", process: "approved", display: "approved", redistribute: "denied" } },
    { id: "blocked", uses: { collect: "prohibited", store: "denied", process: "denied", display: "denied", redistribute: "denied" } }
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
console.log("Market-data readiness audit tests passed.");
