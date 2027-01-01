import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdtemp, symlink, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { evaluateMarketDataAdmission as rawEvaluateMarketDataAdmission } from "./market-data-admission-gate.mjs";

const registry = JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json", import.meta.url), "utf8"));
const bytes = Buffer.from("official EGX directory fixture bytes");
const sha = createHash("sha256").update(bytes).digest("hex");
const directoryBytes = Buffer.from("synthetic retained official directory capture bytes");
const directorySha = createHash("sha256").update(directoryBytes).digest("hex");
const permissionEvidenceRoot = await mkdtemp(join(tmpdir(), "market-admission-permission-"));
await mkdir(join(permissionEvidenceRoot, "evidence"), { recursive: true });
const permissionEvidenceBytes = Buffer.from("synthetic source permission evidence; not a real approval");
await writeFile(join(permissionEvidenceRoot, "evidence/permission.txt"), permissionEvidenceBytes);
await writeFile(join(permissionEvidenceRoot, "evidence/identity.pdf"), bytes);
await writeFile(join(permissionEvidenceRoot, "evidence/official-directory.bin"), directoryBytes);
const calendarEvidenceBytes = Buffer.from("synthetic official EGX calendar evidence; not a real exchange calendar");
await writeFile(join(permissionEvidenceRoot, "evidence/calendar.pdf"), calendarEvidenceBytes);
const calendarEvidenceSha = createHash("sha256").update(calendarEvidenceBytes).digest("hex");
const permissionEvidenceSha = createHash("sha256").update(permissionEvidenceBytes).digest("hex");
const reconciliationReport = {
  source: { retrieved_at: "2026-12-28T10:00:00+02:00", capture_sha256: directorySha, capture_byte_length: directoryBytes.length, source_document_path: "evidence/official-directory.bin" },
  records: [
    { reuters_code: "ABUK.CA", status: "verified_exact_reuters_and_isin", canonical_instrument_id: "EGS38191C010" },
    { reuters_code: "COMI.CA", status: "verified_exact_reuters_and_isin", canonical_instrument_id: "EGS60121C018" }
  ]
};
const snapshot = {
  sourceId: "datacedar_free",
  retrievedAt: "2026-12-29T09:00:00+02:00",
  knowledgeAt: "2026-12-29T08:59:00+02:00",
  observedThrough: "2026-12-28T15:00:00+02:00",
  rawSha256: sha,
  byteLength: bytes.length,
  sourceDocumentPath: "evidence/identity.pdf",
  coverageCheck: { checkedAt: "2026-12-29T09:01:00+02:00", requestedCount: 2, returnedCount: 2, missingTickers: [], sameSession: true, asOf: "2026-12-28T15:00:00+02:00" }
};

