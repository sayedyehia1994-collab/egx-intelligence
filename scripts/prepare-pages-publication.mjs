#!/usr/bin/env node
/**
 * Build a Pages artifact without source-derived datasets whose processing or
 * public display rights are not explicitly approved in source-permissions.json.
 * Unknown source IDs fail closed through the shared permission evaluator.
 */
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadRegistry, decide } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";

// unregistered_secondary_event_sources is deliberately absent from the registry:
// event files citing secondary domains not yet individually reviewed remain blocked.
export const DATASET_RULES = [
  { path: "data/legacy-snapshot", sources: ["egx_official", "mubasher", "tradingview_market_data", "yahoo_yfinance"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/financial-statements", sources: ["issuer_ir"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/backtest-results.json", sources: ["mubasher", "tradingview_market_data", "yahoo_yfinance"], uses: ["process", "display"] },
  { path: "data/news-feed.json", sources: ["arab_finance"], uses: ["collect", "store", "process", "display", "redistribute"] },
  { path: "data/reference/ticker-master.json", sources: ["tradingview_market_data"], uses: ["store", "process", "display"] },
  { path: "data/reference/market-data-quality.json", sources: ["mubasher", "tradingview_market_data", "yahoo_yfinance"], uses: ["process", "display"] },
  { path: "data/reference/research-exclusion-events.json", sources: ["egx_official", "issuer_ir", "mubasher", "arab_finance", "unregistered_secondary_event_sources"], uses: ["process", "display"] },
  { path: "data/reference/technical-research-status.json", sources: ["mubasher", "tradingview_market_data", "yahoo_yfinance", "egx_official", "issuer_ir", "mcdr_official"], uses: ["process", "display"] },
  { path: "data/reference/company-event-register.json", sources: ["egx_official", "fra_official", "issuer_ir", "arab_finance", "unregistered_secondary_event_sources"], uses: ["store", "process", "display"] },
  { path: "data/reference/corporate-actions-register.json", sources: ["egx_official", "mcdr_official", "issuer_ir", "mubasher", "unregistered_secondary_event_sources"], uses: ["store", "process", "display"] },
  { path: "data/reference/issuer-events-register.json", sources: ["egx_official", "fra_official", "issuer_ir", "arab_finance", "unregistered_secondary_event_sources"], uses: ["store", "process", "display"] },
  { path: "data/reference/sector-classification-evidence.json", sources: ["egx_official"], uses: ["store", "process", "display"] }
];

// Explicitly reviewed governance/metadata files that contain no market or issuer
// observations. The generated publication status is also governance metadata.
// New files under data/ must be classified before publication.
export const SAFE_DATA_FILES = [
  "data/reference/free-market-data-sources.json",
  "data/reference/market-data-sources.json",
  "data/reference/source-permissions.json",
  "data/reference/publication-status.json",
  "data/reference/update-status.json",
  "data/reference/market-calendar-overrides.json",
  "data/reference/temporal-instrument-identity-ledger.template.json",
  "data/research/experiment-trial-registry.json"
];

const MARKET_RESEARCH_SOURCES = ["mubasher", "tradingview_market_data", "yahoo_yfinance"];
const EVENT_RESEARCH_SOURCES = ["egx_official", "fra_official", "mcdr_official", "issuer_ir", "arab_finance", "unregistered_secondary_event_sources"];
const MARKET_AND_EVENT_SOURCES = [...new Set([...MARKET_RESEARCH_SOURCES, ...EVENT_RESEARCH_SOURCES])];
const COMBINED_RESEARCH_SOURCES = [...new Set([...MARKET_AND_EVENT_SOURCES, "egxapi_unverified", "egx_mcp_unofficial", "sikafinance_egx_index_csv"])];
const FINANCIAL_RESEARCH_SOURCES = ["issuer_ir"];
const MARKET_RESEARCH_USES = ["store", "process", "display", "redistribute"];

export const SOURCE_DERIVED_DOCUMENT_RULES = [
  { path: "docs/research/", sources: COMBINED_RESEARCH_SOURCES, uses: MARKET_RESEARCH_USES },
  ...[
    "docs/DECISION_ASSURANCE_GAP_REGISTER_2026-12-29.md",
    "docs/FACTOR_INTERACTION_LAB.md",
    "docs/FACTOR_LOOKBACK_AND_MULTIFACTOR_REVIEW_2026-12-27.md",
    "docs/HISTORICAL_BACKTEST_LAB.md",
    "docs/LEGACY_AUDIT.md",
    "docs/MARKET_DATA_FOUNDATION.md",
    "docs/PORTFOLIO_SIMULATION_REVIEW_2026-12-26.md",
    "docs/PORTFOLIO_SIMULATION_REVIEW_2026-12-27.md",
    "docs/PRICE_BASIS_RECONCILIATION_RESEARCH.md",
    "docs/SHORT_HORIZON_MODEL.md",
    "docs/STRATEGY_CANDIDATE_LAB.md",
    "docs/TECHNICAL_ANALYSIS_CLOSEOUT_2026-12-29.md",
    "docs/TECHNICAL_COMPREHENSIVE_COVERAGE.md",
    "docs/TECHNICAL_VALIDATION_RECHECK.md",
    "docs/TRIAL_RETURN_MATRIX_AUDIT.md"
  ].map(path => ({ path, sources: MARKET_RESEARCH_SOURCES, uses: MARKET_RESEARCH_USES })),
  ...[
    "docs/PORTFOLIO_DATA_QUALITY_CASE_REVIEW_2026-12-26.md",
    "docs/PRICE_BASIS_RECONCILIATION_RESEARCH.md"
  ].map(path => ({ path, sources: MARKET_AND_EVENT_SOURCES, uses: MARKET_RESEARCH_USES })),
  ...[
    "docs/COMPANY_EVENT_BEHAVIOR_STUDY.md",
    "docs/CORPORATE_ACTION_RECONCILIATION_2026-11.md",
    "docs/EGX_PRIMARY_PAGE_REVIEW_2026-12-29.md",
    "docs/ISSUER_EVENT_STUDY.md",
    "docs/TICKER_IDENTITY_RECONCILIATION.md"
  ].map(path => ({ path, sources: EVENT_RESEARCH_SOURCES, uses: MARKET_RESEARCH_USES })),
  ...[
    "docs/BONYAN_FY2025_AUDITED_SAMPLE.md",
    "docs/EGYTRANS_2025_COMPARABILITY_REVIEW.md",
    "docs/FINANCIAL_METRICS_ENGINE.md",
    "docs/FINANCIAL_STATEMENT_RECONCILIATION_AUDIT.md",
    "docs/OPERATING_CASH_FLOW_MARGIN_REVIEW_2026-12-27.md",
    "docs/TMG_HOLDING_2025_FINANCIAL_SAMPLE_REVIEW.md"
  ].map(path => ({ path, sources: FINANCIAL_RESEARCH_SOURCES, uses: MARKET_RESEARCH_USES }))
];

export const SAFE_DOCUMENT_FILES = [
  "docs/ARCHITECTURE.md",
  "docs/DAILY_SESSION_AND_UPDATE_LEDGER.md",
  "docs/DATA_CONTRACTS_V1.md",
  "docs/DATA_DICTIONARY.md",
  "docs/DECISIONS/2026-12-29-architecture-pages-actions.md",
  "docs/DECISION_INTELLIGENCE_BLUEPRINT.md",
  "docs/EGX_OFFICIAL_DATA_ACCESS_CHECKLIST.md",
  "docs/EGX_OFFICIAL_PUBLICATION_AND_INDEX_RIGHTS_REVIEW.md",
  "docs/EXPERIMENT_TRIAL_REGISTRY.md",
  "docs/FINANCIAL_STATEMENT_DATA_CONTRACT.md",
  "docs/FREE_EGX_DATA_SOURCE_STRATEGY.md",
  "docs/MARKET_DATA_READINESS_AUDIT.md",
  "docs/MARKET_INTELLIGENCE_INGESTION_SPEC.md",
  "docs/PLATFORM_EXECUTION_PRIORITIES_2026-12-29.md",
  "docs/POINT_IN_TIME_DATA_ADMISSION.md",
  "docs/PRODUCT_CAPABILITY_BLUEPRINT.md",
  "docs/PURGED_COMBINATORIAL_VALIDATION.md",
  "docs/ROADMAP.md",
  "docs/V1_RELEASE_SCOPE.md",
  "docs/V1_MODULE_ACCEPTANCE_MATRIX.md",
  "docs/SOURCE_PERMISSION_KEYS.md",
  "docs/SOURCE_REFRESH_ORCHESTRATION.md",
  "docs/TECHNICAL_CONTEXT_ENGINE.md",
  "docs/TECHNICAL_ENGINE_CORE.md",
  "docs/TECHNICAL_EVENT_STUDY.md",
  "docs/TECHNICAL_PATTERNS_DIVERGENCE.md",
  "docs/TECHNICAL_PERMUTATION_NULL_DESIGN.md",
  "docs/TECHNICAL_SWING_ZONES.md",
  "docs/TEMPORAL_INSTRUMENT_IDENTITY.md",
  "docs/TWELVE_DATA_XCAI_ASSESSMENT.md"
];

async function listDocumentationFiles(root, directory = "docs") {
  const absolute = resolve(root, directory);
  let entries;
  try { entries = await readdir(absolute, { withFileTypes: true }); }
  catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    const child = relative(root, resolve(absolute, entry.name)).split("\\").join("/");
    if (entry.isSymbolicLink()) throw new Error("symbolic_link_under_docs_block_publication: " + child);
    if (entry.isDirectory()) files.push(...await listDocumentationFiles(root, child));
    else if (entry.isFile()) files.push(child);
  }
  return files;
}

