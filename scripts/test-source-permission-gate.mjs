import assert from "node:assert/strict";
import { readFile, writeFile, mkdtemp, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  USES,
  decide,
  evaluateAll,
  loadRegistry,
  summarise,
  validateRegistry,
  PermissionError
} from "./source-permission-gate.mjs";

const registry = await loadRegistry();
const freeRegistry = JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json", import.meta.url), "utf8"));

// 1. Shape: every free-source id has an independent key with all five uses.
const freeIds = freeRegistry.sources.map(source => source.id).sort();
const keyIds = registry.sources.map(source => source.id).sort();
assert.deepEqual(keyIds, freeIds, "every source in the free-source registry needs its own permission key");
for (const source of registry.sources) {
  assert.deepEqual(Object.keys(source.uses).sort(), [...USES].sort(), source.id + " must state a decision for all five uses");
  assert.ok(source.reason && source.reason.length > 40, source.id + " needs a recorded reason");
}

// 2. Nothing is approved today: a silent approval must fail this test.
const approvedUses = [];
for (const source of registry.sources) {
  for (const use of USES) {
    if (source.uses[use] === "approved") approvedUses.push(source.id + ":" + use);
  }
}
assert.deepEqual(approvedUses, [], "no use may be approved without an evidence-backed change to this file");

// 3. Fail-closed basics.
assert.equal(decide(registry, "egx_official", "collect").allowed, false);
assert.equal(decide(registry, "not_a_source", "collect").code, "UNKNOWN_SOURCE");
assert.equal(decide(registry, "not_a_source", "collect").allowed, false);
assert.equal(decide(registry, "egx_official", "teleport").code, "UNKNOWN_USE");
assert.equal(decide(registry, "egx_official", "teleport").allowed, false);
assert.equal(decide(registry, "egx0_eod", "collect").code, "PROHIBITED");
assert.equal(decide(registry, "egx0_eod", "collect").allowed, false);
assert.equal(decide(registry, "directfn_delayed_feed", "process").code, "PROHIBITED");
assert.equal(decide(registry, "directfn_delayed_feed", "display").code, "PROHIBITED");
assert.equal(decide(registry, "directfn_delayed_feed", "redistribute").code, "PROHIBITED");
assert.equal(decide(registry, "mist_xml_feed", "collect").code, "DENIED");
assert.equal(decide(registry, "mist_xml_feed", "store").code, "DENIED");
assert.equal(decide(registry, "mist_xml_feed", "display").code, "DENIED");

// 4. Independence: a prohibited or denied source never changes another source's answer.
const isolation = evaluateAll(registry, "collect");
assert.equal(isolation.total, registry.sources.length);
assert.equal(isolation.allowedCount + isolation.blockedCount, isolation.total);
assert.equal(isolation.results.length, registry.sources.length);
assert.equal(summarise(registry).byUse.collect.blocked, registry.sources.length);

// 5. A mixed registry: one properly evidenced approval passes, the rest stay closed,
//    and the blocked sources do not stop the approved one.
const fixture = {
  schemaVersion: "1.0.0",
  policy: "fail_closed_independent_source_permission_keys",
  uses: USES,
  defaultDecision: "denied",
  sources: [
    {
      id: "evidenced_source",
      name: "Evidenced source",
      class: "official_primary",
      reason: "Written permission covering automated retrieval is on file.",
      approval: {
        evidenceUrl: "https://example.com/permission-letter",
        reviewer: "project owner",
        reviewedAt: "2026-12-29",
        scope: "automated retrieval of published closing prices",
        uses: ["collect"]
      },
      uses: { collect: "approved", store: "denied", process: "denied", display: "denied", redistribute: "denied" }
    },
    {
      id: "closed_source",
      name: "Closed source",
      class: "third_party_market_data",
      reason: "No permission is on file for this source, so every use stays closed.",
      approval: null,
      uses: { collect: "denied", store: "denied", process: "denied", display: "denied", redistribute: "denied" }
    }
  ]
};
validateRegistry(fixture);
assert.equal(decide(fixture, "evidenced_source", "collect").allowed, true, "an evidenced approval must pass");
assert.equal(decide(fixture, "evidenced_source", "store").allowed, false, "approval covers only the listed use");
assert.equal(decide(fixture, "closed_source", "collect").allowed, false, "the closed source stays closed");
const mixed = evaluateAll(fixture, "collect");
assert.deepEqual(mixed.allowed, ["evidenced_source"], "one blocked source must not stop another");
assert.equal(mixed.blockedCount, 1);

// 6. An approval without evidence is refused, never silently trusted.
const noEvidence = structuredClone(fixture);
noEvidence.sources[0].approval = null;
assert.throws(() => validateRegistry(noEvidence), error => error instanceof PermissionError && error.code === "APPROVED_WITHOUT_EVIDENCE");
assert.equal(decide(noEvidence, "evidenced_source", "collect").allowed, false, "an unevidenced approval must still deny");