const temporalIdentityLedger = {
  schema_version: "1.0.0",
  records: [
    { record_id: "ABUK-v1", reuters_code: "ABUK.CA", isin: "EGS38191C010", canonical_instrument_id: "EGS38191C010", valid_from: "2000-01-01", valid_to_exclusive: null, known_from: "2026-12-28T09:00:00+02:00", known_to_exclusive: null, evidence: { source_url: "https://beta.egx.com.eg/en/listed/stocks", captured_at: "2026-12-28T09:00:00+02:00", capture_sha256: sha } },
    { record_id: "COMI-v1", reuters_code: "COMI.CA", isin: "EGS60121C018", canonical_instrument_id: "EGS60121C018", valid_from: "2000-01-01", valid_to_exclusive: null, known_from: "2026-12-28T09:00:00+02:00", known_to_exclusive: null, evidence: { source_url: "https://beta.egx.com.eg/en/listed/stocks", captured_at: "2026-12-28T09:00:00+02:00", capture_sha256: sha } }
  ]
};
const identityByteVerification = {
  schema_version: "1.0.0", verified: true, record_count: 2, verified_count: 2, verification_method: "sha256_of_retained_original_bytes", verified_at: "2026-12-28T10:00:00+02:00",
  records: [
    { record_id: "ABUK-v1", verified: true, source_url: "https://beta.egx.com.eg/en/listed/stocks", sha256: sha, byte_length: bytes.length, source_document_path: "evidence/identity.pdf", verified_at: "2026-12-28T10:00:00+02:00" },
    { record_id: "COMI-v1", verified: true, source_url: "https://beta.egx.com.eg/en/listed/stocks", sha256: sha, byte_length: bytes.length, source_document_path: "evidence/identity.pdf", verified_at: "2026-12-28T10:00:00+02:00" }
  ]
};
const permissionRegistry = {
  schemaVersion: "1.0.0",
  policy: "fail_closed_independent_source_permission_keys",
  uses: ["collect", "store", "process", "display", "redistribute"],
  defaultDecision: "denied",
  sources: [{
    id: "datacedar_free", name: "DataCedar free API tier", class: "third_party_market_data",
    reason: "Synthetic test fixture with narrowly scoped internal research approval.",
    approval: { evidenceUrl: "https://example.com/permission-letter", evidenceDocumentPath: "evidence/permission.txt", evidenceSha256: permissionEvidenceSha, reviewer: "test fixture", reviewedAt: "2026-12-28", scope: "bounded internal research only", uses: ["collect", "store", "process"] },
    uses: { collect: "approved", store: "approved", process: "approved", display: "denied", redistribute: "denied" }
  }]
};
const actualPermissionRegistry = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
const sessionDecisionFor = date => ({
  sessionDate: date, decision: "confirmed_trading", confirmed: true,
  evidenceUrl: "https://beta.egx.com.eg/en/market-data/trading-calendar",
  reviewer: "synthetic test reviewer", reviewedAt: date,
  sourceDocumentPath: "evidence/calendar.pdf", sourceSha256: calendarEvidenceSha, sourceByteLength: calendarEvidenceBytes.length
});
const evaluateMarketDataAdmission = args => rawEvaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", temporalIdentityLedger, identityByteVerification, permissionRegistry,
  repositoryRoot: permissionEvidenceRoot, marketSessionDate: "2026-12-28",
  marketSessionDecision: sessionDecisionFor(args.marketSessionDate ?? "2026-12-28"),
  ...args
});

const rightsReview = {
  reviewed: true,
  reviewedAt: "2026-12-28T12:00:00+02:00",
  termsVersion: "provider-terms-reviewed-2026-12-28",
  storageAllowed: true,
  boundedQueryOnly: true,
  displayAllowed: false,
  redistributionAllowed: false
};
const validAdmissionArgs = {
  reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
};
const research = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", requestedTickers: ["ABUK", "COMI"], ...validAdmissionArgs
});
assert.equal(research.status, "ELIGIBLE_FOR_BOUNDED_INTERNAL_RESEARCH");
assert.equal(research.eligibleForResearch, true);
assert.equal(research.eligibleForProduction, false);
assert.equal(research.eligibleForProductionReview, false);
assert.equal(research.productionApprovalGranted, false);
assert.equal(research.blockers.length, 0);

assert.ok(research.gates.some(gate => gate.id === "raw_snapshot_bytes" && gate.passed),
  "raw snapshot provenance must be backed by retained bytes, not hash metadata alone");

assert.ok(research.gates.some(gate => gate.id === "identity_capture_bytes" && gate.passed),
  "official directory capture provenance must be re-read from its own retained original bytes");
const missingDirectoryCapture = evaluateMarketDataAdmission({
  ...validAdmissionArgs,
  requestedTickers: ["ABUK", "COMI"],
  reconciliationReport: { ...reconciliationReport, source: { ...reconciliationReport.source, source_document_path: "evidence/missing-directory.bin" } }
});
assert.ok(missingDirectoryCapture.blockers.some(gate => gate.gate === "identity_capture_bytes" &&
  gate.reason.includes("unavailable_or_unsafe")),
  "a directory capture hash without its retained original bytes must be blocked independently");
const tamperedDirectoryCapture = evaluateMarketDataAdmission({
  ...validAdmissionArgs,
  requestedTickers: ["ABUK", "COMI"],
  reconciliationReport: { ...reconciliationReport, source: { ...reconciliationReport.source, capture_sha256: sha } }
});
assert.ok(tamperedDirectoryCapture.blockers.some(gate => gate.gate === "identity_capture_bytes" &&
  gate.reason.includes("sha256_mismatch")),
  "directory capture bytes must be checked against the capture hash, not snapshot or identity hashes");

