import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateMarketBatch, validateMarketBatchAdmission } from "./validate-market-batch.mjs";
import { verifyTemporalIdentityEvidence } from "./verify-temporal-identity-evidence.mjs";
const good={sourceId:"licensed-vendor",sourceName:"Test fixture",retrievedAt:"2026-12-26T10:00:00Z",sessionDate:"2026-12-25",currency:"EGP",adjustmentBasis:"vendor_adjusted_verified",licenseStatus:"approved_for_display",instruments:[{ticker:"ABUK",instrumentId:"EGS38191C010",bars:[{date:"2026-12-24",open:10,high:11,low:9,close:10.5,volume:100},{date:"2026-12-25",open:10.5,high:12,low:10,close:11.5,volume:200}]}]};
assert.equal(validateMarketBatch(good,{now:new Date("2026-12-26T12:00:00Z")}).ok,true);
assert.equal(validateMarketBatch({...good,licenseStatus:"unknown"}).ok,false);
assert.equal(validateMarketBatch({...good,instruments:[{...good.instruments[0],bars:[{...good.instruments[0].bars[0],date:"not-a-date"}]}]}).ok,false);
assert.equal(validateMarketBatch({...good,instruments:[{...good.instruments[0],bars:[{...good.instruments[0].bars[0],high:8}]}]}).ok,false);
assert.equal(validateMarketBatch({...good,instruments:[{...good.instruments[0],bars:[{...good.instruments[0].bars[0],volume:100.5}]}]}).ok,false,
  "Share volume must be an integer; fractional shares are not valid traded volume.");
assert.equal(validateMarketBatch({...good,instruments:[{...good.instruments[0],bars:[{...good.instruments[0].bars[0],volume:Number.MAX_SAFE_INTEGER+1}]}]}).ok,false,
  "Share volume beyond JavaScript safe-integer precision must be rejected.");
assert.equal(validateMarketBatch({...good,instruments:[good.instruments[0],good.instruments[0]]}).ok,false);
assert.equal(validateMarketBatch({...good,instruments:[good.instruments[0],{...good.instruments[0],ticker:"ABUK.CA"}]}).ok,false,
  "Reuters ticker aliases with and without .CA must be treated as the same instrument for duplicate detection.");
assert.equal(validateMarketBatch({...good,instruments:[{...good.instruments[0],instrumentId:""}]}).ok,false);
assert.equal(validateMarketBatch({...good,sessionDate:"2020-01-01"},{now:new Date("2026-12-26T12:00:00Z")}).ok,false);
assert.equal(validateMarketBatch({...good,sessionDate:"2026-02-30"},{now:new Date("2026-12-26T12:00:00Z")}).ok,false,
  "Impossible session dates must be rejected.");
assert.equal(validateMarketBatch({...good,retrievedAt:"2026-12-26"},{now:new Date("2026-12-26T12:00:00Z")}).ok,false,
  "Retrieval timestamps must include an explicit timezone.");
assert.equal(validateMarketBatch({...good,retrievedAt:"2026-12-26T25:00:00Z"},{now:new Date("2026-12-26T12:00:00Z")}).ok,false,
  "Out-of-range retrieval clock values must be rejected.");
assert.equal(validateMarketBatch({...good,instruments:[{...good.instruments[0],bars:[{...good.instruments[0].bars[0],date:"2026-02-30"}]}]}).ok,false,
  "Impossible bar dates must be rejected.");
assert.equal(validateMarketBatch({...good,instruments:[{...good.instruments[0],bars:[...good.instruments[0].bars,{date:"2026-12-26",open:11.5,high:12,low:11,close:11.8,volume:250}]}]},{now:new Date("2026-12-26T12:00:00Z")}).ok,false,
  "A batch must reject bars later than its declared market session to prevent forward-data leakage.");


const noIdentity = await validateMarketBatchAdmission(good, { now: new Date("2026-12-26T12:00:00Z") });
assert.equal(noIdentity.ok, false, "A non-empty instrumentId cannot bypass missing point-in-time identity evidence.");
assert.ok(noIdentity.errors.some(error => error.includes("identity ledger and retained-byte verification report are required")));

