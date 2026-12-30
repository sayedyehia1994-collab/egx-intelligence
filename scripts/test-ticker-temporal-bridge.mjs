import assert from "node:assert/strict";
import { auditTickerTemporalBridge } from "./audit-ticker-temporal-bridge.mjs";

const reconciliation = { records: [
  { source_ticker: "SYN1", reuters_code: "SYN1.CA", isin: "EGS000000001", status: "verified_exact_reuters_and_isin" },
  { source_ticker: "SYN2", reuters_code: "SYN2.CA", isin: "EGS000000002", status: "verified_exact_reuters_and_isin" },
  { source_ticker: "SYN3", reuters_code: "SYN3.CA", isin: "EGS000000003", status: "not_in_current_official_directory" }
] };
const hash = "sha256:" + "a".repeat(64);
const claim = (recordId, instrumentId, identifierType, identifierValue, extra = {}) => ({
  recordId, instrumentId, identifierType, identifierValue,
  validFrom: "2026-01-01", validTo: null,
  knownFrom: "2026-01-02T00:00:00Z", knownTo: null,
  sourceId: "egx_official",
  sourceUrl: "https://egx.com.eg/synthetic-evidence",
  evidenceStatus: "byte_verified_primary",
  sourceDocumentHash: hash,
  sourceVerification: {
    sourceId: "egx_official",
    sourceUrl: "https://egx.com.eg/synthetic-evidence",
    publicationAt: "2026-01-02T00:00:00Z",
    retrievedAt: "2026-01-02T00:00:00Z",
    algorithm: "sha256",
    sha256: "a".repeat(64),
    byteLength: 64
  },
  ...extra
});
const register = { records: [
  claim("r1", "EGX:SYNTHETIC-1", "reuters_code", "SYN1.CA"),
  claim("i1", "EGX:SYNTHETIC-1", "isin", "EGS000000001"),
  claim("r2", "EGX:SYNTHETIC-2", "reuters_code", "SYN2.CA"),
  claim("i2", "EGX:SYNTHETIC-2", "isin", "EGS000000002")
] };
const context = { observationDate: "2026-12-24", asOf: "2026-12-30T08:00:00Z" };
const result = auditTickerTemporalBridge(reconciliation, register, context);
assert.equal(result.ok, true, JSON.stringify(result.errors));
assert.equal(result.summary.temporallyBoundResearchOnly, 2);
assert.equal(result.summary.blocked, 1);
assert.equal(result.summary.productionEligible, false);
assert.equal(result.records[0].instrument_id, "EGX:SYNTHETIC-1");
assert.equal(result.records[0].status, "temporal_identity_bound_research_only");
assert.equal(result.records[2].status, "blocked_current_snapshot_reconciliation");

// A present-day/current directory match does not create a historical valid-time claim.
const noHistory = auditTickerTemporalBridge(reconciliation, { records: [] }, context);
assert.equal(noHistory.records[0].status, "blocked_temporal_identity");
assert.equal(noHistory.records[0].reason, "reuters_code:missing_temporal_claim");

// Knowledge-time prevents using evidence that was learned after the decision cutoff.
const futureKnown = { records: register.records.map(row => ({ ...row, knownFrom: "2026-12-31T00:00:00Z" })) };
assert.equal(auditTickerTemporalBridge(reconciliation, futureKnown, context).records[0].reason, "reuters_code:missing_temporal_claim");

// Valid-time prevents backfilling a later listing into an earlier universe.
const laterListing = { records: register.records.map(row => ({ ...row, validFrom: "2026-12-25" })) };
assert.equal(auditTickerTemporalBridge(reconciliation, laterListing, context).records[0].reason, "reuters_code:missing_temporal_claim");

// Expired identifiers cannot be joined after their half-open valid interval.
const expired = { records: register.records.map(row => ({ ...row, validTo: "2026-12-24" })) };
assert.equal(auditTickerTemporalBridge(reconciliation, expired, context).records[0].reason, "reuters_code:missing_temporal_claim");

