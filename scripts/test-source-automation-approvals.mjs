import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const approvals=JSON.parse(await readFile(new URL("../data/reference/source-automation-approvals.json",import.meta.url),"utf8"));
assert.equal(approvals.schemaVersion,"1.0.0");
assert.equal(approvals.policy,"fail_closed");
assert.deepEqual(approvals.approvals,[]);
for(const requirement of [
  "written_permission_for_automated_retrieval",
  "written_permission_for_storage",
  "written_permission_for_platform_display_or_redistribution",
  "private_storage_destination_and_access_controls",
]){
  assert.ok(approvals.requiredEvidence.includes(requirement));
}
console.log("Source automation approvals PASS: no source is enabled without explicit evidence.");
