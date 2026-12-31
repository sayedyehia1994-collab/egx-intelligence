import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { appendMarketSessionArchive } from "./market-session-archive.mjs";

const root = await mkdtemp(join("/tmp", "egx-session-archive-"));
const batch = {
  sourceId: "synthetic-approved-source",
  sourceName: "Synthetic test fixture",
  retrievedAt: "2026-12-28T15:10:00Z",
  sessionDate: "2026-12-28",
  currency: "EGP",
  adjustmentBasis: "unadjusted",
  licenseStatus: "approved_for_display",
  instruments: [{
    ticker: "ABUK.CA",
    instrumentId: "EGS38191C010",
    bars: [{ date: "2026-12-28", open: 10, high: 11, low: 9, close: 10.5, volume: 100 }]
  }]
};
const admission = { ok: true };
const sourcePermissions = {
  evidenceVerified: true,
  uses: { collect: "approved", store: "approved", process: "approved" }
};
const marketSessionDecision = {
  decision: "confirmed_trading",
  confirmed: true,
  sessionDate: "2026-12-28",
  reviewedAt: "2026-12-28",
  evidenceUrl: "https://www.egx.com.eg/en"
};
try {
  const first = await appendMarketSessionArchive({
    root, batch, rawPayload: Buffer.from("{\"original\":\"source bytes v1\"}"),
    admission, sourcePermissions, marketSessionDecision, parserVersion: "test-parser/1.0.0",
    now: new Date("2026-12-28T16:00:00Z")
  });
  assert.equal(first.status, "admitted");
  assert.equal(first.supersedesRecordId, null);
  const repeated = await appendMarketSessionArchive({
    root, batch, rawPayload: Buffer.from("{\"original\":\"source bytes v1\"}"),
    admission, sourcePermissions, marketSessionDecision, parserVersion: "test-parser/1.0.0",
    now: new Date("2026-12-28T16:05:00Z")
  });
  assert.equal(repeated.status, "already_admitted", "same source/session/raw bytes must be idempotent");
  assert.equal(repeated.recordId, first.recordId);
  const changed = await appendMarketSessionArchive({
    root, batch, rawPayload: Buffer.from("{\"original\":\"source bytes v2\"}"),
    admission, sourcePermissions, marketSessionDecision, parserVersion: "test-parser/1.0.1",
    now: new Date("2026-12-28T17:00:00Z")
  });
  assert.equal(changed.status, "admitted");
  assert.equal(changed.supersedesRecordId, first.recordId, "changed payload must create a new version linked to its predecessor");
  const manifest = (await readFile(join(root, "manifest.jsonl"), "utf8")).trim().split("\\n").map(JSON.parse);
  assert.equal(manifest.length, 2, "idempotent replay must not append a duplicate manifest event");
  assert.equal(manifest[1].supersedesRecordId, manifest[0].recordId);
  const denied = await appendMarketSessionArchive({
    root, batch, rawPayload: Buffer.from("denied"),
    admission, sourcePermissions: { ...sourcePermissions, uses: { ...sourcePermissions.uses, store: "denied" } },
    marketSessionDecision, parserVersion: "test-parser/1.0.0"
  });
  assert.fail("Expected denied rights to block persistence");
} catch (error) {
  assert.match(error.message, /source_collect_store_process_rights_not_independently_verified/);
  const manifest = (await readFile(join(root, "manifest.jsonl"), "utf8")).trim().split("\\n").map(JSON.parse);
  assert.equal(manifest.length, 2, "denied source rights must not mutate the archive");
} finally {
  await rm(root, { recursive: true, force: true });
}
console.log("Immutable market-session archive tests PASS: rights gate, raw-byte hashes, idempotency, version supersession and append-only manifest.");
