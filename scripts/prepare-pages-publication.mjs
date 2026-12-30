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
  const withheld = [];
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
  const status = {
    schemaVersion: 1,
    status: withheld.length ? "source_data_withheld_pending_permissions" : "source_data_permissions_approved",
    generatedAt,
    coverage,
    messageAr: withheld.length
      ? "تم تعليق عرض مجموعات بيانات السوق والبيانات المالية والأبحاث المرتبطة بها؛ لأن صلاحيات المعالجة أو العرض أو إعادة النشر غير مثبتة لكل مصدر. ستظل واجهة المنصة والمنهجية وسجل الصلاحيات متاحة، ولن تُعرض بيانات غير مصرح بها."
      : "اجتازت مجموعات البيانات بوابة الصلاحيات المسجلة.",
    withheld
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
    blockedDecisions: status.withheld.reduce((sum, item) => sum + item.blocked.length, 0)
  }, null, 2) + "\n");
}
