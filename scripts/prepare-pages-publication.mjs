#!/usr/bin/env node
/**
 * Build a Pages artifact without source-derived datasets whose processing or
 * public display rights are not explicitly approved in source-permissions.json.
 * Unknown source IDs fail closed through the shared permission evaluator.
 *
 * A dataset can also publish when the site owner has recorded a scoped display
 * decision for that exact dataset in data/reference/owner-publication-decisions.json
 * backed by retained evidence bytes. An owner decision never grants upstream
 * source rights and never opens collect, process or redistribute: those stay
 * denied and are reported per dataset, so one denied source never blocks a
 * dataset that does not depend on it.
 */
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadRegistry, decide } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistry } from "./audit-source-permission-evidence.mjs";

// unregistered_secondary_event_sources is deliberately absent from the registry:
// event files citing secondary domains not yet individually reviewed remain blocked.
export const V1_NONPRICE_EXCLUDED_DATASETS = new Set([
  "data/legacy-snapshot",
  "data/backtest-results.json",
  "data/reference/ticker-master.json",
  "data/reference/market-data-quality.json",
  "data/reference/research-exclusion-events.json",
  "data/reference/technical-research-status.json"
]);

export const DATASET_RULES = [
  // The imported snapshot is stored and displayed as it was published by the
  // owner. This repository does not process raw prices from it; that path stays
  // closed by the historical-research rights gate (collect/store/process).
  { path: "data/legacy-snapshot", sources: ["egx_official", "mubasher", "tradingview_market_data", "yahoo_yfinance"], uses: ["store", "display"] },
  { path: "data/financial-statements", sources: ["issuer_ir"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/backtest-results.json", sources: ["mubasher", "tradingview_market_data", "yahoo_yfinance"], uses: ["process", "display"] },
  { path: "data/news-feed.json", sources: ["raylcharts_news"], uses: ["collect", "store", "process", "display", "redistribute"] },
  { path: "data/reference/ticker-master.json", sources: ["tradingview_market_data"], uses: ["store", "process", "display"] },
  { path: "data/reference/market-data-quality.json", sources: ["mubasher", "tradingview_market_data", "yahoo_yfinance"], uses: ["process", "display"] },
  { path: "data/reference/research-exclusion-events.json", sources: ["egx_official", "issuer_ir", "mubasher", "arab_finance", "unregistered_secondary_event_sources"], uses: ["process", "display"] },
  { path: "data/reference/technical-research-status.json", sources: ["mubasher", "tradingview_market_data", "yahoo_yfinance", "egx_official", "issuer_ir", "mcdr_official"], uses: ["process", "display"] },
  // These JSON files are copied into the public static Pages artifact. Public file access is redistribution, not merely in-page display.
  { path: "data/reference/company-event-register.json", sources: ["egx_official", "fra_official", "issuer_ir", "arab_finance", "unregistered_secondary_event_sources"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/reference/corporate-actions-register.json", sources: ["egx_official", "mcdr_official", "issuer_ir", "mubasher", "unregistered_secondary_event_sources"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/reference/issuer-events-register.json", sources: ["egx_official", "fra_official", "issuer_ir", "arab_finance", "unregistered_secondary_event_sources"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/reference/sector-classification-evidence.json", sources: ["egx_official"], uses: ["store", "process", "display", "redistribute"] }
];

// Explicitly reviewed governance/metadata files that contain no market or issuer
// observations. The generated publication status is also governance metadata.
// New files under data/ must be classified before publication.
export const SAFE_DATA_FILES = [
  "data/reference/free-market-data-sources.json",
  "data/reference/market-data-sources.json",
  "data/reference/source-permissions.json",
  "data/reference/owner-publication-decisions.json",
  "data/reference/dataset-provenance.json",
  "data/reference/publication-status.json",
  "data/reference/update-status.json",
  "data/reference/market-calendar-overrides.json",
  "data/reference/temporal-instrument-identity-ledger.template.json",
  "data/research/experiment-trial-registry.json"
];

// Retained permission evidence is governance metadata, never market data.
export const SAFE_DATA_PREFIXES = ["data/reference/approvals/"];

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
  "docs/MARKET_INTELLIGENCE_INGESTION_SPEC.md",
  "docs/PLATFORM_EXECUTION_PRIORITIES_2026-12-29.md",
  "docs/POINT_IN_TIME_DATA_ADMISSION.md",
  "docs/PRODUCT_CAPABILITY_BLUEPRINT.md",
  "docs/PURGED_COMBINATORIAL_VALIDATION.md",
  "docs/ROADMAP.md",
  "docs/V1_RELEASE_SCOPE.md",
  "docs/V1_MODULE_ACCEPTANCE_MATRIX.md",
  "docs/V1_NONPRICE_PILLARS_2026-12-31.md",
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

export const OWNER_DECISIONS_PATH = "data/reference/owner-publication-decisions.json";
export const DATASET_PROVENANCE_PATH = "data/reference/dataset-provenance.json";
const SHA256 = /^[a-f0-9]{64}$/;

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
    if (ruleCovers) return false;
    if (SAFE_DATA_FILES.includes(path)) return false;
    return !SAFE_DATA_PREFIXES.some(prefix => path.startsWith(prefix));
  });
  if (uncovered.length) {
    throw new Error("unclassified_data_files_block_publication: " + uncovered.join(", "));
  }
  return { files: files.length, classified: files.length - uncovered.length };
}

function safeRelativePath(value) {
  return typeof value === "string" && value.trim() !== "" && !value.startsWith("/") && !value.includes("\\") &&
    !value.split("/").some(part => !part || part === "." || part === "..");
}

/**
 * Owner display decisions are a separate governance record from source rights.
 * They can only cover store and display, must cite retained evidence bytes, and
 * never unlock collect, process or redistribute.
 */
export async function loadOwnerDecisions({ root = process.cwd() } = {}) {
  const errors = [];
  const decisions = new Map();
  let parsed;
  try {
    parsed = JSON.parse(await readFile(resolve(root, OWNER_DECISIONS_PATH), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { ok: true, decisions, errors, count: 0 };
    return { ok: false, decisions, errors: ["owner_decisions_unreadable: " + error.message], count: 0 };
  }
  if (!parsed || !Array.isArray(parsed.decisions)) {
    return { ok: false, decisions, errors: ["owner_decisions_malformed"], count: 0 };
  }
  for (const decision of parsed.decisions) {
    const label = "owner decision " + (decision && decision.id ? decision.id : "(no id)");
    try {
      if (!decision.id) throw new Error("missing_id");
      if (!safeRelativePath(decision.datasetPath)) throw new Error("unsafe_dataset_path");
      if (!Array.isArray(decision.uses) || decision.uses.length === 0) throw new Error("missing_uses");
      for (const use of decision.uses) {
        if (!["store", "display"].includes(use)) throw new Error("owner_decision_may_not_open_" + use);
      }
      if (!decision.decidedBy || !decision.decidedAt) throw new Error("missing_decider_or_date");
      if (!safeRelativePath(decision.evidenceDocumentPath)) throw new Error("unsafe_evidence_path");
      if (!SHA256.test(String(decision.evidenceSha256 || "").toLowerCase())) throw new Error("invalid_evidence_sha256");
      const bytes = await readFile(resolve(root, decision.evidenceDocumentPath));
      const actual = createHash("sha256").update(bytes).digest("hex");
      if (actual !== String(decision.evidenceSha256).toLowerCase()) throw new Error("evidence_sha256_mismatch");
      if (decisions.has(decision.datasetPath)) throw new Error("duplicate_decision_for_dataset");
      decisions.set(decision.datasetPath, { ...decision, evidenceSha256: actual });
    } catch (error) {
      errors.push(label + ": " + error.message);
    }
  }
  return { ok: errors.length === 0, decisions, errors, count: decisions.size };
}

export async function loadDatasetProvenance({ root = process.cwd() } = {}) {
  try {
    const parsed = JSON.parse(await readFile(resolve(root, DATASET_PROVENANCE_PATH), "utf8"));
    if (parsed && parsed.datasets && typeof parsed.datasets === "object") return parsed.datasets;
  } catch (error) {
    return {};
  }
  return {};
}

async function listJsonFiles(absolute) {
  const info = await stat(absolute).catch(() => null);
  if (!info) return [];
  if (info.isFile()) return absolute.endsWith(".json") ? [absolute] : [];
  if (!info.isDirectory()) return [];
  const files = [];
  for (const entry of await readdir(absolute, { withFileTypes: true })) {
    const child = resolve(absolute, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) files.push(...await listJsonFiles(child));
    else if (entry.isFile() && entry.name.endsWith(".json")) files.push(child);
  }
  return files;
}

/**
 * Every published data file carries its own source, session date, rights status
 * and the SHA-256 of the bytes it was built from. Nothing here invents a value.
 */
export async function injectDatasetProvenance({ root, datasets = [], provenance = {}, generatedAt }) {
  const injected = [];
  for (const path of datasets) {
    const record = provenance[path];
    if (!record) continue;
    for (const file of await listJsonFiles(resolve(root, path))) {
      const raw = await readFile(file, "utf8");
      let parsed;
      try { parsed = JSON.parse(raw); } catch (error) { continue; }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) continue;
      const sourceFileSha256 = createHash("sha256").update(raw).digest("hex");
      parsed.provenance = {
        datasetPath: path,
        publishedPath: relative(root, file).split("\\").join("/"),
        label: record.label ?? null,
        upstreamSources: Array.isArray(record.upstreamSources) ? record.upstreamSources : [],
        originRepository: record.originRepository ?? null,
        publicArchiveUrl: record.publicArchiveUrl ?? null,
        importedAt: record.importedAt ?? null,
        session: record.session ?? null,
        asOf: record.asOf ?? null,
        status: record.status ?? null,
        rightsStatus: record.rightsStatus ?? null,
        note: record.note ?? null,
        sourceFileSha256,
        provenanceRecordedAt: generatedAt
      };
      await writeFile(file, JSON.stringify(parsed) + "\n", "utf8");
      injected.push({ path: parsed.provenance.publishedPath, sourceFileSha256 });
    }
  }
  return injected;
}

function daysBetween(fromIso, toIso) {
  const from = Date.parse(fromIso);
  const to = Date.parse(toIso);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.max(0, Math.floor((to - from) / 86400000));
}

/**
 * Real per-source update ledger: last attempt, last success, last session, lag
 * in days and the exact reason a source is closed. A source that was never run
 * in this repository carries no timestamp, because absence is not success.
 */
export async function buildUpdateStatus({ root = process.cwd(), publication, registry, generatedAt = new Date().toISOString() } = {}) {
  const published = new Set(publication.publishedDatasets || []);
  let legacy = null;
  try { legacy = JSON.parse(await readFile(resolve(root, "data/legacy-snapshot/status.json"), "utf8")); }
  catch (error) { legacy = null; }
  const archivePublished = published.has("data/legacy-snapshot");
  const sources = [{
    id: "owner_published_archive",
    name: "أرشيف مالك المنصة المنشور (لقطة مستوردة)",
    kind: "published_dataset",
    status: archivePublished
      ? (legacy && legacy.last_attempt_status === "success" ? "imported_snapshot_ok_at_import_time" : "imported_snapshot_state_unknown")
      : "not_published",
    lastAttemptAt: legacy ? legacy.last_attempt_at ?? null : null,
    lastSuccessAt: legacy ? legacy.last_success_at ?? null : null,
    lastSession: legacy ? legacy.session ?? null : null,
    expectedSession: legacy ? legacy.expected_session ?? null : null,
    lagDays: legacy ? daysBetween(legacy.session, generatedAt) : null,
    failureReason: legacy && legacy.last_failure
      ? (typeof legacy.last_failure === "string" ? legacy.last_failure : JSON.stringify(legacy.last_failure))
      : null,
    rights: archivePublished ? "store+display بقرار المالك؛ حقوق المصادر الأصلية غير مؤكدة" : "غير منشور",
    note: "لقطة ثابتة مستوردة من الأرشيف المنشور؛ لا يوجد تحديث تلقائي داخل هذا المستودع."
  }];
  for (const source of registry.sources) {
    const blocked = [];
    for (const use of registry.uses) {
      const decision = decide(registry, source.id, use);
      if (!decision.allowed) blocked.push({ use, code: decision.code });
    }
    const prohibited = blocked.filter(item => item.code === "PROHIBITED");
    sources.push({
      id: source.id,
      name: source.name,
      kind: "upstream_source",
      status: blocked.length === registry.uses.length
        ? (prohibited.length ? "blocked_by_published_terms" : "blocked_by_rights")
        : "partially_open",
      lastAttemptAt: null,
      lastSuccessAt: null,
      lastSession: null,
      expectedSession: null,
      lagDays: null,
      failureReason: prohibited.length
        ? "شروط المصدر تمنع: " + prohibited.map(item => item.use).join(", ")
        : "لا يوجد إذن مسجّل لـ: " + blocked.map(item => item.use).join(", "),
      rights: blocked.map(item => item.use + "=" + (item.code === "PROHIBITED" ? "prohibited" : "denied")).join(","),
      note: source.reason ? String(source.reason).slice(0, 240) : null
    });
  }
  const status = {
    schemaVersion: "1.1.0",
    status: "recorded",
    asOf: generatedAt,
    marketSession: legacy ? legacy.session ?? null : null,
    publishedDatasets: [...published],
    withheldDatasets: (publication.withheld || []).map(item => item.path),
    sources,
    note: "كل صف مشتق من ملفات المنصة: تاريخ آخر محاولة ونجاح وجلسة من سجل اللقطة، وسبب القفل من سجل الصلاحيات. المصدر الذي لم يُجرَّب في هذا المستودع بلا تاريخ، وغياب المحاولة ليس نجاحًا."
  };
  await writeFile(resolve(root, "data/reference/update-status.json"), JSON.stringify(status, null, 2) + "\n", "utf8");
  return status;
}

export async function preparePagesPublication({ root = process.cwd(), registry, generatedAt = new Date().toISOString() } = {}) {
  if (!registry) throw new Error("source_permission_registry_required");
  const permissionEvidence = await verifyApprovalEvidenceRegistry(registry, { repositoryRoot: root });
  if (!permissionEvidence.ok) throw new Error("source_permission_evidence_invalid: " + permissionEvidence.errors.join("; "));
  const ownerDecisions = await loadOwnerDecisions({ root });
  if (!ownerDecisions.ok) throw new Error("owner_publication_decisions_invalid: " + ownerDecisions.errors.join("; "));
  const coverage = await assertDatasetCoverage({ root });
  const documentCoverage = await assertDocumentCoverage({ root });
  const provenance = await loadDatasetProvenance({ root });
  const datasets = [];
  const withheld = [];
  for (const dataset of DATASET_RULES) {
    const record = {
      path: dataset.path,
      uses: dataset.uses,
      declaredSources: dataset.sources,
      provenance: provenance[dataset.path] || null
    };
    if (V1_NONPRICE_EXCLUDED_DATASETS.has(dataset.path)) {
      await rm(resolve(root, dataset.path), { recursive: true, force: true });
      withheld.push({
        ...record,
        upstreamBlocked: [],
        blocked: [],
        status: "withheld",
        basis: "excluded_from_v1_nonprice_scope",
        reason: "مستبعد عمدًا من الإصدار الأول غير السعري؛ لا يُنشر حتى لو وُجد قرار عرض سابق."
      });
      continue;
    }
    const blocked = [];
    for (const sourceId of dataset.sources) {
      for (const use of dataset.uses) {
        const decision = decide(registry, sourceId, use);
        if (!decision.allowed) blocked.push({ sourceId, use, code: decision.code });
      }
    }
    const ownerDecision = ownerDecisions.decisions.get(dataset.path) || null;
    const ownerCovers = Boolean(ownerDecision) && dataset.uses.every(use => ownerDecision.uses.includes(use));
    record.upstreamBlocked = blocked;
    if (ownerCovers) {
      datasets.push({
        ...record,
        status: "published",
        basis: "owner_display_decision",
        ownerDecision: {
          id: ownerDecision.id,
          decidedBy: ownerDecision.decidedBy,
          decidedAt: ownerDecision.decidedAt,
          uses: ownerDecision.uses,
          scope: ownerDecision.scope ?? null,
          upstreamRightsStatus: ownerDecision.upstreamRightsStatus ?? "unconfirmed",
          evidenceDocumentPath: ownerDecision.evidenceDocumentPath,
          evidenceSha256: ownerDecision.evidenceSha256,
          publicArchiveUrl: ownerDecision.publicArchiveUrl ?? null
        }
      });
    } else if (blocked.length === 0) {
      datasets.push({ ...record, status: "published", basis: "source_permissions_approved", ownerDecision: null });
    } else {
      await rm(resolve(root, dataset.path), { recursive: true, force: true });
      withheld.push({
        ...record,
        blocked,
        status: "withheld",
        basis: "no_right",
        reason: blocked.map(item => item.sourceId + ":" + item.use + ":" + item.code).join(","),
        ownerDecision: ownerDecision ? { id: ownerDecision.id, uses: ownerDecision.uses } : null
      });
    }
  }
  const withheldDocuments = [];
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
  const publishedDatasets = datasets.map(dataset => dataset.path);
  const injected = await injectDatasetProvenance({ root, datasets: publishedDatasets, provenance, generatedAt });
  const messageAr = publishedDatasets.length && withheld.length
    ? "تُعرض مجموعات البيانات التي ثبت حق عرضها: إما بصلاحيات مصدر مسجّلة، أو بقرار مالك المنصة على أرشيفه المنشور. المجموعات الأخرى محجوبة لعدم إثبات حقوقها، واسم الحق الناقص لكل مجموعة مذكور في مركز البيانات."
    : publishedDatasets.length
      ? "كل مجموعات البيانات المنشورة لها أساس حق مسجّل. تظل حقوق المصادر الأصلية ظاهرة في مركز البيانات."
      : "تم تعليق عرض مجموعات بيانات السوق والبيانات المالية والأبحاث المرتبطة بها؛ لأن صلاحيات المعالجة أو العرض أو إعادة النشر غير مثبتة لكل مصدر. ستظل واجهة المنصة والمنهجية وسجل الصلاحيات متاحة، ولن تُعرض بيانات غير مصرح بها.";
  const status = {
    schemaVersion: 2,
    status: publishedDatasets.length
      ? (withheld.length || withheldDocuments.length ? "source_data_published_with_owner_decisions" : "source_data_permissions_approved")
      : "source_data_withheld_pending_permissions",
    generatedAt,
    coverage,
    documentCoverage,
    messageAr,
    // Exact dataset-group allowlist consumed by the browser. Paths omitted here
    // are absent from the artifact and must never be requested by the client.
    publishedDatasets,
    datasets,
    withheld,
    withheldDocuments,
    provenanceInjected: injected.length
  };
  const output = resolve(root, "data/reference/publication-status.json");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(status, null, 2) + "\n", "utf8");
  const updateStatus = await buildUpdateStatus({ root, publication: status, registry, generatedAt });
  return { ...status, updateStatusSummary: { status: updateStatus.status, sources: updateStatus.sources.length, marketSession: updateStatus.marketSession } };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const registry = await loadRegistry();
  const status = await preparePagesPublication({ registry });
  process.stdout.write(JSON.stringify({
    status: status.status,
    publishedDatasets: status.publishedDatasets,
    classifiedDataFiles: status.coverage.classified,
    withheldDatasets: status.withheld.length,
    withheldDocuments: status.withheldDocuments.length,
    provenanceInjected: status.provenanceInjected,
    blockedDecisions: status.withheld.reduce((sum, item) => sum + item.blocked.length, 0),
    updateStatus: status.updateStatusSummary
  }, null, 2) + "\n");
}
