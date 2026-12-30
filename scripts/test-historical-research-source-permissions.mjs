import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertHistoricalResearchProcessingAllowed, evaluateHistoricalResearchSourcePermissions, HISTORICAL_RESEARCH_SOURCES, REQUIRED_HISTORICAL_RESEARCH_USES } from "./evaluate-historical-research-source-permissions.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-historical-rights-"));
try {
  await mkdir(join(root, "evidence"), { recursive: true });
  const bytes = Buffer.from("synthetic historical research permission fixture; not a real approval");
  await writeFile(join(root, "evidence/rights.txt"), bytes);
  const digest = createHash("sha256").update(bytes).digest("hex");
  const fixtureRegistry = {
    schemaVersion: "1.0.0",
    uses: ["collect", "store", "process", "display", "redistribute"],
    defaultDecision: "denied",
    sources: HISTORICAL_RESEARCH_SOURCES.map(sourceId => ({
      id: sourceId, name: sourceId, class: "secondary_market_data",
      reason: "Synthetic test only.",
      approval: {
        evidenceUrl: "https://example.com/permission",
        evidenceDocumentPath: "evidence/rights.txt",
        evidenceSha256: digest,
        reviewer: "synthetic test",
        reviewedAt: "2026-12-30",
        scope: "synthetic test only",
        uses: [...REQUIRED_HISTORICAL_RESEARCH_USES]
      },
      uses: Object.fromEntries(["collect", "store", "process", "display", "redistribute"].map(use => [use, "approved"]))
    }))
  };
  const approved = await evaluateHistoricalResearchSourcePermissions({ permissionRegistry: fixtureRegistry, repositoryRoot: root });
  assert.equal(approved.approved, true);
  assert.equal(approved.sources.length, 2);

  const forged = structuredClone(fixtureRegistry);
  forged.sources[0].approval.evidenceSha256 = "0".repeat(64);
  const forgedResult = await evaluateHistoricalResearchSourcePermissions({ permissionRegistry: forged, repositoryRoot: root });
  assert.equal(forgedResult.approved, false);
  assert.ok(forgedResult.errors.some(error => error.includes("sha256_mismatch")));

  const missingUse = structuredClone(fixtureRegistry);
  missingUse.sources[0].uses.redistribute = "denied";
  missingUse.sources[0].approval.uses = REQUIRED_HISTORICAL_RESEARCH_USES.filter(use => use !== "redistribute");
  const denied = await evaluateHistoricalResearchSourcePermissions({ permissionRegistry: missingUse, repositoryRoot: root });
  assert.equal(denied.approved, false);
  assert.ok(denied.errors.some(error => error.includes("redistribute=DENIED")));

  const actualRegistry = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));
  const actual = await evaluateHistoricalResearchSourcePermissions({ permissionRegistry: actualRegistry, repositoryRoot: process.cwd() });
  assert.equal(actual.approved, false, "real Mubasher and TradingView permissions must remain closed");
  assert.equal(actual.sources.length, 2);
  assert.ok(actual.errors.some(error => error.startsWith("mubasher:")));
  assert.ok(actual.errors.some(error => error.startsWith("tradingview_market_data:")));
  await assert.rejects(
    () => assertHistoricalResearchProcessingAllowed({ repositoryRoot: process.cwd(), permissionRegistry: actualRegistry }),
    error => error.code === "HISTORICAL_RESEARCH_SOURCE_RIGHTS_NOT_APPROVED",
    "the shared CLI boundary must fail closed while real-source rights remain denied"
  );

  console.log("Historical research rights gate PASS: central per-use permissions and retained evidence bytes control eligibility; current real sources remain withheld.");
} finally {
  await rm(root, { recursive: true, force: true });
}
