import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifyTemporalIdentityEvidence } from "./verify-temporal-identity-evidence.mjs";
import { verifyCorporateActionIdentityBinding } from "./verify-corporate-action-identity-binding.mjs";

const bytes = Buffer.from("synthetic official EGX identity evidence fixture");
const sha256 = createHash("sha256").update(bytes).digest("hex");
const record = {
  record_id: "ABUK-IDENTITY-2026-01",
  reuters_code: "ABUK.CA",
  isin: "EGS38191C010",
  canonical_instrument_id: "EGS38191C010",
  valid_from: "2026-01-01",
  valid_to_exclusive: null,
  known_from: "2026-01-01T00:00:00Z",
  known_to_exclusive: null,
  evidence: {
    source_url: "https://beta.egx.com.eg/en/NewsDetails.aspx?NewsID=1",
    captured_at: "2026-01-01T00:00:00Z",
    capture_sha256: sha256
  }
};
const ledger = { schema_version: "1.0.0", records: [record] };
const event = {
  reutersCode: "ABUK",
  effectiveSession: "2026-02-02",
  decisionAt: "2026-03-01T00:00:00Z",
  instrumentId: "EGX:EGS38191C010"
};

const empty = verifyCorporateActionIdentityBinding({
  event,
  ledger: { schema_version: "1.0.0", records: [] },
  evidenceVerification: null
});
assert.equal(empty.status, "IDENTITY_NOT_ESTABLISHED_AS_OF");
assert.equal(empty.eventAdmissionEligible, false);

const lookAhead = verifyCorporateActionIdentityBinding({
  event,
  ledger: { schema_version: "1.0.0", records: [{ ...record, known_from: "2026-03-02T00:00:00Z" }] },
  evidenceVerification: null
});
assert.equal(lookAhead.status, "IDENTITY_NOT_ESTABLISHED_AS_OF", "identity learned after decisionAt must not leak backward");

const expired = verifyCorporateActionIdentityBinding({
  event: { ...event, effectiveSession: "2026-02-02" },
  ledger: { schema_version: "1.0.0", records: [{ ...record, valid_to_exclusive: "2026-02-01" }] },
  evidenceVerification: null
});
assert.equal(expired.status, "IDENTITY_NOT_ESTABLISHED_AS_OF", "identity outside its effective interval must not resolve");

const dir = await mkdtemp(join(tmpdir(), "egx-identity-binding-"));
try {
  const capturePath = join(dir, "identity-evidence.bin");
  await writeFile(capturePath, bytes);
  const evidenceVerification = await verifyTemporalIdentityEvidence({
    ledger,
    captures: { [record.record_id]: { path: capturePath, source_url: record.evidence.source_url } },
    verifiedAt: "2026-03-01T01:00:00Z"
  });
  assert.equal(evidenceVerification.records[0].verified, true);

  const mismatch = verifyCorporateActionIdentityBinding({
    event: { ...event, instrumentId: "EGX:EGS12345C010" },
    ledger,
    evidenceVerification
  });
  assert.equal(mismatch.status, "CANONICAL_INSTRUMENT_MISMATCH");

  const missingVerification = verifyCorporateActionIdentityBinding({
    event,
    ledger,
    evidenceVerification: { verification_method: "sha256_of_retained_original_bytes", verified_at: "2026-03-01T01:00:00Z", records: [] }
  });
  assert.equal(missingVerification.status, "IDENTITY_EVIDENCE_NOT_VERIFIED");

  const malformedVerification = verifyCorporateActionIdentityBinding({
    event, ledger,
    evidenceVerification: { verification_method: "sha256_of_retained_original_bytes", verified_at: "not-a-timestamp", records: {} }
  });
  assert.equal(malformedVerification.status, "IDENTITY_EVIDENCE_NOT_VERIFIED");

  const impossibleVerificationDate = verifyCorporateActionIdentityBinding({
    event, ledger,
    evidenceVerification: { ...evidenceVerification, verified_at: "2026-02-31T01:00:00Z" }
  });
  assert.equal(impossibleVerificationDate.status, "IDENTITY_EVIDENCE_NOT_VERIFIED",
    "impossible Gregorian dates in retained-byte verification timestamps must be rejected");

  const invalidVerificationOffset = verifyCorporateActionIdentityBinding({
    event, ledger,
    evidenceVerification: { ...evidenceVerification, verified_at: "2026-03-01T01:00:00+15:00" }
  });
  assert.equal(invalidVerificationOffset.status, "IDENTITY_EVIDENCE_NOT_VERIFIED",
    "out-of-range UTC offsets in retained-byte verification timestamps must be rejected");

  const accepted = verifyCorporateActionIdentityBinding({ event, ledger, evidenceVerification });
  assert.equal(accepted.status, "IDENTITY_BINDING_BYTE_VERIFIED_PENDING_EVENT_REVIEW");
  assert.equal(accepted.identityBindingVerified, true);
  assert.equal(accepted.eventAdmissionEligible, false, "identity verification must not silently admit the corporate event");
  assert.equal(accepted.canonicalInstrumentId, "EGS38191C010");
} finally {
  await rm(dir, { recursive: true, force: true });
}

console.log(JSON.stringify({
  status: "pass",
  cases: ["empty-ledger", "no-lookahead", "effective-interval", "canonical-mismatch", "missing-byte-verification", "verified-binding-still-pending-event-review"]
}));
