/**
 * Tests for the audience dimension of the source-rights gate.
 * Run: node scripts/test-rights-audience.mjs
 */
import assert from "node:assert/strict";
import { loadPolicy, resolveUseDecision, resolveSource, AUDIENCES } from "./rights-audience.mjs";

const { permissions, overrides } = await loadPolicy();
const run = (sourceId, use, audience, gateVerified, policy = overrides) =>
  resolveUseDecision({ permissions, overrides: policy, sourceId, use, audience, gateVerified });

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

// A private override cannot create an approval for an unregistered source.
const withGate = run("mubasher_market", "display", "private_single_user", true);
assert.equal(withGate.decision, "denied");
assert.equal(withGate.sourceKnown, false);
cases.push("unregistered Mubasher source stays denied even behind a verified private gate");

// A private override cannot loosen a registered denied use.
const forgedPrivateApproval = { overrides: [{
  sourceId: "egx_official", audience: "private_single_user",
  uses: { collect: "approved", store: "approved", process: "approved", display: "approved" }
}] };
for (const use of ["collect", "store", "process", "display"]) {
  const result = run("egx_official", use, "private_single_user", true, forgedPrivateApproval);
  assert.equal(result.decision, "denied", "private override bypassed base registry for " + use);
}
cases.push("private override cannot loosen any denied EGX permission");

// redistribution is never approved
assert.equal(run("mubasher_market", "redistribute", "private_single_user", true).decision, "denied");
cases.push("unknown-source redistribution stays denied");

// TradingView follows the exact base registry verdicts; a prohibited use cannot be opened.
assert.equal(run("tradingview_market_data", "display", "private_single_user", true).decision, "denied");
assert.equal(run("tradingview_market_data", "process", "private_single_user", true).decision, "prohibited");
cases.push("TradingView retains its distinct denied and prohibited registry verdicts");

const conflictingOverride = { overrides: [{
  sourceId: "tradingview_market_data",
  audience: "private_single_user",
  uses: { process: "approved" }
}] };
const stillProhibited = run("tradingview_market_data", "process", "private_single_user", true, conflictingOverride);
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

const approvedPermissions = structuredClone(missingApproval);
const approvedSource = approvedPermissions.sources.find(source => source.id === unapprovedSource.id);
approvedSource.approval = {
  evidenceUrl: "https://example.com/synthetic-approval",
  reviewer: "synthetic test only",
  reviewedAt: "2026-12-30",
  scope: "synthetic display approval",
  uses: ["display"]
};
const resolvePrivateDisplay = uses => resolveUseDecision({
  permissions: approvedPermissions,
  overrides: { overrides: [{ sourceId: approvedSource.id, audience: "private_single_user", uses }] },
  sourceId: approvedSource.id,
  use: "display",
  audience: "private_single_user",
  gateVerified: true
});
assert.equal(resolvePrivateDisplay({}).decision, "approved", "an absent override inherits the base approval");
for (const value of [null, false, "", "invalid"]) {
  const result = resolvePrivateDisplay({ display: value });
  assert.equal(result.decision, "denied", "invalid override must not inherit approval: " + JSON.stringify(value));
  assert.equal(result.basis, "invalid_audience_override");
}
cases.push("only absent private overrides inherit a valid base approval");

// EGX stays denied even privately, including when a forged override tries to open it.
for (const use of ["collect", "store", "process", "display"]) {
  assert.equal(run("egx_official", use, "private_single_user", true, forgedPrivateApproval).decision, "denied");
}
cases.push("EGX remains denied in every audience without base evidence");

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
