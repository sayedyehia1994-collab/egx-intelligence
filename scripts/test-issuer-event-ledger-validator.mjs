import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { validateIssuerEventLedger } from "./validate-issuer-event-ledger.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "egx-event-ledger-"));
try {
  const evidencePath = "evidence/issuer-announcement.txt";
  fs.mkdirSync(path.join(root, "evidence"), { recursive: true });
  const bytes = Buffer.from("synthetic primary-document fixture; not a real issuer event");
  fs.writeFileSync(path.join(root, evidencePath), bytes);
  const evidence = {
    sourceUrl: "https://issuer.example/announcement",
    documentTitle: "Synthetic fixture only",
    publishedAt: "2026-01-02",
    capturedAt: "2026-01-02T10:00:00Z",
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    byteLength: bytes.length,
    retainedPath: evidencePath,
    reviewedBy: "test",
    reviewedAt: "2026-01-02T11:00:00Z"
  };
  const instruments = { records: [{ instrumentId: "TEST-EQ-1", instrumentFamily: "equity", validFrom: "2020-01-01", validTo: "2030-12-31" }] };
  const baseEvent = {
    eventId: "SYNTHETIC-1",
    instrumentId: "TEST-EQ-1",
    eventType: "cash_dividend",
    publicationDate: "2026-01-02",
    recordDate: "2026-01-05",
    exDate: "2026-01-06",
    paymentDate: "2026-01-20",
    reviewStatus: "synthetic_fixture",
    sourceEvidence: [evidence]
  };
  const valid = validateIssuerEventLedger(instruments, { events: [baseEvent] }, root);
  assert.equal(valid.valid, true, valid.errors.join("; "));

  const beforeInstrumentLife = validateIssuerEventLedger(
    { records: [{ instrumentId: "TEST-EQ-1", instrumentFamily: "equity", validFrom: "2027-01-01" }] },
    { events: [baseEvent] }, root
  );
  assert.equal(beforeInstrumentLife.valid, false);
  assert.ok(beforeInstrumentLife.errors.some(x => x.includes("precedes instrument validFrom")));

  const invalidEvidenceTimestamp = validateIssuerEventLedger(instruments, {
    events: [{ ...baseEvent, sourceEvidence: [{ ...evidence, reviewedAt: "2026-01-02T25:00:00Z" }] }]
  }, root);
  assert.equal(invalidEvidenceTimestamp.valid, false);
  assert.ok(invalidEvidenceTimestamp.errors.some(x => x.includes("timezone-aware")));

  const impossibleDate = validateIssuerEventLedger(instruments, { events: [{ ...baseEvent, exDate: "2026-02-30" }] }, root);
  assert.equal(impossibleDate.valid, false);
  assert.ok(impossibleDate.errors.some(x => x.includes("exDate")));

  const familyMismatch = validateIssuerEventLedger(
    { records: [{ instrumentId: "TEST-EQ-1", instrumentFamily: "treasury_bill", validFrom: "2020-01-01", validTo: "2030-12-31" }] },
    { events: [baseEvent] }, root
  );
  assert.equal(familyMismatch.valid, false);
  assert.ok(familyMismatch.errors.some(x => x.includes("incompatible")));

  const tamperedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "egx-event-tamper-"));
  try {
    fs.mkdirSync(path.join(tamperedRoot, "evidence"));
    fs.writeFileSync(path.join(tamperedRoot, evidencePath), "tampered bytes");
    const tampered = validateIssuerEventLedger(instruments, { events: [baseEvent] }, tamperedRoot);
    assert.equal(tampered.valid, false);
    assert.ok(tampered.errors.some(x => x.includes("SHA-256")));
  } finally {
    fs.rmSync(tamperedRoot, { recursive: true, force: true });
  }

  const missingEvidence = validateIssuerEventLedger(instruments, { events: [{ ...baseEvent, sourceEvidence: [] }] }, root);
  assert.equal(missingEvidence.valid, false);
  assert.ok(missingEvidence.errors.some(x => x.includes("sourceEvidence")));

  console.log("Issuer-event ledger admission tests passed.");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
