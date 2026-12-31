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

// public verdicts must match the registry exactly
for (const source of permissions.sources) {
  for (const use of permissions.uses) {
    const resolved = run(source.id, use, "public", false);
    assert.equal(resolved.decision, source.uses[use], "public verdict changed for " + source.id + "/" + use);
    assert.equal(resolved.effectiveAudience, "public");
  }
}
cases.push("public verdicts identical to the registry for all sources and uses");

// private without a verified gate falls back to public
const noGate = run("mubasher_market", "display", "private_single_user", false);
assert.equal(noGate.effectiveAudience, "public");
assert.equal(noGate.decision, "denied");
cases.push("private without a verified gate falls back to public");

// private with a verified gate uses the override
const withGate = run("mubasher_market", "display", "private_single_user", true);
assert.equal(withGate.effectiveAudience, "private_single_user");
assert.equal(withGate.decision, "approved");
assert.ok(withGate.conditions.includes("attribution_required_visible_on_page"));
cases.push("mubasher display approved for one verified user, attribution required");

// redistribution is never approved by the audience dimension
assert.equal(run("mubasher_market", "redistribute", "private_single_user", true).decision, "denied");
cases.push("mubasher redistribution stays denied");

// TradingView stays prohibited even privately
assert.equal(run("tradingview_market_data", "display", "private_single_user", true).decision, "prohibited");
assert.equal(run("tradingview_market_data", "process", "private_single_user", true).decision, "prohibited");
cases.push("tradingview prohibited in every audience");

const conflictingOverride = { overrides: [{
  sourceId: "tradingview_market_data",
  audience: "private_single_user",
  uses: { process: "approved" }
}] };
const stillProhibited = resolveUseDecision({
  permissions, overrides: conflictingOverride, sourceId: "tradingview_market_data",
  use: "process", audience: "private_single_user", gateVerified: true
});
assert.equal(stillProhibited.decision, "prohibited");
assert.equal(stillProhibited.effectiveAudience, "private_single_user");
cases.push("verified private override cannot open a prohibited registry use");

const missingApproval = structuredClone(permissions);
const unapprovedSource = missingApproval.sources.find(source => source.id === "egx_official");
unapprovedSource.uses.display = "approved";
unapprovedSource.approval = null;
for (const audience of AUDIENCES) {
  const result = resolveUseDecision({
    permissions: missingApproval, overrides: { overrides: [] }, sourceId: unapprovedSource.id,
    use: "display", audience, gateVerified: true
  });
  assert.equal(result.decision, "denied", audience + " requires evidence for registry approval");
}
cases.push("registry approvals without evidence fail closed in public and private fallback");

// EGX stays denied even privately
for (const use of ["collect", "store", "process", "display"]) {
  assert.equal(run("egx_official", use, "private_single_user", true).decision, "denied");
}
cases.push("egx official denied in every audience");

// unknown source, use or audience fail closed
assert.equal(run("no_such_source", "display", "private_single_user", true).decision, "denied");
assert.equal(run("no_such_source", "display", "private_single_user", true).sourceKnown, false);
assert.equal(run("mubasher_market", "sell", "public", false).decision, "denied");
assert.equal(run("mubasher_market", "display", "somebody", true).decision, "denied");
cases.push("unknown source/use/audience fail closed");

// every source resolves for both audiences without throwing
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
