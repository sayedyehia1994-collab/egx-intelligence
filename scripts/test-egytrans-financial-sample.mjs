import assert from "node:assert/strict";
import fs from "node:fs";
import { validateStatement } from "./validate-financial-statement.mjs";
import { buildFinancialMetrics } from "./build-financial-metrics.mjs";
import { auditFinancialReconciliation } from "./audit-financial-reconciliation.mjs";

const path = "data/financial-statements/samples/egytrans-2025-consolidated.json";
const documents = JSON.parse(fs.readFileSync(path, "utf8"));
assert.equal(documents.length, 2);
for (const document of documents) assert.equal(validateStatement(document).valid, true);

const metrics = buildFinancialMetrics(documents);
assert.equal(metrics.valid, true);
const group = metrics.groups[0];
const currentRatio = group.metrics.find(item => item.code === "current_ratio");
assert.equal(currentRatio.status, "calculated");
assert.ok(Math.abs(currentRatio.value - (963711013 / 438625849)) < 1e-12);
const leverage = group.metrics.find(item => item.code === "liabilities_to_equity");
assert.equal(leverage.status, "calculated");
assert.ok(Math.abs(leverage.value - (527097677 / 1113806483)) < 1e-12);
const freeCashFlow = group.metrics.find(item => item.code === "free_cash_flow");
assert.equal(freeCashFlow.status, "unavailable", "FCF must remain unavailable until capex extraction is verified");

const cashFlow = documents.find(item => item.statement_type === "cash_flow");
assert.equal(cashFlow.line_items.find(item => item.code === "cash_from_operations").value, 26970173);
const reconciliation = auditFinancialReconciliation(documents);
assert.equal(reconciliation.valid, true);
assert.deepEqual(reconciliation.counts, { pass: 2, review: 0, unavailable: 0 });

console.log("Egytrans FY2025 source-sample tests passed: 2 admitted statements, current ratio and leverage calculated, 2 reconciliation checks passed; FCF correctly unavailable.");
