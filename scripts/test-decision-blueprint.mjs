import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const blueprint = readFileSync("docs/DECISION_INTELLIGENCE_BLUEPRINT.md", "utf8");
const ids = [...blueprint.matchAll(/^([0-9]+)\\. \\*\\*[^*\\n]+\\*\\* — /gm)].map((m) => Number(m[1]));
assert.equal(ids.length, 72, "Expected exactly 72 numbered decision capabilities");
assert.deepEqual([...ids].sort((a,b) => a-b), Array.from({length:72}, (_,i) => i+1), "Capability IDs must be unique and contiguous from 1 to 72");

for (const heading of [
  "## 14. Additional high-impact decision-assurance capabilities",
  "## 15. Research basis and implementation implications",
  "## 16. Updated delivery priority",
  "**Supreme Decision Assurance**",
  "**Backtest Selection-Bias & PBO Auditor**",
  "**Purged / Embargoed Combinatorial Validation**",
  "**Forecast-to-Utility Bridge**",
  "**Adversarial Decision Challenge**"
]) {
  assert.ok(blueprint.includes(heading), `Missing required blueprint section: ${heading}`);
}

for (const guardrail of [
  "Long-only",
  "No leverage by default",
  "No automatic order execution",
  "No weighted score can compensate for a failed hard gate",
  "never that the stock is \"100% good\""
]) {
  assert.ok(blueprint.includes(guardrail), `Missing decision-safety guardrail: ${guardrail}`);
}

assert.ok(blueprint.includes("not a claim that every capability is implemented"), "Blueprint must distinguish target architecture from implementation");
console.log("Decision blueprint contract passed: 72 unique capabilities, assurance controls and safety boundaries.");
