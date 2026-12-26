import assert from "node:assert/strict";
import { buildFinancialComparabilityAudit, validateSectorEvidenceRegistry } from "./audit-financial-comparability.mjs";

const registry = {
  schema_version: 1,
  observed_at: "2026-12-26",
  records: [
    { ticker: "AAA", canonical_id: "EGS000000001", status: "verified", sector_code: "real_estate", sector_label: "Real Estate", sector_source_url: "https://beta.egx.com.eg/en/market?annTab=members", source_type: "egx_market_summary" },
    { ticker: "BBB", canonical_id: "EGS000000002", status: "verified", sector_code: "real_estate", sector_label: "Real Estate", sector_source_url: "https://beta.egx.com.eg/en/market?annTab=members", source_type: "egx_market_summary" },
    { ticker: "CCC", canonical_id: "EGS000000003", status: "verified", sector_code: "fintech", sector_label: "Fintech", sector_source_url: "https://beta.egx.com.eg/en/market?annTab=members", source_type: "egx_market_summary" },
    { ticker: "DDD", canonical_id: "EGS000000004", status: "unverified", sector_code: null, sector_label: null, sector_source_url: null, source_type: null }
  ]
};
const base = {
  reporting_basis: "consolidated", currency: "EGP", unit_scale: 1,
  audit_status: "audited",
  period: { start: "2025-01-01", end: "2025-12-31", kind: "annual" }
};
const peer = (ticker, canonical_id, overrides = {}) => ({ ...base, ticker, canonical_id, ...overrides,
  period: { ...base.period, ...(overrides.period || {}) } });

assert.deepEqual(validateSectorEvidenceRegistry(registry), []);
const sameSectorPeers = buildFinancialComparabilityAudit([
  peer("AAA", "EGS000000001"), peer("BBB", "EGS000000002")
], registry);
assert.equal(sameSectorPeers.eligible_cohorts.length, 1);
assert.equal(sameSectorPeers.eligible_cohorts[0].members.length, 2);
assert.equal(sameSectorPeers.eligible_cohorts[0].sector_code, "real_estate");
assert.equal(sameSectorPeers.excluded_count, 0);

const mixedBasis = buildFinancialComparabilityAudit([
  peer("AAA", "EGS000000001"), peer("BBB", "EGS000000002", { reporting_basis: "standalone" })
], registry);
assert.equal(mixedBasis.eligible_cohorts.length, 0);
assert.equal(mixedBasis.excluded_count, 2);
assert.ok(mixedBasis.excluded.every(item => item.reasons.includes("no_peer_in_exact_sector_basis_currency_unit_period_cohort")));

const mixedSector = buildFinancialComparabilityAudit([
  peer("AAA", "EGS000000001"), peer("CCC", "EGS000000003")
], registry);
assert.equal(mixedSector.eligible_cohorts.length, 0);
assert.equal(mixedSector.excluded_count, 2);

const unverifiedIssuer = buildFinancialComparabilityAudit([
  peer("DDD", "EGS000000004"), peer("AAA", "EGS000000001")
], registry);
assert.ok(unverifiedIssuer.excluded.some(item => item.ticker === "DDD" && item.reasons.includes("sector_unverified")));

const identityMismatch = buildFinancialComparabilityAudit([
  peer("AAA", "EGS000000002"), peer("BBB", "EGS000000002")
], registry);
assert.ok(identityMismatch.excluded.some(item => item.reasons.includes("sector_evidence_identity_not_uniquely_matched")));

const callerSuppliedFakeProof = buildFinancialComparabilityAudit([
  peer("NOPE", "EGS000000099", { sector_code: "real_estate", sector_source_url: "https://example.com/fake" }),
  peer("AAA", "EGS000000001")
], registry);
assert.ok(callerSuppliedFakeProof.excluded.some(item => item.ticker === "NOPE" && item.reasons.includes("sector_evidence_identity_not_uniquely_matched")));

const tamperedRegistry = structuredClone(registry);
tamperedRegistry.records[0].sector_source_url = "https://example.com/fake";
assert.ok(validateSectorEvidenceRegistry(tamperedRegistry).includes("sector_evidence_source_not_official_egx"));

const unverifiedWithSector = structuredClone(registry);
unverifiedWithSector.records[3].sector_code = "real_estate";
assert.ok(validateSectorEvidenceRegistry(unverifiedWithSector).includes("unverified_sector_must_not_carry_classification"));

const unaudited = buildFinancialComparabilityAudit([
  peer("AAA", "EGS000000001", { audit_status: "management" }), peer("BBB", "EGS000000002")
], registry);
assert.ok(unaudited.excluded.some(item => item.reasons.includes("audited_source_required")));

const mismatchedPeriod = buildFinancialComparabilityAudit([
  peer("AAA", "EGS000000001"), peer("BBB", "EGS000000002", { period: { end: "2025-06-30", kind: "half_year" } })
], registry);
assert.equal(mismatchedPeriod.eligible_cohorts.length, 0);

const mismatchedScale = buildFinancialComparabilityAudit([
  peer("AAA", "EGS000000001"), peer("BBB", "EGS000000002", { unit_scale: 1000 })
], registry);
assert.equal(mismatchedScale.eligible_cohorts.length, 0);

const missingRecords = buildFinancialComparabilityAudit([], registry);
assert.equal(missingRecords.valid, false);
assert.ok(missingRecords.errors.includes("records_required"));

const missingRegistry = buildFinancialComparabilityAudit([peer("AAA", "EGS000000001")], null);
assert.equal(missingRegistry.valid, false);
assert.ok(missingRegistry.errors.includes("sector_evidence_registry_invalid"));

console.log("Financial comparability gates PASS: EGX registry identity, provenance, verified sector, audited basis, currency, scale, and exact period.");
