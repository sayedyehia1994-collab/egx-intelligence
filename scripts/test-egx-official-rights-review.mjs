import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decide, validateRegistry, USES } from "./source-permission-gate.mjs";

const freeSources = JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json", import.meta.url), "utf8"));
const permissions = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
validateRegistry(permissions);
const source = freeSources.sources.find(item => item.id === "egx_official");
const permission = permissions.sources.find(item => item.id === "egx_official");
assert.ok(source, "EGX official source must remain in the free-source registry");
assert.ok(permission, "EGX official source must have an independent permission record");
assert.equal(source.automation_status, "not_verified");
assert.equal(source.storage_rights, "not_verified");
assert.equal(source.display_rights, "not_verified");
assert.equal(permission.manualReviewOnly, true);
assert.equal(permission.approval, null);
assert.equal(permission.lastReviewed, "2026-12-30");
assert.ok(source.observed_evidence_urls.includes("https://beta.egx.com.eg/en/market/indices/license?index=CASE30"));
assert.match(source.rights_review_note, /registered trademarks/);
assert.match(source.rights_review_note, /special license/);
for (const use of USES) {
  assert.equal(permission.uses[use], "denied", "EGX permission must remain denied for " + use);
  assert.equal(decide(permissions, "egx_official", use).allowed, false, "EGX must not be admitted for " + use);
}
console.log(JSON.stringify({ status: "pass", sourceId: "egx_official", reviewedAt: permission.lastReviewed, permissions: permission.uses }));
