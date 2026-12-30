import assert from "node:assert/strict";
import { auditTemporalInstrumentIdentity } from "./audit-temporal-instrument-identity.mjs";

const base = {
  recordId: "r1",
  instrumentId: "EGX:EGS38191C010",
  identifierType: "isin",
  identifierValue: "EGS38191C010",
  validFrom: "2020-01-01",
  validTo: null,
  knownFrom: "2026-12-30T08:00:00+02:00",
  knownTo: null,
  sourceId: "egx_official",
  sourceUrl: "https://beta.egx.com.eg/en/listed/stocks",
  evidenceStatus: "byte_verified_primary",
  sourceDocumentHash: "sha256:" + "a".repeat(64)
};
const clean = auditTemporalInstrumentIdentity({ records: [base] });
assert.equal(clean.ok, true);
assert.equal(clean.summary.productionEligible, false);

const aliasHistory = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "old", identifierType: "reuters_code", identifierValue: "OLDX.CA", validFrom: "2010-01-01", validTo: "2022-06-01" },
  { ...base, recordId: "new", identifierType: "reuters_code", identifierValue: "NEWX.CA", validFrom: "2022-06-01", validTo: null }
] });
assert.equal(aliasHistory.ok, true, "non-overlapping symbol history is valid");

const overlap = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "claim-a", identifierType: "reuters_code", identifierValue: "SAME.CA" },
  { ...base, recordId: "claim-b", instrumentId: "EGX:OTHER", identifierType: "reuters_code", identifierValue: "SAME.CA" }
] });
assert.equal(overlap.ok, false);
assert.equal(overlap.conflicts.length, 1);

const nonOverlappingKnowledge = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "old-knowledge", identifierType: "reuters_code", identifierValue: "SAME.CA", knownFrom: "2026-12-28T00:00:00Z", knownTo: "2026-12-29T00:00:00Z" },
  { ...base, recordId: "new-knowledge", instrumentId: "EGX:OTHER", identifierType: "reuters_code", identifierValue: "SAME.CA", knownFrom: "2026-12-29T00:00:00Z" }
] });
assert.equal(nonOverlappingKnowledge.ok, true, "superseded knowledge versions do not conflict");

const malformed = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "bad", validFrom: "2026-02-31", knownFrom: "2026-12-30T08:00:00" }
] });
assert.equal(malformed.ok, false);
assert.ok(malformed.errors.some(x => x.includes("real YYYY-MM-DD")));
assert.ok(malformed.errors.some(x => x.includes("timezone-aware")));

const impossibleTimestamp = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "impossible-timestamp", knownFrom: "2026-02-31T08:00:00Z" }
] });
assert.equal(impossibleTimestamp.ok, false, "impossible Gregorian dates in timestamps must be rejected");

const invalidClock = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "invalid-clock", knownFrom: "2026-12-30T24:00:00Z" }
] });
assert.equal(invalidClock.ok, false, "out-of-range clock fields must be rejected");

const invalidOffset = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "invalid-offset", knownFrom: "2026-12-30T08:00:00+15:00" }
] });
assert.equal(invalidOffset.ok, false, "out-of-range timezone offsets must be rejected");

const unverified = auditTemporalInstrumentIdentity({ records: [
  { ...base, recordId: "unverified", evidenceStatus: "secondary_reproduction", sourceDocumentHash: null }
] });
assert.equal(unverified.ok, true, "research records may be retained without being promoted");
assert.equal(unverified.summary.productionEligible, false);
assert.equal(unverified.summary.unverifiedEvidenceRecords, 1);
assert.equal(unverified.summary.missingDocumentHashes, 1);

console.log("Temporal instrument identity audit PASS: valid-time and knowledge-time intervals, symbol history, conflicts, and fail-closed production boundary.");
