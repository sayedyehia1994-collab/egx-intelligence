import assert from "node:assert/strict";
import { runCoverageSensitivity, measureSignalQuality } from "./coverage-sensitivity-lab.mjs";

function makeSeries({ start = "2019-01-01", count = 2600, stepDays = 1, ticker = "T" } = {}) {
  const bars = [];
  for (let i = 0; i < count; i++) {
    const date = new Date(Date.parse(start) + i * stepDays * 86400000).toISOString().slice(0, 10);
    const close = 100 + i * 0.025 + Math.sin(i / 9) * 2 + Math.sin(i / 31);
    bars.push({ date, open: close - 0.1, high: close + 1, low: close - 1, close, volume: 1000 + (i * 37) % 900 });
  }
  return { ticker, bars };
}

function toDocument(bars, dateIndex) {
  return {
    i: bars.map(bar => dateIndex.get(bar.date)),
    o: bars.map(bar => bar.open),
    h: bars.map(bar => bar.high),
    l: bars.map(bar => bar.low),
    c: bars.map(bar => bar.close),
    v: bars.map(bar => bar.volume)
  };
}

const dense = makeSeries({ ticker: "DENSE", count: 2600, stepDays: 1 });
const sparse = makeSeries({ ticker: "SPARSE", count: 260, stepDays: 10 });
const dates = [...new Set([...dense.bars, ...sparse.bars].map(bar => bar.date))].sort();
const dateIndex = new Map(dates.map((date, position) => [date, position]));
const index = { dates, asof: dates.at(-1), tickers: ["DENSE", "SPARSE"] };
const documents = {
  DENSE: toDocument(dense.bars, dateIndex),
  SPARSE: toDocument(sparse.bars, dateIndex)
};

const denseBars = dense.bars;
const denseQuality = measureSignalQuality(index, denseBars, 220);
const sparseQuality = measureSignalQuality(index, sparse.bars, 220);
assert.equal(denseQuality.trailing200SharedIndexDensityPct, 100);
assert.ok(sparseQuality.trailing200SharedIndexDensityPct < 15);
assert.equal(denseQuality.core20MaxInterbarGapDays, 1);
assert.equal(sparseQuality.core20MaxInterbarGapDays, 10);

const report = runCoverageSensitivity(index, documents, { minIndex: 200 });
assert.equal(report.status, "exploratory_lookback_coverage_sensitivity_not_validated");
assert.equal(report.protocol.validationYear, 2023);
assert.equal(report.protocol.developmentYears, "2019-2022");
assert.ok(report.filters.some(filter => filter.id === "all_observations"));
assert.ok(report.filters.some(filter => filter.id === "core20_gap_le_5d"));
assert.ok(report.filters.some(filter => filter.id === "trailing200_density_ge_50pct"));
assert.equal(report.filters.find(filter => filter.id === "all_observations").retention.validation.keptObservations,
  report.filters.find(filter => filter.id === "all_observations").retention.validation.originalObservations);
assert.ok(report.filters.find(filter => filter.id === "core20_gap_le_5d").retention.previouslyViewedDiagnostic2024to2026.keptObservations <
  report.filters.find(filter => filter.id === "all_observations").retention.previouslyViewedDiagnostic2024to2026.keptObservations);
assert.ok(report.filters.find(filter => filter.id === "trailing200_density_ge_50pct").retention.previouslyViewedDiagnostic2024to2026.keptTickers <
  report.filters.find(filter => filter.id === "all_observations").retention.previouslyViewedDiagnostic2024to2026.keptTickers);
assert.equal(report.decision, "No filter threshold or candidate is approved for production or as a BUY signal.");
for (const filter of report.filters) {
  assert.ok(Array.isArray(filter.validationRanking));
  assert.ok(filter.retention.training.originalObservations > 0);
}
console.log("Coverage sensitivity lab PASS: signal-time lookback quality, shared-index density, frozen development cutoffs and chronological samples.");