const identityDir = await mkdtemp(join(tmpdir(), "egx-market-batch-identity-"));
try {
  const retainedBytes = Buffer.from("synthetic retained EGX issuer directory evidence");
  await writeFile(join(identityDir, "issuer-directory.bin"), retainedBytes);
  const sourceUrl = "https://beta.egx.com.eg/en/listed/stocks";
  const ledger = {
    schema_version: "1.0.0",
    records: [{
      record_id: "ABUK-IDENTITY-1",
      reuters_code: "ABUK.CA",
      isin: "EGS38191C010",
      canonical_instrument_id: "EGS38191C010",
      valid_from: "2000-01-01",
      valid_to_exclusive: null,
      known_from: "2026-12-20T09:00:00Z",
      known_to_exclusive: null,
      evidence: {
        source_url: sourceUrl,
        captured_at: "2026-12-20T09:00:00Z",
        capture_sha256: createHash("sha256").update(retainedBytes).digest("hex")
      }
    }]
  };
  const verification = await verifyTemporalIdentityEvidence({
    ledger,
    captures: { "ABUK-IDENTITY-1": { path: "issuer-directory.bin", source_url: sourceUrl } },
    verifiedAt: "2026-12-27T09:00:00Z",
    repositoryRoot: identityDir
  });
  const identityBatch = {
    ...good,
    instruments: [{
      ...good.instruments[0],
      reutersCode: "ABUK.CA",
      identityDecisionAt: "2026-12-26T10:00:00Z"
    }]
  };
  const admitted = await validateMarketBatchAdmission(identityBatch, {
    now: new Date("2026-12-26T12:00:00Z"),
    identityControls: { ledger, verification },
    repositoryRoot: identityDir
  });
  assert.equal(admitted.ok, true, "A matching effective/knowledge-time identity with freshly verified retained bytes should pass.");
  assert.equal(admitted.identity[0].status, "IDENTITY_RESOLVED_AND_RETAINED_BYTES_VERIFIED");
  const futureIdentityDecision = await validateMarketBatchAdmission({
    ...identityBatch,
    instruments: [{ ...identityBatch.instruments[0], identityDecisionAt: "2026-12-27T10:00:00Z" }]
  }, {
    now: new Date("2026-12-27T12:00:00Z"),
    identityControls: { ledger, verification },
    repositoryRoot: identityDir
  });
  assert.equal(futureIdentityDecision.ok, false,
    "Identity knowledge cannot be evaluated after the market batch was retrieved.");

  const mismatchedTickerAlias = await validateMarketBatchAdmission({
    ...identityBatch,
    instruments: [{ ...identityBatch.instruments[0], ticker: "OTHER", reutersCode: "ABUK.CA" }]
  }, {
    now: new Date("2026-12-26T12:00:00Z"),
    identityControls: { ledger, verification },
    repositoryRoot: identityDir
  });
  assert.equal(mismatchedTickerAlias.ok, false, "A caller cannot pair one displayed ticker with another Reuters identity code.");
  const mismatchedId = await validateMarketBatchAdmission({
    ...identityBatch,
    instruments: [{ ...identityBatch.instruments[0], instrumentId: "EGS000000000" }]
  }, {
    now: new Date("2026-12-26T12:00:00Z"),
    identityControls: { ledger, verification },
    repositoryRoot: identityDir
  });
  assert.equal(mismatchedId.ok, false, "A caller-supplied instrumentId must match the resolved canonical identity.");
  const missingDecisionTime = await validateMarketBatchAdmission({
    ...identityBatch,
    instruments: [{ ...identityBatch.instruments[0], identityDecisionAt: undefined }]
  }, {
    now: new Date("2026-12-26T12:00:00Z"),
    identityControls: { ledger, verification },
    repositoryRoot: identityDir
  });
  assert.equal(missingDecisionTime.ok, false, "Build time and retrieval time must not substitute for the identity decision boundary.");
  await writeFile(join(identityDir, "issuer-directory.bin"), Buffer.from("tampered retained bytes"));
  const tampered = await validateMarketBatchAdmission(identityBatch, {
    now: new Date("2026-12-26T12:00:00Z"),
    identityControls: { ledger, verification },
    repositoryRoot: identityDir
  });
  assert.equal(tampered.ok, false, "A stale verification report must not survive retained-byte tampering.");
  assert.ok(tampered.errors.some(error => error.includes("not freshly verified")));
} finally {
  await rm(identityDir, { recursive: true, force: true });
}
console.log("Market data quality gates PASS: provenance, licensing, identity, OHLCV, chronology and freshness.");
