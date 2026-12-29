import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/validate.yml", import.meta.url), "utf8");
const lines = workflow.split(/\r?\n/);
const gate = lines.findIndex(line => line.includes("Evaluate source-data rights before historical research processing"));
const registry = lines.findIndex(line => line.includes("Check prospective experiment trial registry"));
const checkout = lines.findIndex(line => line.includes("Checkout legacy historical market data"));
const report = lines.findIndex(line => line.includes("Report historical research withheld by source-rights gate"));

assert.ok(gate >= 0, "source-rights gate must exist");
assert.ok(registry >= 0 && registry < gate, "prospective governance tests must run before the data gate");
assert.ok(checkout > gate, "legacy market data checkout must follow the rights gate");
assert.ok(report > checkout, "withheld status must be reported after gated research steps");
assert.match(lines.slice(gate, checkout).join("\n"), /id: source_rights/);
assert.match(lines.slice(gate, checkout).join("\n"), /approved=true/);
assert.match(lines.slice(gate, checkout).join("\n"), /TRADINGVIEW_RESEARCH_RIGHTS_APPROVED/);
assert.match(lines.slice(gate, checkout).join("\n"), /tradingview\\.json/);
assert.match(lines.slice(gate, checkout).join("\n"), /--source tradingview/);
assert.match(lines.slice(gate, checkout).join("\n"), /approved=false/);

const gatedSteps = lines.slice(checkout, report);
let count = 0;
for (let i = 0; i < gatedSteps.length; i += 1) {
  if (gatedSteps[i].startsWith("      - name:")) {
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
console.log(JSON.stringify({ status: "pass", gatedHistoricalSteps: count }));
