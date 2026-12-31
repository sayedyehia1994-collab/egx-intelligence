/**
 * Tests for the audience dimension of the source-rights gate.
 * Run: node scripts/test-rights-audience.mjs
 */
import assert from "node:assert/strict";
import { loadPolicy, resolveUseDecision, resolveSource, AUDIENCES } from "./rights-audience.mjs";

const { permissions, overrides } = await loadPolicy();
const run = (sourceId, use, audience, gateVerified) =>
  resolveUseDecision({ permissions, overrides, sourceId, use, audience, gateVerified });

const cases = [];

assert.equal(run("tradingview_market_data", "display", "public", false).decision, "prohibited");
assert.equal(run("egx_official", "store", "public", false).decision, "denied");
cases.push("public verdicts unchanged");

const noGate = run("mubasher_market", "display", "private_single_user", false);
assert.equal(noGate.effectiveAudience, "public");
assert.equal(noGate.decision, "denied");
cases.push("private without gate falls back to public");

const withGate = run("mubasher_market", "display", "private_single_user", true);
assert.equal(withGate.effectiveAudience, "private_single_user");
assert.equal(withGate.decision, "approved");
assert.ok(withGate.conditions.includes("attribution_required_visible_on_page"));
cases.push("mubasher display approved for one verified user, attribution required");

assert.equal(run("mubasher_market", "redistribute", "private_single_user", true).decision, "denied");
cases.push("mubasher redistribution stays denied");

assert.equal(run("tradingview_market_data", "display", "private_single_user", true).decision, "prohibited");
assert.equal(run("tradingview_market_data", "process", "private_single_user", true).decision, "prohibited");
cases.push("tradingview prohibited in every audience");

for (const use of ["collect", "store", "process", "display"]) {
  assert.equal(run("egx_official", use, "private_single_user", true).decision, "denied");
}
cases.push("egx official denied in every audience");

assert.equal(run("no_such_source", "display", "private_single_user", true).decision, "denied");
assert.equal(run("no_such_source", "display", "private_single_user", true).sourceKnown, false);
assert.equal(run("mubasher_market", "sell", "public", false).decision, "denied");
assert.equal(run("mubasher_market", "display", "somebody", true).decision, "denied");
cases.push("unknown source/use/audience fail closed");

for (const source of permissions.sources) {
  for (const audience of AUDIENCES) {
    const resolved = resolveSource({ permissions, overrides, sourceId: source.id, audience, gateVerified: true });
    assert.ok(Object.keys(resolved).length > 0);
    for (const entry of Object.values(resolved)) {
      assert.ok(["approved", "denied", "prohibited"].includes(entry.decision), "unexpected decision " + entry.decision);
    }
  }
}
cases.push("all " + permissions.sources.length + " sources resolve for both audiences");

console.log(JSON.stringify({ status: "pass", cases }, null, 1));
