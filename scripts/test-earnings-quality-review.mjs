import assert from "node:assert/strict";
import fs from "node:fs";
import { buildEarningsQualityReview } from "./build-earnings-quality-review.mjs";

const index = JSON.parse(fs.readFileSync("data/financial-statements/derived/financial-metrics-index.json", "utf8"));
const report = buildEarningsQualityReview(index);
assert.equal(report.status, "research_only");
assert.equal(report.scoring, false);
assert.equal(report.ranking, false);
assert.equal(report.issuerCount, 4);
assert.match(report.coverageWarning, /not full-EGX coverage/);
const byTicker = Object.fromEntries(report.issuers.map(item => [item.ticker, item]));
assert.equal(byTicker.ETRS.operatingCashToNetProfit.value, 0.207942);
assert.equal(byTicker.TMGH.operatingCashToNetProfit.value, 0.477354);
assert.equal(byTicker.FWRY.operatingCashToNetProfit.value, 0.965908);
assert.equal(byTicker.BONY.operatingCashToNetProfit.value, 0.288807);
for (const issuer of report.issuers) {
  assert.match(issuer.operatingCashToNetProfit.interpretation, /descriptive observation|at least equal|unavailable/);
  assert.ok(Array.isArray(issuer.sourceUrls) && issuer.sourceUrls.length > 0);
}
assert.equal(byTicker.ETRS.freeCashFlow.status, "unavailable");
assert.equal(byTicker.TMGH.freeCashFlow.status, "unavailable");
assert.equal(byTicker.FWRY.freeCashFlow.status, "calculated");
assert.equal(byTicker.BONY.freeCashFlow.status, "calculated");
assert.ok(byTicker.ETRS.observations.some(x => x.code === "non_recurring_bargain_purchase_gain"));
assert.ok(byTicker.TMGH.observations.some(x => x.code === "material_fair_value_revaluation_gain"));
assert.ok(byTicker.BONY.observations.some(x => x.code === "material_fair_value_revaluation_gain"));
assert.ok(byTicker.TMGH.observations.some(x => x.code === "net_profit_includes_non_controlling_interest"));
assert.throws(() => buildEarningsQualityReview({ schema_version: 2, records: {} }), /invalid_financial_metrics_index/);
console.log("Earnings-quality descriptive review tests passed.");