const missingRetainedSnapshot = evaluateMarketDataAdmission({
  ...validAdmissionArgs,
  requestedTickers: ["ABUK", "COMI"],
  snapshot: { ...snapshot, sourceDocumentPath: "evidence/missing-snapshot.bin" }
});
assert.ok(missingRetainedSnapshot.blockers.some(gate => gate.gate === "raw_snapshot_bytes" &&
  gate.reason.includes("unavailable_or_unsafe")),
  "a snapshot hash without its retained original bytes must be blocked");

// The admission gate re-reads retained bytes itself; a forged verification JSON
// cannot override a missing, changed, or repository-escaping evidence file.
await writeFile(join(permissionEvidenceRoot, "evidence/identity.pdf"), Buffer.from("tampered identity bytes"));
const tamperedIdentityBytes = evaluateMarketDataAdmission({ requestedTickers: ["ABUK"], ...validAdmissionArgs });
assert.ok(tamperedIdentityBytes.blockers.some(x => x.gate === "identity_bytes:ABUK.CA" && x.reason.includes("sha256_mismatch")), JSON.stringify(tamperedIdentityBytes.blockers));
assert.ok(tamperedIdentityBytes.blockers.some(x => x.gate === "raw_snapshot_bytes" && x.reason.includes("sha256_mismatch")),
  "changing retained snapshot bytes must independently fail raw snapshot provenance verification");
await writeFile(join(permissionEvidenceRoot, "evidence/identity.pdf"), bytes);

const traversalIdentityBytes = evaluateMarketDataAdmission({
  identityByteVerification: { ...identityByteVerification, records: identityByteVerification.records.map(record =>
    record.record_id === "ABUK-v1" ? { ...record, source_document_path: "../identity.pdf" } : record) },
  requestedTickers: ["ABUK"], ...validAdmissionArgs
});
assert.ok(traversalIdentityBytes.blockers.some(x => x.gate === "identity_bytes:ABUK.CA" && x.reason.includes("unsafe_segments")), JSON.stringify(traversalIdentityBytes.blockers));

const outsideIdentityPath = permissionEvidenceRoot + "-outside.pdf";
await writeFile(outsideIdentityPath, bytes);
await symlink(outsideIdentityPath, join(permissionEvidenceRoot, "evidence/identity-escape.pdf"));
const symlinkIdentityBytes = evaluateMarketDataAdmission({
  identityByteVerification: { ...identityByteVerification, records: identityByteVerification.records.map(record =>
    record.record_id === "ABUK-v1" ? { ...record, source_document_path: "evidence/identity-escape.pdf" } : record) },
  requestedTickers: ["ABUK"], ...validAdmissionArgs
});
assert.ok(symlinkIdentityBytes.blockers.some(x => x.gate === "identity_bytes:ABUK.CA" && x.reason.includes("escapes_repository_root")), JSON.stringify(symlinkIdentityBytes.blockers));

const forgedPermissionRegistry = structuredClone(permissionRegistry);
forgedPermissionRegistry.sources[0].approval.evidenceSha256 = "0".repeat(64);
const forgedPermissionAdmission = evaluateMarketDataAdmission({ permissionRegistry: forgedPermissionRegistry });
assert.equal(forgedPermissionAdmission.status, "BLOCKED");
assert.ok(forgedPermissionAdmission.blockers.some(x => x.gate === "source_permission_evidence" && x.reason.includes("sha256_mismatch")));


// Independent source keys must block an otherwise valid rights-review fixture.
const permissionBlocked = rawEvaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport, requestedTickers: ["ABUK", "COMI"],
  snapshot, rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2,
  marketSessionDate: "2026-12-28", marketSessionDecision: sessionDecisionFor("2026-12-28"), temporalIdentityLedger, identityByteVerification,
  permissionRegistry: actualPermissionRegistry
});
assert.equal(permissionBlocked.status, "BLOCKED", "rights-review metadata must not override the independent denied source keys");
assert.ok(permissionBlocked.blockers.some(x => x.gate === "source_permission:collect"));
assert.ok(permissionBlocked.blockers.some(x => x.gate === "source_permission:store"));
assert.ok(permissionBlocked.blockers.some(x => x.gate === "source_permission:process"));
assert.ok(!permissionBlocked.blockers.some(x => x.gate === "source_permission:display"), "internal research does not require display permission");

