#!/usr/bin/env node
/**
 * Historical technical research admission is bound to the central source-rights
 * registry. Repository variables or remote self-attested manifests cannot open
 * a source whose independent permission keys are denied or prohibited.
 */
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { validateRegistry, decide } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";

export const HISTORICAL_RESEARCH_SOURCES = ["mubasher", "tradingview_market_data"];
export const REQUIRED_HISTORICAL_RESEARCH_USES = ["collect", "store", "process", "display", "redistribute"];

/**
 * CLI boundary for every consumer that opens the legacy historical market
 * dataset. Unit tests may call pure builders with synthetic fixtures, but a
 * real-data CLI must re-evaluate the central registry and retained evidence
 * immediately before reading its input dataset.
 */
export async function assertHistoricalResearchProcessingAllowed({
  repositoryRoot = process.cwd(),
  permissionRegistry
} = {}) {
  const root = resolve(repositoryRoot);
  const registry = permissionRegistry ?? JSON.parse(await readFile(
    resolve(root, "data/reference/source-permissions.json"), "utf8"
  ));
  const result = await evaluateHistoricalResearchSourcePermissions({
    permissionRegistry: registry,
    repositoryRoot: root
  });
  if (!result.approved) {
    const error = new Error(
      "historical_research_processing_not_permitted: central source permissions or retained approval evidence are not approved."
    );
    error.name = "HistoricalResearchRightsError";
    error.code = "HISTORICAL_RESEARCH_SOURCE_RIGHTS_NOT_APPROVED";
    error.result = result;
    throw error;
  }
  return result;
}

export async function evaluateHistoricalResearchSourcePermissions({
  permissionRegistry,
  repositoryRoot = process.cwd()
}) {
  const errors = [];
  const sourceResults = [];
  try { validateRegistry(permissionRegistry); }
  catch (error) {
    return { approved: false, errors: ["invalid_source_permission_registry:" + error.message], sources: [] };
  }
  const evidence = await verifyApprovalEvidenceRegistry(permissionRegistry, { repositoryRoot });
  if (!evidence.ok) errors.push(...evidence.errors.map(error => "source_permission_evidence:" + error));
  for (const sourceId of HISTORICAL_RESEARCH_SOURCES) {
    const checks = REQUIRED_HISTORICAL_RESEARCH_USES.map(use => decide(permissionRegistry, sourceId, use));
    const blocked = checks.filter(check => !check.allowed);
    if (blocked.length) errors.push(sourceId + ":" + blocked.map(item => item.use + "=" + item.code).join(","));
    sourceResults.push({
      sourceId,
      approved: blocked.length === 0 && evidence.ok,
      permissionChecks: checks.map(({ use, allowed, decision, code }) => ({ use, allowed, decision, code }))
    });
  }
  return { approved: errors.length === 0 && sourceResults.every(source => source.approved), errors, sources: sourceResults };
}

async function main() {
  const args = process.argv.slice(2);
  const value = key => { const index = args.indexOf(key); return index >= 0 ? args[index + 1] : null; };
  const repositoryRoot = resolve(value("--root") || process.cwd());
  const registryPath = resolve(repositoryRoot, value("--registry") || "data/reference/source-permissions.json");
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  const result = await evaluateHistoricalResearchSourcePermissions({ permissionRegistry: registry, repositoryRoot });
  if (value("--github-output")) {
    const { appendFile } = await import("node:fs/promises");
    await appendFile(value("--github-output"), "approved=" + String(result.approved) + "\n");
  }
  console.log(JSON.stringify(result, null, 2));
  if (!result.approved) console.warn("Historical research remains withheld: central source permissions or retained approval evidence are not approved.");
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