// Secondary/unverified evidence and missing hashes fail closed.
const unverified = { records: register.records.map(row => ({ ...row, evidenceStatus: "secondary" })) };
assert.equal(auditTickerTemporalBridge(reconciliation, unverified, context).records[0].reason, "reuters_code:primary_byte_verified_evidence_record_required");
const unhashed = { records: register.records.map(row => ({ ...row, sourceDocumentHash: null })) };
assert.equal(auditTickerTemporalBridge(reconciliation, unhashed, context).records[0].reason, "reuters_code:primary_byte_verified_evidence_record_required");

// Reuters and ISIN claims must converge on the same canonical instrument.
const mismatch = { records: [
  claim("r1", "EGX:SYNTHETIC-1", "reuters_code", "SYN1.CA"),
  claim("i1", "EGX:SYNTHETIC-OTHER", "isin", "EGS000000001")
] };
assert.equal(auditTickerTemporalBridge(reconciliation, mismatch, context).records[0].status, "blocked_identifier_pair_mismatch");

// Overlapping competing claims are rejected by the underlying temporal audit.
const conflict = { records: [...register.records, claim("r1-conflict", "EGX:SYNTHETIC-OTHER", "reuters_code", "SYN1.CA")] };
assert.equal(auditTickerTemporalBridge(reconciliation, conflict, context).ok, false);

// Duplicate active claims are ambiguous even when the register itself has no cross-instrument conflict.
const duplicate = { records: [...register.records, claim("r1-copy", "EGX:SYNTHETIC-1", "reuters_code", "SYN1.CA")] };
assert.equal(auditTickerTemporalBridge(reconciliation, duplicate, context).records[0].reason, "reuters_code:ambiguous_temporal_claim");

// A status label or a plausible-looking hash without a verifier attestation is not evidence.
const statusOnly = { records: register.records.map(row => ({ ...row, sourceVerification: null })) };
assert.equal(auditTickerTemporalBridge(reconciliation, statusOnly, context).records[0].reason, "reuters_code:primary_byte_verified_evidence_record_required");

// The attested URL and digest must exactly match the claim's source and document hash.
const wrongUrl = { records: register.records.map(row => ({ ...row, sourceVerification: { ...row.sourceVerification, sourceUrl: "https://fra.gov.eg/other-document" } })) };
assert.equal(auditTickerTemporalBridge(reconciliation, wrongUrl, context).records[0].reason, "reuters_code:primary_byte_verified_evidence_record_required");
const wrongDigest = { records: register.records.map(row => ({ ...row, sourceVerification: { ...row.sourceVerification, sha256: "b".repeat(64) } })) };
assert.equal(auditTickerTemporalBridge(reconciliation, wrongDigest, context).records[0].reason, "reuters_code:primary_byte_verified_evidence_record_required");

// A claim cannot be known before the verifier actually retrieved the source bytes.
const prematureKnowledge = { records: register.records.map(row => ({ ...row, knownFrom: "2026-01-01T00:00:00Z" })) };
assert.equal(auditTickerTemporalBridge(reconciliation, prematureKnowledge, context).records[0].reason, "reuters_code:primary_byte_verified_evidence_record_required");

// Malformed current reconciliation rows must be blocked, not crash the audit.
const malformedRows = { records: [null, { status: "verified_exact_reuters_and_isin", reuters_code: {}, isin: "EGS000000001" }] };
const malformedResult = auditTickerTemporalBridge(malformedRows, register, context);
assert.equal(malformedResult.ok, true);
assert.equal(malformedResult.records.every(row => row.status === "blocked_current_snapshot_reconciliation"), true);

assert.equal(auditTickerTemporalBridge(reconciliation, register, { observationDate: "not-a-date", asOf: context.asOf }).ok, false);
assert.equal(auditTickerTemporalBridge(reconciliation, register, { observationDate: context.observationDate, asOf: "2026-12-30" }).ok, false);
assert.equal(auditTickerTemporalBridge(reconciliation, register, { observationDate: context.observationDate, asOf: "2026-02-31T08:00:00Z" }).ok, false,
  "impossible calendar dates in knowledge cutoffs must be rejected");
console.log("Ticker/temporal identity bridge PASS: synthetic only; no snapshot-to-history inference; valid-time and knowledge-time enforced; all outputs research-only.");