const noCoverage = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK", "COMI"], snapshot: { ...snapshot, coverageCheck: undefined }, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(noCoverage.blockers.some(x => x.gate === "coverage_completeness"));

const production = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "production", maxStalenessDays: 2
});
assert.equal(production.status, "BLOCKED");
assert.ok(production.blockers.some(x => x.gate === "full_universe_scope"),
  "production review must reject a reconciliation report that does not prove the complete authoritative EGX universe");
assert.ok(production.blockers.some(x => x.gate === "production_source_approval"));
assert.ok(production.blockers.some(x => x.gate === "display_rights"));
assert.equal(production.gates.find(x => x.id === "redistribution_rights")?.passed, true, "production display must not imply raw redistribution; explicitly disabled redistribution is acceptable");
assert.ok(!production.blockers.some(x => x.gate === "source_permission:redistribute"), "a disabled redistribution path must not require redistribution permission");
assert.ok(production.blockers.some(x => x.gate === "source_permission:display"), "production admission requires explicit display permission");

const claimedFullUniverseSubset = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free",
  reconciliationReport: {
    ...reconciliationReport,
    coverage_assessment: {
      status: "VERIFIED_FULL_UNIVERSE",
      source_master_is_authoritative_egx_point_in_time_universe: true,
      source_master_symbols: 2,
      exact_reuters_code_matches: 2,
      checksum_valid_exact_matches_provisional: 2,
      source_symbols_not_in_official_directory: 0,
      source_symbols_blocked_or_ambiguous: 0,
      official_unique_reuters_codes: 2,
      official_codes_not_in_source_master: 0,
      full_universe_coverage_claim_permitted: true
    }
  },
  requestedTickers: ["ABUK"], snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "production", maxStalenessDays: 2
});
assert.ok(claimedFullUniverseSubset.blockers.some(x => x.gate === "full_universe_scope"),
  "even a positive universe attestation cannot let a caller request only a subset and claim full-market production coverage");

const spoofedProductionRegistry = {
  ...registry,
  sources: registry.sources.map(source => source.id === "datacedar_free" ? { ...source, automation_status: "production_approved" } : source)
};
const spoofedProduction = evaluateMarketDataAdmission({
  registry: spoofedProductionRegistry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK", "COMI"], snapshot, rightsReview: { ...rightsReview, displayAllowed: true, redistributionAllowed: true },
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "production", maxStalenessDays: 2
});
assert.ok(spoofedProduction.blockers.some(x => x.gate === "storage_rights_scope"));
assert.ok(spoofedProduction.blockers.some(x => x.gate === "display_rights"));
assert.ok(spoofedProduction.blockers.some(x => x.gate === "redistribution_rights"));
assert.ok(spoofedProduction.blockers.some(x => x.gate === "source_permission:redistribute"), "display approval must not authorize raw redistribution");
assert.ok(registry.sources.every(source => source.automation_status !== "production_approved"), "no current registry source is production-approved");

const officialUnverified = evaluateMarketDataAdmission({
  registry, sourceId: "egx_official", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot: { ...snapshot, sourceId: "egx_official" },
  rightsReview: { ...rightsReview, boundedQueryOnly: false },
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research"
});
assert.equal(officialUnverified.status, "BLOCKED");

const noIdentity = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["MISS"], snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research"
});
assert.ok(noIdentity.blockers.some(x => x.gate === "identity:MISS.CA"));

const duplicateIdentity = {
  ...reconciliationReport,
  records: [
    ...reconciliationReport.records,
    { reuters_code: "TMGH.CA", status: "verified_exact_reuters_and_isin", canonical_instrument_id: "EGS38191C010" }
  ]
};
const duplicate = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport: duplicateIdentity,
  requestedTickers: ["ABUK", "TMGH"], snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research"
});
assert.ok(duplicate.blockers.some(x => x.gate === "canonical_uniqueness"));

const future = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot: { ...snapshot, observedThrough: "2026-12-29T11:00:00+02:00" },
  rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research"
});
assert.ok(future.blockers.some(x => x.gate === "observation_cutoff"));

const stale = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot: { ...snapshot, observedThrough: "2026-12-20T15:00:00+02:00" },
  rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(stale.blockers.some(x => x.gate === "freshness"));