export async function assertDocumentCoverage({ root = process.cwd() } = {}) {
  const files = await listDocumentationFiles(root);
  const uncovered = files.filter(path => {
    const coveredByRule = SOURCE_DERIVED_DOCUMENT_RULES.some(rule =>
      path === rule.path || (rule.path.endsWith("/") && path.startsWith(rule.path))
    );
    return !coveredByRule && !SAFE_DOCUMENT_FILES.includes(path);
  });
  if (uncovered.length) throw new Error("unclassified_document_files_block_publication: " + uncovered.join(", "));
  return { files: files.length, classified: files.length - uncovered.length };
}

async function listDataFiles(root, directory = "data") {
  const absolute = resolve(root, directory);
  let entries;
  try { entries = await readdir(absolute, { withFileTypes: true }); }
  catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const files = [];
  for (const entry of entries) {
    const child = relative(root, resolve(absolute, entry.name)).split("\\").join("/");
    if (entry.isSymbolicLink()) {
      throw new Error("symbolic_link_under_data_block_publication: " + child);
    }
    if (entry.isDirectory()) files.push(...await listDataFiles(root, child));
    else if (entry.isFile()) files.push(child);
  }
  return files;
}

export async function assertDatasetCoverage({ root = process.cwd() } = {}) {
  const files = await listDataFiles(root);
  const uncovered = files.filter(path => {
    const ruleCovers = DATASET_RULES.some(rule =>
      path === rule.path || (rule.path.endsWith("/") && path.startsWith(rule.path)) ||
      (!rule.path.endsWith(".json") && path.startsWith(rule.path + "/"))
    );
    return !ruleCovers && !SAFE_DATA_FILES.includes(path);
  });
  if (uncovered.length) {
    throw new Error("unclassified_data_files_block_publication: " + uncovered.join(", "));
  }
  return { files: files.length, classified: files.length - uncovered.length };
}

