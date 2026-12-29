import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const blueprint = readFileSync("docs/DECISION_INTELLIGENCE_BLUEPRINT.md", "utf8");
const gapRegister = readFileSync("docs/DECISION_ASSURANCE_GAP_REGISTER_2026-12-29.md", "utf8");
const base = blueprint.split("## 4. Decision-impact capability inventory")[1]?.split("## 5. Core shared services")[0] ?? "";
const added = blueprint.split("### 14.1 Research validity and anti-overfitting controls")[1]?.split("### 14.4 Mandatory assurance gate")[0] ?? "";
const further = blueprint.split("## 17. Further portfolio-level and market-integrity safeguards")[1] ?? "";
const capabilityPattern = /^([0-9]+)\. \*\*[^*\n]+\*\* — /gm;
const ids = [...base.matchAll(capabilityPattern), ...added.matchAll(capabilityPattern), ...further.matchAll(capabilityPattern)].map((m) => Number(m[1]));
assert.equal(ids.length, 75, "Expected exactly 75 numbered decision capabilities");
assert.deepEqual([...ids].sort((a,b) => a-b), Array.from({length:75}, (_,i) => i+1), "Capability IDs must be unique and contiguous from 1 to 75");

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

assert.ok(blueprint.includes("does not claim that every capability is implemented"), "Blueprint must distinguish target architecture from implementation");
for (const blocker of ["0 survived Benjamini–Hochberg FDR correction", "0 adjustment-ready", "0 analyzable", "0 verified canonical instrument IDs", "untouched holdout", "eligible for human review"]) {
  assert.ok(gapRegister.includes(blocker), `Missing evidence-backed decision blocker: ${blocker}`);
}
console.log("Decision blueprint contract passed: 75 unique capabilities, assurance controls and safety boundaries.");