const noProvenance = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot: { ...snapshot, rawSha256: "not-a-hash", byteLength: 0 },
  rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research"
});
assert.ok(noProvenance.blockers.some(x => x.gate === "raw_provenance_hash"));
assert.ok(noProvenance.blockers.some(x => x.gate === "raw_provenance_length"));

const wrongSource = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot: { ...snapshot, sourceId: "yahoo_yfinance" },
  rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research"
});
assert.ok(wrongSource.blockers.some(x => x.gate === "snapshot_source_match"));

const noRights = evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot, rightsReview: { ...rightsReview, storageAllowed: false },
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research"
});
assert.ok(noRights.blockers.some(x => x.gate === "storage_rights"));

assert.throws(() => evaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", reconciliationReport,
  requestedTickers: ["ABUK"], snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "unknown"
}), /mode must be research or production/);


const noTemporalLedger = evaluateMarketDataAdmission({ registry, sourceId: "datacedar_free", temporalIdentityLedger: undefined, requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2 });
assert.ok(noTemporalLedger.blockers.some(x => x.gate === "temporal_identity_ledger"));
const noByteVerification = evaluateMarketDataAdmission({ registry, sourceId: "datacedar_free", identityByteVerification: undefined, requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2 });
assert.ok(noByteVerification.blockers.some(x => x.gate === "identity_byte_verification"));

