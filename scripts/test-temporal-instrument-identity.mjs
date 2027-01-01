import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mkdtemp, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validateTemporalIdentityLedger, resolveInstrumentIdentity } from "./validate-temporal-instrument-identity.mjs";

const emptyTemplate = JSON.parse(readFileSync("data/reference/temporal-instrument-identity-ledger.template.json", "utf8"));
assert.equal(emptyTemplate.ledger_status, "EMPTY_AWAITING_OFFICIAL_EFFECTIVE_DATED_EVIDENCE");
assert.equal(validateTemporalIdentityLedger(emptyTemplate).record_count, 0);
assert.equal(resolveInstrumentIdentity(emptyTemplate, { reutersCode: "ABUK", sessionDate: "2024-06-01", decisionAt: "2026-01-03T10:00:00+02:00" }).status, "IDENTITY_NOT_ESTABLISHED_AS_OF", "an empty template must never invent or admit identity");

const evidence = { source_url: "https://beta.egx.com.eg/en/listed/stocks", captured_at: "2026-01-02T09:00:00+02:00", capture_sha256: "a".repeat(64) };
const record = {
  record_id: "ABUK-2020-v1", reuters_code: "ABUK.CA", isin: "EGS38191C010", canonical_instrument_id: "EGS38191C010",
  valid_from: "2020-01-01", valid_to_exclusive: null,
  known_from: "2026-01-02T09:00:00+02:00", known_to_exclusive: null, evidence
};
const ledger = { schema_version: "1.0.0", records: [record] };
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{
  record_id: "INVALID-DATE", reuters_code: "ABUK.CA", isin: "EGS38191C010", canonical_instrument_id: "EGS38191C010",
  valid_from: "2026-02-30", valid_to_exclusive: null, known_from: "2026-01-02T09:00:00+02:00", known_to_exclusive: null,
  evidence: { source_url: "https://beta.egx.com.eg/en/listed/stocks", captured_at: "2026-01-02T09:00:00+02:00", capture_sha256: "a".repeat(64) }
}] }), /Invalid effective-date interval/);
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{
  record_id: "INVALID-YEAR-ZERO", reuters_code: "ABUK.CA", isin: "EGS38191C010", canonical_instrument_id: "EGS38191C010",
  valid_from: "0000-01-01", valid_to_exclusive: null, known_from: "2026-01-02T09:00:00+02:00", known_to_exclusive: null,
  evidence: { source_url: "https://beta.egx.com.eg/en/listed/stocks", captured_at: "2026-01-02T09:00:00+02:00", capture_sha256: "a".repeat(64) }
}] }), /Invalid effective-date interval/);
for (const invalidTimestamp of ["2026-01-02T25:00:00+02:00", "2026-01-02T09:00:60+02:00", "2026-01-02T09:00:00+14:01", "2026-01-02T09:00:00+02:99", "2026-01-02T09:00:00"]) {
  assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{ ...record, known_from: invalidTimestamp }] }), /Invalid knowledge-time interval/);
}
assert.equal(validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{ ...record, valid_from: "0001-01-01" }] }).record_count, 1,
  "Gregorian year 0001 is valid and must not be shifted into 1901 by Date.UTC.");

assert.deepEqual(validateTemporalIdentityLedger(ledger), { valid: true, record_count: 1, unique_reuters_codes: 1, unique_isins: 1 });
const resolved = resolveInstrumentIdentity(ledger, { reutersCode: "ABUK", sessionDate: "2024-06-01", decisionAt: "2026-01-03T10:00:00+02:00" });
assert.equal(resolved.status, "IDENTITY_RESOLVED_BYTE_VERIFICATION_REQUIRED");
assert.equal(resolved.identityResolved, true);
assert.equal(resolved.eligible, false, "metadata resolution must not imply byte-verified or admission eligibility");
assert.equal(resolveInstrumentIdentity(ledger, { reutersCode: "ABUK", sessionDate: "2024-06-01", decisionAt: "2025-12-31T10:00:00+02:00" }).status, "IDENTITY_NOT_ESTABLISHED_AS_OF");
assert.equal(resolveInstrumentIdentity(ledger, { reutersCode: "ABUK", sessionDate: "2019-12-31", decisionAt: "2026-01-03T10:00:00+02:00" }).status, "IDENTITY_NOT_ESTABLISHED_AS_OF");

