#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { decide, validateRegistry } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistrySync } from "./audit-source-permission-evidence.mjs";

const ROOT = new URL("../", import.meta.url);
const SOURCE_PATH = new URL("../data/reference/free-market-data-sources.json", import.meta.url);
const PERMISSION_PATH = new URL("../data/reference/source-permissions.json", import.meta.url);
const USES = ["collect", "store", "process", "display"];

const UNVERIFIED_AUTOMATION = new Set([
  "not_verified",
  "blocked_pending_identity_data_provenance_and_final_contract_review",
  "blocked_pending_api_key_and_rights_approval",
  "not_admitted_pending_market_MIC_mapping_EOD_eligibility_and_authenticated_coverage_test",
  "not_available_as_a_verified_free_public_data_API",
  "software_may_be_self_hosted; upstream_data_automation_not_approved_until_each_provider_terms_and_project_use_are_reviewed"
]);
const PROHIBITED_AUTOMATION = new Set([
  "blocked_by_published_terms",
  "blocked_by_Yahoo_automated_collection_terms",
  "blocked_by_upstream_TradingView_terms_without_express_written_consent",
  "prohibited_without_express_prior_permission",
  "prohibited_without_express_prior_written_consent"
]);
const QUALIFIED_UNVERIFIED_RIGHTS = new Set([
  "display_only_subject_to_account_and_exchange_entitlements; project display rights not verified",
  "MIT_license_covers_software_only; upstream_market_data_storage_rights_not_granted_by_borsa_license_and_must_be_verified_per_provider"
]);
const hasUnverifiedRights = value => typeof value === "string" &&
  (/^not_verified(?:$|[;_])/.test(value) || QUALIFIED_UNVERIFIED_RIGHTS.has(value));

export function buildMarketDataReadiness({ sourceRegistry, permissionRegistry, evidenceResult }) {
  if (!sourceRegistry || !Array.isArray(sourceRegistry.sources)) throw new TypeError("source_registry_sources_required");
  validateRegistry(permissionRegistry);
  const permissionSources = new Map(permissionRegistry.sources.map(source => [source.id, source]));
  const permissionEvidenceErrors = evidenceResult?.errors ?? [];
  const sources = sourceRegistry.sources.map(source => {
    const decisions = Object.fromEntries(USES.map(use => {
      const decision = decide(permissionRegistry, source.id, use);
      return [use, { decision: decision.decision, allowed: decision.allowed, code: decision.code }];
    }));
    const blockedUses = USES.filter(use => !decisions[use].allowed);
    const registrySource = permissionSources.get(source.id);
    const automationUnverified = UNVERIFIED_AUTOMATION.has(source.automation_status) ||
      registrySource?.manualReviewOnly === true;
    const blockers = [];
    if (!registrySource) blockers.push("source_missing_from_permission_registry");
    if (blockedUses.length) blockers.push("permissions_not_approved:" + blockedUses.join(","));
    if (automationUnverified) blockers.push("automated_access_not_verified");
    if (PROHIBITED_AUTOMATION.has(source.automation_status)) blockers.push("published_terms_block_automation");
    if (source.automation_status === "personal_noncommercial_use_only; project_use_not_eligible") {
      blockers.push("project_use_not_eligible");
    }
    if (hasUnverifiedRights(source.storage_rights)) blockers.push("storage_rights_not_verified");
    if (hasUnverifiedRights(source.display_rights)) blockers.push("display_rights_not_verified");
    // The verifier reports source failures as "source <id>: <error>".
    const evidenceErrors = permissionEvidenceErrors.filter(error => error.startsWith("source " + source.id + ": "));
    if (evidenceErrors.length) blockers.push("permission_evidence_not_verified");
    // A readiness audit is deliberately not an adapter or a permission grant.
    blockers.push("no_production_adapter_attested_by_readiness_audit");
    return {
      sourceId: source.id,
      name: source.name,
      class: source.class,
      url: source.url ?? null,
      automationStatus: source.automation_status ?? "not_declared",
      storageRights: source.storage_rights ?? "not_declared",
      displayRights: source.display_rights ?? "not_declared",
      permissions: decisions,
      blockedUses,
      permissionEvidenceErrors: evidenceErrors,
      blockers: [...new Set(blockers)],
      productionReady: false
    };
  });
  const evidenceOk = evidenceResult?.ok === true;
  return {
    schemaVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    status: "blocked_pending_rights_and_provider_integration",
    productionReady: false,
    pricesFetched: false,
    marketSessionPublished: false,
    permissionEvidenceVerified: evidenceOk,
    permissionEvidenceErrors,
    sourceCount: sources.length,
    productionReadySourceCount: sources.filter(source => source.productionReady).length,
    sources,
    nextActions: [
      "Obtain a written, project-specific grant covering automated collection, storage, processing and display from a provider or the exchange.",
      "Retain the original permission document and SHA-256 evidence, then record only the exact approved uses in source-permissions.json.",
      "Implement and test a provider adapter against the approved API or file format; do not infer rights from a free tier or software licence.",
      "Validate full-universe coverage, session completeness, timestamps, corporate actions, instrument identity and independent cross-checks before publication."
    ],
    note: "This report is diagnostic only. It does not fetch, store, process or publish market data and never changes source permissions."
  };
}

async function main() {
  const [sourceRegistry, permissionRegistry] = await Promise.all([
    readFile(SOURCE_PATH, "utf8").then(JSON.parse),
    readFile(PERMISSION_PATH, "utf8").then(JSON.parse)
  ]);
  const evidenceResult = verifyApprovalEvidenceRegistrySync(permissionRegistry, { repositoryRoot: fileURLToPath(ROOT) });
  const report = buildMarketDataReadiness({ sourceRegistry, permissionRegistry, evidenceResult });
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { process.stderr.write(error.stack + "\n"); process.exitCode = 1; });
}
