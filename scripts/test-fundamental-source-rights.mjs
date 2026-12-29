import assert from "node:assert/strict";
import { evaluateFundamentalRights, REQUIRED_PERMISSIONS } from "./evaluate-fundamental-source-rights.mjs";

const approvedDocument = () => ({
  id: "issuer-report-2025", issuer: "Example issuer", document_date: "2026-03-01", captured_at: "2026-03-02T00:00:00Z",
  source_type: "issuer_investor_relations", source_url: "https://issuer.example/report.pdf", input_files: ["sample.json"], terms_status: "reviewed_and_approved",
  rights: Object.fromEntries(REQUIRED_PERMISSIONS.map((permission) => [permission, "approved"]))
});
const manifest = (documents) => ({ policy: "fail_closed_per_document", documents });

assert.equal(evaluateFundamentalRights(manifest([approvedDocument()])).approved, true, "fully approved issuer document may pass");
const pending = approvedDocument(); pending.rights.store = "pending";
assert.equal(evaluateFundamentalRights(manifest([pending])).approved, false, "pending storage permission blocks actual source processing");
const noAutomation = approvedDocument(); noAutomation.rights.automation = "unknown";
assert.equal(evaluateFundamentalRights(manifest([noAutomation])).approved, false, "unknown automation permission blocks automated processing");
const unreviewed = approvedDocument(); unreviewed.terms_status = "not_reviewed";
assert.equal(evaluateFundamentalRights(manifest([unreviewed])).approved, false, "unreviewed terms fail closed");
const duplicate = approvedDocument();
assert.equal(evaluateFundamentalRights(manifest([approvedDocument(), duplicate])).approved, false, "duplicate document ids fail closed");
assert.equal(evaluateFundamentalRights(manifest([])).approved, false, "empty manifest fails closed");
assert.equal(evaluateFundamentalRights(manifest([approvedDocument(), pending])).approved, false, "one pending document blocks the complete actual-source batch");
console.log("Fundamental source-rights gate tests passed (7 assertions).");