const partialByteVerification = evaluateMarketDataAdmission({
  identityByteVerification: { ...identityByteVerification, records: identityByteVerification.records.slice(0, 1), record_count: 1, verified_count: 1 },
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(partialByteVerification.blockers.some(x => x.gate === "identity_byte_verification_completeness"));

const mismatchedTemporalIdentity = evaluateMarketDataAdmission({
  temporalIdentityLedger: { ...temporalIdentityLedger, records: temporalIdentityLedger.records.map(record => record.reuters_code === "ABUK.CA" ? { ...record, isin: "EGS60121C018", canonical_instrument_id: "EGS60121C018" } : record) },
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(mismatchedTemporalIdentity.blockers.some(x => x.gate === "temporal_identity:ABUK.CA"));
const mismatchedByteHash = evaluateMarketDataAdmission({
  identityByteVerification: { ...identityByteVerification, records: identityByteVerification.records.map(record => record.record_id === "ABUK-v1" ? { ...record, sha256: "f".repeat(64) } : record) },
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(mismatchedByteHash.blockers.some(x => x.gate === "identity_bytes:ABUK.CA"));
const futureSession = evaluateMarketDataAdmission({
  marketSessionDate: "2026-12-30", requestedTickers: ["ABUK"], reconciliationReport,
  snapshot: { ...snapshot, observedThrough: "2026-12-30T15:00:00+02:00",
    coverageCheck: { ...snapshot.coverageCheck, asOf: "2026-12-30T15:00:00+02:00" } },
  rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(futureSession.blockers.some(x => x.gate === "market_session_date" &&
  x.reason === "future_market_session_cannot_be_admitted_at_decision_time"),
  "future market sessions must not be admitted as completed observations");

const wrongSessionDate = evaluateMarketDataAdmission({
  marketSessionDate: "2026-12-27", requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(wrongSessionDate.blockers.some(x => x.gate === "market_session_date"));
const unconfirmedSession = evaluateMarketDataAdmission({
  marketSessionDecision: { ...sessionDecisionFor("2026-12-28"), decision: "candidate_requires_official_confirmation", confirmed: false },
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(unconfirmedSession.blockers.some(x => x.gate === "market_session_decision"));
const mismatchedSessionDecision = evaluateMarketDataAdmission({
  marketSessionDecision: sessionDecisionFor("2026-12-27"),
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(mismatchedSessionDecision.blockers.some(x => x.gate === "market_session_decision"));
const missingSessionDecision = rawEvaluateMarketDataAdmission({
  registry, sourceId: "datacedar_free", temporalIdentityLedger, identityByteVerification, permissionRegistry,
  repositoryRoot: permissionEvidenceRoot, marketSessionDate: "2026-12-28",
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(missingSessionDecision.blockers.some(x => x.gate === "market_session_decision"));
const untrustedCalendarEvidence = evaluateMarketDataAdmission({
  marketSessionDecision: { ...sessionDecisionFor("2026-12-28"), evidenceUrl: "https://example.com/calendar" },
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(untrustedCalendarEvidence.blockers.some(x => x.gate === "market_session_decision_evidence"));

const missingCalendarBytes = evaluateMarketDataAdmission({
  marketSessionDecision: { ...sessionDecisionFor("2026-12-28"), sourceDocumentPath: "evidence/missing-calendar.pdf" },
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(missingCalendarBytes.blockers.some(x => x.gate === "market_session_evidence_bytes" && x.reason.includes("unavailable_or_unsafe")));

const tamperedCalendarBytes = Buffer.from("tampered calendar bytes");
await writeFile(join(permissionEvidenceRoot, "evidence/calendar.pdf"), tamperedCalendarBytes);
const tamperedCalendar = evaluateMarketDataAdmission({
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(tamperedCalendar.blockers.some(x => x.gate === "market_session_evidence_bytes" && x.reason.includes("sha256_mismatch")));
await writeFile(join(permissionEvidenceRoot, "evidence/calendar.pdf"), calendarEvidenceBytes);

const escapingCalendarEvidence = evaluateMarketDataAdmission({
  marketSessionDecision: { ...sessionDecisionFor("2026-12-28"), sourceDocumentPath: "../calendar.pdf" },
  requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
  decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(escapingCalendarEvidence.blockers.some(x => x.gate === "market_session_evidence_bytes" && x.reason.includes("unsafe_segments")));

for (const impossibleDate of ["0000-01-01", "2026-02-31", "2026-04-31", "2026-13-01", "2026-00-10"]) {
  const invalidSession = evaluateMarketDataAdmission({
    marketSessionDate: impossibleDate, requestedTickers: ["ABUK"], reconciliationReport, snapshot, rightsReview,
    decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
  });
  assert.ok(invalidSession.blockers.some(x => x.gate === "market_session_date"),
    `impossible market session date must be blocked: ${impossibleDate}`);
}
const earlyYearSession = evaluateMarketDataAdmission({
  marketSessionDate: "0001-01-01", requestedTickers: ["ABUK"], reconciliationReport,
  snapshot: { ...snapshot, observedThrough: "0001-01-01T15:00:00+02:00",
    coverageCheck: { ...snapshot.coverageCheck, asOf: "0001-01-01T15:00:00+02:00" } },
  rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(!earlyYearSession.blockers.some(x => x.gate === "market_session_date"),
  "Gregorian year 0001 must pass calendar-date validation");
const leapDaySession = evaluateMarketDataAdmission({
  marketSessionDate: "2024-02-29", requestedTickers: ["ABUK"], reconciliationReport,
  snapshot: { ...snapshot, observedThrough: "2024-02-29T15:00:00+02:00",
    coverageCheck: { ...snapshot.coverageCheck, asOf: "2024-02-29T15:00:00+02:00" } },
  rightsReview, decisionAt: "2026-12-29T10:00:00+02:00", mode: "research", maxStalenessDays: 2
});
assert.ok(!leapDaySession.blockers.some(x => x.gate === "market_session_date"),
  "valid Gregorian leap day must pass calendar-date validation");

// A symlink alias with spaces must still invoke the CLI; it must not silently exit 0.
const cliPath = fileURLToPath(new URL("./market-data-admission-gate.mjs", import.meta.url));
const cliDir = await mkdtemp(join(tmpdir(), "market admission cli "));
const cliAlias = join(cliDir, "admission alias.mjs");
await symlink(cliPath, cliAlias);
let cliExit = 0;
try { execFileSync(process.execPath, [cliAlias], { stdio: "pipe" }); }
catch (error) { cliExit = error.status; }
assert.equal(cliExit, 1, "missing CLI arguments must fail rather than silently succeeding through a symlink alias");

await rm(permissionEvidenceRoot, { recursive: true, force: true });
await rm(permissionEvidenceRoot + "-outside.pdf", { force: true });
await rm(cliDir, { recursive: true, force: true });
console.log("Market data admission gate tests passed: byte-verified source permissions, rights, provenance, point-in-time, freshness and canonical identity fail closed.");
