#!/usr/bin/env node
/**
 * Build a Pages artifact without source-derived datasets whose processing or
 * public display rights are not explicitly approved in source-permissions.json.
 * Unknown source IDs fail closed through the shared permission evaluator.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadRegistry, decide } from "./source-permission-gate.mjs";

export const DATASET_RULES = [
  { path: "data/legacy-snapshot", sources: ["egx_official", "mubasher", "tradingview", "yahoo_yfinance"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/financial-statements", sources: ["issuer_ir"], uses: ["store", "process", "display", "redistribute"] },
  { path: "data/backtest-results.json", sources: ["mubasher", "tradingview", "yahoo_yfinance"], uses: ["process", "display"] },
  { path: "data/news-feed.json", sources: ["arab_finance"], uses: ["collect", "store", "process", "display", "redistribute"] },
  { path: "data/reference/ticker-master.json", sources: ["egx_official"], uses: ["store", "process", "display"] },
  { path: "data/reference/market-data-quality.json", sources: ["mubasher", "tradingview", "yahoo_yfinance"], uses: ["process", "display"] },
  { path: "data/reference/research-exclusion-events.json", sources: ["egx_official", "issuer_ir"], uses: ["process", "display"] },
  { path: "data/reference/technical-research-status.json", sources: ["mubasher", "tradingview", "yahoo_yfinance"], uses: ["process", "display"] },
  { path: "data/reference/company-event-register.json", sources: ["egx_official", "issuer_ir"], uses: ["store", "process", "display"] },
  { path: "data/reference/corporate-actions-register.json", sources: ["egx_official", "mcdr_official", "issuer_ir"], uses: ["store", "process", "display"] },
  { path: "data/reference/issuer-events-register.json", sources: ["egx_official", "fra_official", "issuer_ir"], uses: ["store", "process", "display"] },
  { path: "data/reference/sector-classification-evidence.json", sources: ["egx_official"], uses: ["store", "process", "display"] }
];

export async function preparePagesPublication({ root = process.cwd(), registry, generatedAt = new Date().toISOString() } = {}) {
  if (!registry) throw new Error("source_permission_registry_required");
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
    withheldDatasets: status.withheld.length,
    blockedDecisions: status.withheld.reduce((sum, item) => sum + item.blocked.length, 0)
  }, null, 2) + "\n");
}
