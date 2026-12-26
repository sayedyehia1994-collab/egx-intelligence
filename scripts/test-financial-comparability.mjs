import assert from "node:assert/strict";
import { buildFinancialComparabilityAudit } from "./audit-financial-comparability.mjs";

const base = {
  canonical_id: "EGS000000000", ticker: "AAA", sector_code: "real_estate",
  sector_source_url: "https://example.com/sector-classification",
  reporting_basis: "consolidated", currency: "EGP", unit_scale: 1,
  audit_status: "audited",
  period: { start: "2025-01-01", end: "2025-12-31", kind: "annual" }
};
const peer = (ticker, overrides = {}) => ({
  ...base, ticker, canonical_id: "EGS" + ticker.padEnd(9, "0"), ...overrides,
  period: { ...base.period, ...(overrides.period || {}) }
});

const sameSectorPeers = buildFinancialComparabilityAudit([
  peer("AAA"), peer("BBB")
]);
assert.equal(sameSectorPeers.eligible_cohorts.length, 1);
assert.equal(sameSectorPeers.eligible_cohorts[0].members.length, 2);
assert.equal(sameSectorPeers.excluded_count, 0);

const mixedBasis = buildFinancialComparabilityAudit([
  peer("AAA"), peer("BBB", { reporting_basis: "standalone" })
]);
assert.equal(mixedBasis.eligible_cohorts.length, 0);
assert.equal(mixedBasis.excluded_count, 2);
assert.ok(mixedBasis.excluded.every(item => item.reasons.includes("no_peer_in_exact_sector_basis_currency_unit_period_cohort")));

const mixedSector = buildFinancialComparabilityAudit([
  peer("AAA"), peer("BBB", { sector_code: "fintech" })
]);
assert.equal(mixedSector.eligible_cohorts.length, 0);
assert.equal(mixedSector.excluded_count, 2);

const missingSectorProof = buildFinancialComparabilityAudit([
  peer("AAA", { sector_code: null, sector_source_url: null }), peer("BBB")
]);
assert.ok(missingSectorProof.excluded.some(item => item.reasons.includes("sector_unverified") && item.reasons.includes("sector_source_missing")));

const unaudited = buildFinancialComparabilityAudit([
  peer("AAA", { audit_status: "management" }), peer("BBB")
]);
assert.ok(unaudited.excluded.some(item => item.reasons.includes("audited_source_required")));

const mismatchedPeriod = buildFinancialComparabilityAudit([
  peer("AAA"), peer("BBB", { period: { end: "2025-06-30", kind: "half_year" } })
]);
assert.equal(mismatchedPeriod.eligible_cohorts.length, 0);

const mismatchedScale = buildFinancialComparabilityAudit([
  peer("AAA"), peer("BBB", { unit_scale: 1000 })
]);
assert.equal(mismatchedScale.eligible_cohorts.length, 0);

const missingRecords = buildFinancialComparabilityAudit([]);
assert.equal(missingRecords.valid, false);
assert.ok(missingRecords.errors.includes("records_required"));

console.log("Financial comparability gates PASS: sourced sector, audited basis, currency, scale, and exact period.");