const renamed = { ...record, record_id: "ABUK-OLD-v1", reuters_code: "ABUK.CA", isin: "EGS38191C010", canonical_instrument_id: "EGS38191C010", valid_from: "2010-01-01", valid_to_exclusive: "2020-01-01", known_from: "2026-01-02T09:00:00+02:00" };
const current = { ...record, record_id: "ABUK-NEW-v1", valid_from: "2020-01-01" };
assert.equal(validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [renamed, current] }).record_count, 2, "non-overlapping ticker epochs are valid");

const nextEpoch = { ...record, record_id: "ABUK-NEXT-EPOCH", isin: "EGS38192C018", canonical_instrument_id: "EGS38192C018", valid_from: "2020-01-01", valid_to_exclusive: "2030-01-01" };
assert.equal(validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [renamed, nextEpoch] }).record_count, 2,
  "half-open effective intervals may meet exactly at valid_to_exclusive without overlapping");
assert.equal(resolveInstrumentIdentity({ schema_version: "1.0.0", records: [renamed, nextEpoch] },
  { reutersCode: "ABUK", sessionDate: "2019-12-31", decisionAt: "2026-01-03T10:00:00+02:00" }).canonical_instrument_id, "EGS38191C010");
assert.equal(resolveInstrumentIdentity({ schema_version: "1.0.0", records: [renamed, nextEpoch] },
  { reutersCode: "ABUK", sessionDate: "2020-01-01", decisionAt: "2026-01-03T10:00:00+02:00" }).canonical_instrument_id, "EGS38192C018",
  "the exact effective boundary belongs only to the new identity epoch");

const correctedOld = { ...record, record_id: "ABUK-AS-KNOWN-OLD", isin: "EGS38191C010", canonical_instrument_id: "EGS38191C010", known_from: "2026-01-02T09:00:00+02:00", known_to_exclusive: "2026-01-05T09:00:00+02:00" };
const correctedNew = { ...record, record_id: "ABUK-AS-KNOWN-CORRECTED", isin: "EGS38192C018", canonical_instrument_id: "EGS38192C018", known_from: "2026-01-05T09:00:00+02:00", evidence: { ...evidence, captured_at: "2026-01-05T09:00:00+02:00" } };
const correctedLedger = { schema_version: "1.0.0", records: [correctedOld, correctedNew] };
assert.equal(resolveInstrumentIdentity(correctedLedger, { reutersCode: "ABUK", sessionDate: "2024-06-01", decisionAt: "2026-01-04T10:00:00+02:00" }).canonical_instrument_id, "EGS38191C010", "historical replay must retain the identity known at the earlier decision time");
assert.equal(resolveInstrumentIdentity(correctedLedger, { reutersCode: "ABUK", sessionDate: "2024-06-01", decisionAt: "2026-01-06T10:00:00+02:00" }).canonical_instrument_id, "EGS38192C018", "later corrections must apply only after their knowledge-time boundary");


const conflicting = { ...record, record_id: "ABUK-CONFLICT", isin: "EGS38192C018", canonical_instrument_id: "EGS38192C018" };
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [record, conflicting] }), /Conflicting bitemporal identity/);
const reusedIsin = { ...record, record_id: "OTHER-CODE", reuters_code: "XYZ.CA" };
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [record, reusedIsin] }), /maps to multiple Reuters codes/);
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{ ...record, evidence: { ...evidence, source_url: "https://example.com" } }] }), /approved official EGX HTTPS hostname/);
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{ ...record, evidence: { ...evidence, captured_at: "2026-01-03T09:00:00+02:00" } }] }), /cannot be known before it was captured/);
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{ ...record, valid_to_exclusive: "2019-01-01" }] }), /Empty effective-date interval/);
assert.throws(() => validateTemporalIdentityLedger({ schema_version: "1.0.0", records: [{ ...record, isin: "EGS12345C010", canonical_instrument_id: "EGS12345C010" }] }), /checksum-valid Egyptian ISIN/);
const validatorPath = fileURLToPath(new URL("./validate-temporal-instrument-identity.mjs", import.meta.url));
const cliDir = await mkdtemp(join(tmpdir(), "temporal identity cli "));
const cliAlias = join(cliDir, "identity alias.mjs");
await symlink(validatorPath, cliAlias);
let cliExit = 0;
try { execFileSync(process.execPath, [cliAlias], { stdio: "pipe" }); }
catch (error) { cliExit = error.status; }
assert.equal(cliExit, 1, "missing validator arguments must fail rather than silently succeeding through a symlink alias");

console.log("Temporal instrument identity contract PASS: effective-time + knowledge-time resolution, conflict quarantine, official evidence and checksum validation.");