for (const evidenceUrl of ["http://example.com/terms", "https://%"]) {
  const badUrl = structuredClone(fixture);
  badUrl.sources[0].approval.evidenceUrl = evidenceUrl;
  assert.throws(() => validateRegistry(badUrl), error => error.code === "APPROVED_WITHOUT_EVIDENCE");
  assert.equal(decide(badUrl, "evidenced_source", "collect").code, "APPROVED_WITHOUT_EVIDENCE");
}

const uncoveredUse = structuredClone(fixture);
uncoveredUse.sources[0].uses.store = "approved";
assert.throws(() => validateRegistry(uncoveredUse), error => error.code === "APPROVED_WITHOUT_EVIDENCE");
assert.equal(decide(uncoveredUse, "evidenced_source", "store").code, "APPROVED_WITHOUT_EVIDENCE");
assert.equal(decide(uncoveredUse, "evidenced_source", "store").allowed, false);
uncoveredUse.sources[0].approval.uses.push("store");
validateRegistry(uncoveredUse);
assert.equal(decide(uncoveredUse, "evidenced_source", "store").allowed, true);

const noReviewer = structuredClone(fixture);
noReviewer.sources[0].approval.reviewer = "  ";
assert.throws(() => validateRegistry(noReviewer), error => error.code === "APPROVED_WITHOUT_EVIDENCE");

// Review timestamps must be real Gregorian dates and valid clock/offset values.
for (const reviewedAt of ["0000-01-01", "0000-01-01T12:00:00Z", "2026-01-00", "2026-02-29", "2026-02-30", "2026-12-29T99:99:99+99:99", "2026-12-29T12:60:00Z", "2026-12-29T12:00:00+14:01"]) {
  const badDate = structuredClone(fixture);
  badDate.sources[0].approval.reviewedAt = reviewedAt;
  assert.throws(() => validateRegistry(badDate), error => error.code === "APPROVED_WITHOUT_EVIDENCE", reviewedAt + " must be rejected");
  assert.equal(decide(badDate, "evidenced_source", "collect").allowed, false, reviewedAt + " must not authorize collection");
}

// 7. A prohibited use cannot be approved.
const prohibitedApproval = structuredClone(fixture);
prohibitedApproval.sources[0].uses.collect = "prohibited";
assert.throws(() => validateRegistry(prohibitedApproval), error => error.code === "PROHIBITED_NEVER_ALLOWED");

// 8. Structural mistakes are refused.
const missingUse = structuredClone(fixture);
delete missingUse.sources[1].uses.display;
assert.throws(() => validateRegistry(missingUse), error => error.code === "INVALID_REGISTRY");

const duplicate = structuredClone(fixture);
duplicate.sources.push(structuredClone(duplicate.sources[1]));
assert.throws(() => validateRegistry(duplicate), error => error.code === "INVALID_REGISTRY");

const badDecision = structuredClone(fixture);
badDecision.sources[1].uses.store = "probably";
assert.throws(() => validateRegistry(badDecision), error => error.code === "INVALID_REGISTRY");

const permissiveDefault = structuredClone(fixture);
permissiveDefault.defaultDecision = "approved";
assert.throws(() => validateRegistry(permissiveDefault), error => error.code === "INVALID_REGISTRY");

// 9. Unreadable JSON is refused rather than treated as an empty registry.
const dir = await mkdtemp(join(tmpdir(), "source-permissions-"));
const broken = join(dir, "broken.json");
await writeFile(broken, "{ not json", "utf8");
await assert.rejects(() => loadRegistry(broken), error => error.code === "INVALID_REGISTRY");

// 10. The command line reports the decision through its exit code.
const script = fileURLToPath(new URL("./source-permission-gate.mjs", import.meta.url));
const deniedExit = (() => {
  try {
    execFileSync(process.execPath, [script, "--source", "egx_official", "--use", "collect"], { stdio: "pipe" });
    return 0;
  } catch (error) {
    return error.status;
  }
})();
assert.equal(deniedExit, 3, "a denied use must exit 3 so a workflow step fails closed");

// The CLI must still execute from a path containing spaces and through a symlink.
const spacedDir = await mkdtemp(join(tmpdir(), "source permission cli "));
const symlinkScript = join(spacedDir, "permission gate link.mjs");
await symlink(script, symlinkScript);
let symlinkExit = 0;
try {
  execFileSync(process.execPath, [symlinkScript, "--source", "egx_official", "--use", "collect"], { stdio: "pipe" });
} catch (error) {
  symlinkExit = error.status;
}
assert.equal(symlinkExit, 3, "a denied use must fail closed from a symlinked path containing spaces");

console.log(JSON.stringify({
  status: "pass",
  sources: registry.sources.length,
  uses: USES.length,
  approvedUses: approvedUses.length,
  isolated: mixed.allowed,
  deniedExit
}));
