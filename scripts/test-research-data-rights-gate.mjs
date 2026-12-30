import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/validate.yml", import.meta.url), "utf8");
const lines = workflow.split(/\r?\n/);
const gate = lines.findIndex(line => line.includes("Evaluate source-data rights before historical research processing"));
const registry = lines.findIndex(line => line.includes("Check prospective experiment trial registry"));
const checkout = lines.findIndex(line => line.includes("Checkout legacy historical market data"));
const report = lines.findIndex(line => line.includes("Report historical research withheld by source-rights gate"));

assert.ok(gate >= 0, "price-source rights gate must exist");
assert.ok(registry >= 0 && registry < gate, "prospective governance tests must run before the price-data gate");
assert.ok(checkout > gate, "legacy market data checkout must follow the price-source rights gate");
assert.ok(report > checkout, "withheld status must be reported after gated research steps");
const historicalGateBlock = lines.slice(gate, checkout).join("\n");
assert.match(historicalGateBlock, /id: source_rights/);
assert.match(historicalGateBlock, /evaluate-historical-research-source-permissions\.mjs/);
assert.match(historicalGateBlock, /data\/reference\/source-permissions\.json/);
assert.match(historicalGateBlock, /--github-output/);
assert.doesNotMatch(historicalGateBlock, /MUBASHER_RESEARCH_RIGHTS_APPROVED|TRADINGVIEW_RESEARCH_RIGHTS_APPROVED/);
assert.doesNotMatch(historicalGateBlock, /curl -fsSL|raw\.githubusercontent\.com/);

const fundamentalGate = lines.findIndex(line => line.includes("Evaluate issuer-document rights before fundamental processing"));
assert.ok(fundamentalGate > gate, "issuer-document rights must have a separate gate");
assert.match(lines.slice(fundamentalGate, checkout).join("\n"), /id: fundamental_rights/);
assert.match(lines.slice(fundamentalGate, checkout).join("\n"), /fundamental-source-rights\.json/);

const fundamentalSynthetic = new Set([
  "Check financial statement validator",
  "Test financial statement admission contract",
  "Check financial metrics engine",
  "Test financial metrics comparability and formulas",
  "Check audited financial metrics index builder",
  "Check financial statement normalizer",
  "Test financial statement normalization and unmapped labels",
  "Check financial peer comparability audit",
  "Test EGX sector classification evidence registry",
  "Test financial peer comparability gates",
  "Check financial reconciliation audit",
  "Test financial statement reconciliation diagnostics",
  "Check financial reconciliation dashboard builder",
  "Check earnings-quality review engine",
  "Test descriptive earnings-quality observations"
]);
const fundamentalActual = new Set([
  "Test audited financial metrics index against source statements",
  "Build financial reconciliation dashboard data",
  "Test financial reconciliation dashboard data",
  "Upload financial reconciliation dashboard index",
  "Validate source-grounded Egytrans 2025 consolidated statements",
  "Test Egytrans source-grounded financial sample",
  "Build Egytrans 2025 financial metrics",
  "Audit Egytrans 2025 accounting reconciliations",
  "Upload Egytrans source-grounded accounting run",
  "Validate source-grounded TMG Holding 2025 consolidated statements",
  "Test TMG Holding source-grounded financial sample",
  "Build TMG Holding 2025 financial metrics",
  "Audit TMG Holding 2025 accounting reconciliations",
  "Upload TMG Holding source-grounded accounting run",
  "Validate source-grounded Fawry 2025 consolidated statements",
  "Test Fawry source-grounded financial sample",
  "Build Fawry 2025 financial metrics",
  "Audit Fawry 2025 accounting reconciliations",
  "Upload Fawry source-grounded accounting run",
  "Validate source-grounded Bonyan FY2025 audited statements",
  "Test Bonyan source-grounded financial sample",
  "Build Bonyan FY2025 financial metrics",
  "Audit Bonyan FY2025 accounting reconciliations",
  "Upload Bonyan source-grounded accounting run",
  "Build audited earnings-quality review",
  "Upload audited earnings-quality review"
]);
const dualGate = new Set([
  "Build unified full-universe research bundle",
  "Build EGX Control Center health report",
  "Upload EGX Control Center health report"
]);
const validateJobEnd = lines.findIndex((line, index) => index > checkout && line.trim() === "safety_controls:");
assert.ok(validateJobEnd > checkout, "independent safety job must be separate");
const gatedSteps = lines.slice(checkout, validateJobEnd);
let technicalCount = 0;
for (let i = 0; i < gatedSteps.length; i += 1) {
  if (!gatedSteps[i].startsWith("      - name:")) continue;
  const name = gatedSteps[i].slice("      - name: ".length);
  let end = i + 1;
  while (end < gatedSteps.length && !gatedSteps[end].startsWith("      - name:")) end += 1;
  const body = gatedSteps.slice(i, end).join("\n");
  const condition = body.split("\n").find(line => line.startsWith("        if:"));
  if (fundamentalSynthetic.has(name)) {
    assert.equal(condition, undefined, name + " must run with synthetic fixtures independently of both rights gates");
  } else if (fundamentalActual.has(name)) {
    assert.equal(condition, "        if: steps.fundamental_rights.outputs.approved == 'true'", name + " must use issuer-document rights only");
  } else if (dualGate.has(name)) {
    assert.match(condition ?? "", /source_rights\.outputs\.approved == 'true'/, name + " must require price rights");
    assert.match(condition ?? "", /fundamental_rights\.outputs\.approved == 'true'/, name + " must require fundamental rights");
  } else {
    assert.equal(condition, "        if: steps.source_rights.outputs.approved == 'true'", "technical/history step must remain price-rights gated: " + name);
    technicalCount += 1;
  }
}
assert.ok(technicalCount > 0, "technical historical-data steps must remain gated");
assert.equal(lines[report + 1], "        if: steps.source_rights.outputs.approved != 'true'", "withheld status report must run when price-source rights are not approved");
console.log(JSON.stringify({ status: "pass", technicalHistoricalSteps: technicalCount, independentFundamentalSyntheticTests: fundamentalSynthetic.size }));
