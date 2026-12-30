import assert from "node:assert/strict";
import fs from "node:fs";

const workflow = fs.readFileSync(".github/workflows/validate.yml", "utf8");
function step(name) {
  const marker = `- name: ${name}`;
  const start = workflow.indexOf(marker);
  assert.notEqual(start, -1, `missing workflow step: ${name}`);
  const next = workflow.indexOf("\n      - name:", start + marker.length);
  return workflow.slice(start, next < 0 ? workflow.length : next);
}
const financialSynthetic = [
  "Test financial statement admission contract",
  "Test financial metrics comparability and formulas",
  "Test financial statement normalization and unmapped labels",
  "Test financial peer comparability gates",
  "Test financial statement reconciliation diagnostics"
];
for (const name of financialSynthetic) {
  const body = step(name);
  assert.match(body, /run: node scripts\//, `${name} must execute`);
  assert.doesNotMatch(body, /source_rights|fundamental_rights/, `${name} must be independent of both external rights gates`);
}
const issuerSample = step("Validate source-grounded Egytrans 2025 consolidated statements");
assert.match(issuerSample, /fundamental_rights\.outputs\.approved == 'true'/);
assert.doesNotMatch(issuerSample, /source_rights/);
const technical = step("Run full-universe technical indicator audit");
assert.match(technical, /source_rights\.outputs\.approved == 'true'/);
assert.doesNotMatch(technical, /fundamental_rights/);
const unified = step("Build unified full-universe research bundle");
assert.match(unified, /source_rights\.outputs\.approved == 'true'/);
assert.match(unified, /fundamental_rights\.outputs\.approved == 'true'/);
assert.match(workflow, /node scripts\/evaluate-fundamental-source-rights\.mjs --manifest data\/reference\/fundamental-source-rights\.json/);
console.log("Workflow rights-isolation tests passed (13 assertions).");
