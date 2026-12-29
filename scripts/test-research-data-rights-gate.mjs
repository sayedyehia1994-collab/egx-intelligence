import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/validate.yml", import.meta.url), "utf8");
const lines = workflow.split(/\r?\n/);
const gate = lines.findIndex(line => line.includes("Evaluate source-data rights before historical research processing"));
const registry = lines.findIndex(line => line.includes("Check prospective experiment trial registry"));
const mainCheckout = lines.findIndex(line => line.includes("Checkout legacy historical market data"));
const mainReport = lines.findIndex(line => line.includes("Report historical research withheld in main validation job"));
const safetyJob = lines.findIndex(line => line.trim() === "safety_controls:");
const safetyGate = lines.findIndex((line, i) => i > safetyJob && line.includes("Evaluate source-data rights before independent safety audits"));
const safetyCheckout = lines.findIndex((line, i) => i > safetyJob && line.includes("Checkout legacy historical market data"));
const report = lines.findIndex((line, i) => i > safetyJob && line.includes("Report historical research withheld by source-rights gate"));

function assertRightsGate(start, end, label) {
  const block = lines.slice(start, end).join("\n");
  assert.match(block, /id: source_rights/, label + " must expose its own rights-gate output");
  assert.match(block, /MUBASHER_RESEARCH_RIGHTS_APPROVED/, label + " must require Mubasher approval");
  assert.match(block, /TRADINGVIEW_RESEARCH_RIGHTS_APPROVED/, label + " must require TradingView approval");
  assert.match(block, /mubasher\.json/, label + " must validate the Mubasher manifest");
  assert.match(block, /tradingview\.json/, label + " must validate the TradingView manifest");
  assert.match(block, /--source mubasher/, label + " must run the Mubasher rights validator");
  assert.match(block, /--source tradingview/, label + " must run the TradingView rights validator");
  assert.match(block, /approved=false/, label + " must fail closed");
  assert.match(block, /approved=true/, label + " must set approval only after both validations");
}

function assertHistoricalStepsGuarded(start, end, label) {
  let count = 0;
  for (let i = start; i < end; i += 1) {
    if (lines[i].startsWith("      - name:")) {
      count += 1;
      assert.equal(
        lines[i + 1],
        "        if: steps.source_rights.outputs.approved == 'true'",
        label + " must rights-gate every historical-data step: " + lines[i]
      );
    }
  }
  assert.ok(count > 0, label + " must contain historical-data steps");
  return count;
}

assert.ok(gate >= 0, "main validation source-rights gate must exist");
assert.ok(registry >= 0 && registry < gate, "prospective governance tests must run before the data gate");
assert.ok(mainCheckout > gate, "main validation legacy checkout must follow its rights gate");
assert.ok(mainReport > mainCheckout && mainReport < safetyJob, "main validation withheld report must follow its gated steps and precede the independent job");
assert.equal(
  lines[mainReport + 1],
  "        if: steps.source_rights.outputs.approved != 'true'",
  "main validation withheld report must run when rights are not approved"
);
assert.ok(safetyJob > mainReport, "independent safety job must be separately defined");
assertRightsGate(gate, mainCheckout, "main validation job");
const mainCount = assertHistoricalStepsGuarded(mainCheckout, mainReport, "main validation job");

assert.ok(safetyGate > safetyJob, "independent safety job must define its own source-rights gate");
assert.ok(safetyCheckout > safetyGate, "independent safety checkout must follow its own rights gate");
assert.ok(report > safetyCheckout, "independent safety withheld report must follow gated steps");
assertRightsGate(safetyGate, safetyCheckout, "independent safety job");
const safetyCount = assertHistoricalStepsGuarded(safetyCheckout, report, "independent safety job");
assert.equal(
  lines[report + 1],
  "        if: steps.source_rights.outputs.approved != 'true'",
  "independent safety withheld report must run when rights are not approved"
);

console.log(JSON.stringify({ status: "pass", mainHistoricalSteps: mainCount, independentSafetyHistoricalSteps: safetyCount }));
