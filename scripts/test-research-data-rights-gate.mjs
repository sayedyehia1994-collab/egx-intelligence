import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/validate.yml", import.meta.url), "utf8");
const evaluator = await readFile(new URL("./evaluate-historical-research-source-permissions.mjs", import.meta.url), "utf8");
const lines = workflow.split(/\r?\n/);
const gate = lines.findIndex(line => line.includes("Evaluate source-data rights before historical research processing"));
const registry = lines.findIndex(line => line.includes("Check prospective experiment trial registry"));
const checkout = lines.findIndex(line => line.includes("Checkout legacy historical market data"));
const report = lines.findIndex(line => line.includes("Report historical research withheld by source-rights gate"));

assert.ok(gate >= 0, "source-rights gate must exist");
assert.ok(registry >= 0 && registry < gate, "prospective governance tests must run before the data gate");
assert.ok(checkout > gate, "legacy market data checkout must follow the rights gate");
assert.ok(report > checkout, "withheld status must be reported after gated research steps");
const gateBlock = lines.slice(gate, checkout).join("\n");
assert.match(gateBlock, /id: source_rights/);
assert.match(gateBlock, /evaluate-historical-research-source-permissions\.mjs/);
assert.match(gateBlock, /--registry data\/reference\/source-permissions\.json/);
assert.match(gateBlock, /--github-output "\$GITHUB_OUTPUT"/);
assert.match(evaluator, /"approved=" \+ String\(result\.approved\)/);
assert.match(evaluator, /verifyApprovalEvidenceRegistry/);
assert.match(evaluator, /HISTORICAL_RESEARCH_SOURCE_RIGHTS_NOT_APPROVED/);

for (const consumer of [
  "run-historical-backtest.mjs",
  "factor-discovery-lab.mjs",
  "strategy-candidate-lab.mjs",
  "run-technical-engine-audit.mjs",
  "technical-factor-lab.mjs",
  "per-ticker-behavior-fingerprint.mjs",
  "run-technical-parity-audit.mjs",
  "audit-overlapping-market-data.mjs",
  "build-corporate-action-price-windows.mjs",
  "issuer-event-study.mjs",
  "company-event-behavior-study.mjs",
  "build-market-data-quality.mjs",
  "build-price-discontinuity-audit.mjs",
  "run-capital-increase-price-basis-audit.mjs",
  "factor-interaction-lab.mjs",
  "multi-factor-robustness-lab.mjs",
  "portfolio-simulation-lab.mjs",
  "strategy-excursion-diagnostics.mjs"
]) {
  const source = await readFile(new URL("./" + consumer, import.meta.url), "utf8");
  const mainStart = source.indexOf("async function main");
  const guard = source.indexOf("await assertHistoricalResearchProcessingAllowed();", mainStart);
  const firstDataRead = source.indexOf("await readFile(", mainStart);
  assert.ok(mainStart >= 0 && guard > mainStart && firstDataRead > guard,
    consumer + " must enforce source rights before reading historical market data");
  assert.match(source, /assertHistoricalResearchProcessingAllowed/);
}

const gatedSteps = lines.slice(checkout, report);
let count = 0;
for (let i = 0; i < gatedSteps.length; i += 1) {
  if (gatedSteps[i].startsWith("      - name:")) {
    if (gatedSteps[i].includes("Evaluate source-data rights before independent safety research")) {
      assert.equal(gatedSteps[i + 1], "        id: source_rights",
        "the independent safety job must create its own local source-rights output");
      assert.match(gatedSteps[i + 2], /evaluate-historical-research-source-permissions\.mjs/);
      continue;
    }
    if (gatedSteps[i].includes("Test free-first market source registry policy")) {
      assert.equal(gatedSteps[i + 1], "        run: node scripts/test-free-source-registry.mjs",
        "static source-registry policy tests must run even when market-data rights are withheld");
      continue;
    }
    count += 1;
    assert.equal(
      gatedSteps[i + 1],
      "        if: steps.source_rights.outputs.approved == 'true'",
      "every historical-data step must be rights-gated: " + gatedSteps[i]
    );
  }
}
assert.ok(count > 0, "historical-data steps must be present and gated");
assert.equal(
  lines[report + 1],
  "        if: steps.source_rights.outputs.approved != 'true'",
  "withheld status report must run when rights are not approved"
);
console.log(JSON.stringify({ status: "pass", gatedHistoricalSteps: count, rightsGate: "central registry + retained evidence bytes" }));