export async function preparePagesPublication({ root = process.cwd(), registry, generatedAt = new Date().toISOString() } = {}) {
  if (!registry) throw new Error("source_permission_registry_required");
  const permissionEvidence = await verifyApprovalEvidenceRegistry(registry, { repositoryRoot: root });
  if (!permissionEvidence.ok) throw new Error("source_permission_evidence_invalid: " + permissionEvidence.errors.join("; "));
  const coverage = await assertDatasetCoverage({ root });
  const documentCoverage = await assertDocumentCoverage({ root });
  const withheld = [];
  const withheldDocuments = [];
  for (const dataset of DATASET_RULES) {
    const blocked = [];
    for (const sourceId of dataset.sources) {
      for (const use of dataset.uses) {
        const decision = decide(registry, sourceId, use);
        if (!decision.allowed) blocked.push({ sourceId, use, code: decision.code });
      }
    }
    if (blocked.length) {
      await rm(resolve(root, dataset.path), { recursive: true, force: true });
      withheld.push({ path: dataset.path, blocked });
    }
  }
  for (const document of SOURCE_DERIVED_DOCUMENT_RULES) {
    const blocked = [];
    for (const sourceId of document.sources) {
      for (const use of document.uses) {
        const decision = decide(registry, sourceId, use);
        if (!decision.allowed) blocked.push({ sourceId, use, code: decision.code });
      }
    }
    if (blocked.length) {
      await rm(resolve(root, document.path), { recursive: true, force: true });
      withheldDocuments.push({ path: document.path, blocked });
    }
  }
  const status = {
    schemaVersion: 1,
    status: withheld.length || withheldDocuments.length ? "source_data_withheld_pending_permissions" : "source_data_permissions_approved",
    generatedAt,
    coverage,
    documentCoverage,
    messageAr: withheld.length || withheldDocuments.length
      ? "تم تعليق عرض مجموعات بيانات السوق والبيانات المالية والأبحاث المرتبطة بها؛ لأن صلاحيات المعالجة أو العرض أو إعادة النشر غير مثبتة لكل مصدر. ستظل واجهة المنصة والمنهجية وسجل الصلاحيات متاحة، ولن تُعرض بيانات غير مصرح بها."
      : "اجتازت مجموعات البيانات بوابة الصلاحيات المسجلة.",
    // Exact dataset-group allowlist consumed by the browser. Paths omitted here
    // are absent from the artifact and must never be requested by the client.
    publishedDatasets: DATASET_RULES.filter(dataset => !withheld.some(item => item.path === dataset.path)).map(dataset => dataset.path),
    withheld,
    withheldDocuments
  };
  const output = resolve(root, "data/reference/publication-status.json");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(status, null, 2) + "\n", "utf8");
  return status;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const registry = await loadRegistry();
  const status = await preparePagesPublication({ registry });
  process.stdout.write(JSON.stringify({
    status: status.status,
    classifiedDataFiles: status.coverage.classified,
    withheldDatasets: status.withheld.length,
    withheldDocuments: status.withheldDocuments.length,
    blockedDecisions: status.withheld.reduce((sum, item) => sum + item.blocked.length, 0)
  }, null, 2) + "\n");
}
