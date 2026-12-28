import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { buildObservations } from "./factor-discovery-lab.mjs";

const FEATURE_WINDOWS = {
  momentum5: "core20BarWindow", momentum20: "core20BarWindow",
  distanceSma20: "core20BarWindow", distanceSma50: "sma50BarWindow",
  distanceSma200: "sma200BarWindow", rsi14: "core20BarWindow",
  volumeRatio20: "core20BarWindow", volumeAcceleration5v20: "core20BarWindow",
  atrPct: "core20BarWindow", volatility20Pct: "core20BarWindow",
  closeLocation: "core20BarWindow", turnoverProxy: "core20BarWindow"
};
const WINDOW_THRESHOLDS = {
  core20BarWindow: { maxCalendarSpanDays: 35, maxInterbarGapDays: 5 },
  sma50BarWindow: { maxCalendarSpanDays: 90, maxInterbarGapDays: 7 },
  sma200BarWindow: { maxCalendarSpanDays: 365, maxInterbarGapDays: 10 }
};
const FEATURE_NAMES = Object.keys(FEATURE_WINDOWS);
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const quantile = (values, q) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const p = (sorted.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
};
const finite = Number.isFinite;

export function classifyLookbackFreshness(row, feature) {
  const windowKey = FEATURE_WINDOWS[feature];
  if (!windowKey) throw new Error(`Unknown feature: ${feature}`);
  const window = row.lookbackQuality?.[windowKey];
  if (!window || !finite(window.calendarSpanDays) || !finite(window.maxInterbarGapDays)) return "unknown";
  const threshold = WINDOW_THRESHOLDS[windowKey];
  return window.calendarSpanDays <= threshold.maxCalendarSpanDays &&
    window.maxInterbarGapDays <= threshold.maxInterbarGapDays ? "fresh" : "stale";
}
function metrics(rows) {
  const returns = rows.map(row => row.forwardReturnPct);
  const forwardCalendarDays = rows.map(row =>
    (Date.parse(`${row.exitDate}T00:00:00Z`) - Date.parse(`${row.entryDate}T00:00:00Z`)) / 86400000
  ).filter(value => finite(value) && value >= 0);
  return {
    n: rows.length,
    avgReturnPct: rows.length ? Number(mean(returns).toFixed(4)) : null,
    medianReturnPct: rows.length ? Number(quantile(returns, .5).toFixed(4)) : null,
    positiveRatePct: rows.length ? Number((100 * rows.filter(row => row.positive).length / rows.length).toFixed(2)) : null,
    hit3RatePct: rows.length ? Number((100 * rows.filter(row => row.hit3Pct).length / rows.length).toFixed(2)) : null,
    p10ReturnPct: rows.length ? Number(quantile(returns, .1).toFixed(4)) : null,
    p90ReturnPct: rows.length ? Number(quantile(returns, .9).toFixed(4)) : null,
    medianForwardCalendarDays: forwardCalendarDays.length ? Number(quantile(forwardCalendarDays, .5).toFixed(1)) : null,
    p90ForwardCalendarDays: forwardCalendarDays.length ? Number(quantile(forwardCalendarDays, .9).toFixed(1)) : null
  };
}
export function compareMatchedCalendarDuration(rows, feature, bucketForRow) {
  if (typeof bucketForRow !== "function") throw new Error("bucketForRow must be a function");
  const cells = new Map();
  let freshEligible = 0, staleEligible = 0;
  for (const row of rows) {
    const state = classifyLookbackFreshness(row, feature);
    if (state === "unknown") continue;
    const durationDays = (Date.parse(`${row.exitDate}T00:00:00Z`) - Date.parse(`${row.entryDate}T00:00:00Z`)) / 86400000;
    const quintile = bucketForRow(row);
    if (!finite(durationDays) || durationDays < 0 || !Number.isInteger(durationDays) || !Number.isInteger(quintile) || quintile < 0 || quintile > 4 || !finite(row.forwardReturnPct) || !row.ticker) continue;
    if (state === "fresh") freshEligible++; else staleEligible++;
    const key = JSON.stringify([row.ticker, durationDays, quintile]);
    if (!cells.has(key)) cells.set(key, { ticker: row.ticker, durationDays, fresh: [], stale: [] });
    cells.get(key)[state].push(row.forwardReturnPct);
  }
  const matched = [...cells.values()].filter(cell => cell.fresh.length && cell.stale.length);
  const weighted = matched.map(cell => ({ ...cell, weight: Math.min(cell.fresh.length, cell.stale.length), freshMean: mean(cell.fresh), staleMean: mean(cell.stale) }));
  const totalWeight = weighted.reduce((sum, cell) => sum + cell.weight, 0);
  const weightedMean = key => totalWeight ? weighted.reduce((sum, cell) => sum + cell[key] * cell.weight, 0) / totalWeight : null;
  const byDuration = new Map();
  for (const cell of weighted) { if (!byDuration.has(cell.durationDays)) byDuration.set(cell.durationDays, []); byDuration.get(cell.durationDays).push(cell); }
  const round = value => value === null ? null : Number(value.toFixed(4));
  const durationSummaries = [...byDuration.entries()].sort((a,b)=>a[0]-b[0]).map(([days,group])=>{
    const weight=group.reduce((sum,cell)=>sum+cell.weight,0);
    const freshMean=group.reduce((sum,cell)=>sum+cell.freshMean*cell.weight,0)/weight;
    const staleMean=group.reduce((sum,cell)=>sum+cell.staleMean*cell.weight,0)/weight;
    return {calendarDays:days,matchedTickerQuintileCells:group.length,matchedTickers:new Set(group.map(cell=>cell.ticker)).size,
      balancedCellWeightN:weight,freshAvgReturnPct:round(freshMean),staleAvgReturnPct:round(staleMean),freshMinusStaleAvgReturnPct:round(freshMean-staleMean)};
  });
  const freshAvg=weightedMean("freshMean"),staleAvg=weightedMean("staleMean");
  const matchedFreshRows=weighted.reduce((sum,cell)=>sum+cell.fresh.length,0),matchedStaleRows=weighted.reduce((sum,cell)=>sum+cell.stale.length,0);
  return {method:"exact ticker × integer entry-to-exit calendar days × frozen feature quintile; common cells weighted by min(fresh_n, stale_n)",
    freshEligibleRows:freshEligible,staleEligibleRows:staleEligible,matchedTickerQuintileCells:matched.length,
    matchedTickers:new Set(matched.map(cell=>cell.ticker)).size,matchedCalendarDurationDays:durationSummaries.map(item=>item.calendarDays),
    balancedCellWeightN:totalWeight,freshRowsInMatchedCells:matchedFreshRows,staleRowsInMatchedCells:matchedStaleRows,
    freshRowsUsedInBalancedEstimate:totalWeight,staleRowsUsedInBalancedEstimate:totalWeight,
    unmatchedFreshRows:freshEligible-totalWeight,unmatchedStaleRows:staleEligible-totalWeight,
    freshAvgReturnPct:round(freshAvg),staleAvgReturnPct:round(staleAvg),
    freshMinusStaleAvgReturnPct:freshAvg===null||staleAvg===null?null:round(freshAvg-staleAvg),byCalendarDuration:durationSummaries};
}

function evaluateFeature(train, validation, diagnostic, nonOverlap, feature) {
  const cutoffs = [.2, .4, .6, .8].map(q => quantile(train.map(row => row.features[feature]).filter(finite), q));
  const bucket = row => {
    const value = row.features[feature];
    if (!finite(value) || cutoffs.some(value => value === null)) return -1;
    const index = cutoffs.findIndex(cutoff => value <= cutoff);
    return index < 0 ? 4 : index;
  };
  const summarize = rows => {
    const valid = rows.filter(row => bucket(row) >= 0);
    const quintiles = Array.from({ length: 5 }, (_, q) => metrics(valid.filter(row => bucket(row) === q)));
    return {
      overall: metrics(valid), quintiles,
      topMinusBottomAvgPct: quintiles[4].avgReturnPct !== null && quintiles[0].avgReturnPct !== null
        ? Number((quintiles[4].avgReturnPct - quintiles[0].avgReturnPct).toFixed(4)) : null
    };
  };
  const split = rows => ({
    fresh: summarize(rows.filter(row => classifyLookbackFreshness(row, feature) === "fresh")),
    stale: summarize(rows.filter(row => classifyLookbackFreshness(row, feature) === "stale")),
    unknown: metrics(rows.filter(row => classifyLookbackFreshness(row, feature) === "unknown")),
    matchedCalendarDurationFreshVsStale: compareMatchedCalendarDuration(rows, feature, bucket)
  });
  return {
    feature, lookbackWindow: FEATURE_WINDOWS[feature], thresholds: WINDOW_THRESHOLDS[FEATURE_WINDOWS[feature]],
    trainingCutoffs: cutoffs.map(value => value === null ? null : Number(value.toFixed(6))),
    training: split(train), validation: split(validation),
    previouslyViewedPeriodDiagnostic: split(diagnostic),
    previouslyViewedPeriodDiagnosticNonOverlapping: split(nonOverlap)
  };
}
export function runFactorFreshnessAudit(index, docs, { horizon = 5, minIndex = 200 } = {}) {
  const built = buildObservations(index, docs, { horizon, minIndex });
  const rows = built.rows;
  const train = rows.filter(row => row.year >= 2019 && row.year <= 2022);
  const validation = rows.filter(row => row.year === 2023);
  const diagnostic = rows.filter(row => row.year >= 2024 && row.year <= 2026);
  const nonOverlap = diagnostic.filter(row => (row.signalIndex - minIndex) % (horizon + 1) === 0);
  const factors = FEATURE_NAMES.map(feature => evaluateFeature(train, validation, diagnostic, nonOverlap, feature));
  const freshnessCounts = Object.fromEntries(FEATURE_NAMES.map(feature => [feature, {
    training: Object.fromEntries(["fresh", "stale", "unknown"].map(state => [state, train.filter(row => classifyLookbackFreshness(row, feature) === state).length])),
    validation: Object.fromEntries(["fresh", "stale", "unknown"].map(state => [state, validation.filter(row => classifyLookbackFreshness(row, feature) === state).length])),
    previouslyViewedPeriodDiagnostic: Object.fromEntries(["fresh", "stale", "unknown"].map(state => [state, diagnostic.filter(row => classifyLookbackFreshness(row, feature) === state).length]))
  }]));
  return {
    schema_version: 1, status: "diagnostic_factor_freshness_not_validated",
    dataset: {
      source_repository: "sayedyehia1994-collab/egx-screener-site", asof: index.asof || null,
      dateRange: { from: index.dates?.[0] || null, to: index.dates?.at(-1) || null },
      tickerCount: (Array.isArray(index.tickers) ? index.tickers : Object.values(index.tickers || {})).length,
      audit: built.audit
    },
    protocol: {
      signalUsesDataThroughSignalClose: true, entry: "next available ticker-traded-bar close",
      exit: "close after five subsequent ticker-traded bars", horizonTickerBars: horizon,
      forwardCalendarDuration: "entry-to-exit calendar days reported for every freshness group and quintile; no calendar-time normalization applied",
      developmentYears: "2019-2022", validationYear: 2023,
      previouslyViewedDiagnosticYears: "2024-2026",
      freshnessPolicy: "fixed calendar-span and maximum-interbar-gap thresholds declared before comparing factor outcomes; no observations are removed",
      factorCutoffs: "quintile cutoffs learned globally on 2019-2022 development observations only and frozen for later periods and freshness groups",
      nonOverlap: "one observation per six ticker-local signal bars using deterministic spacing",
      returnBasis: "gross price-only; no fees or slippage"
    },
    freshnessPolicy: WINDOW_THRESHOLDS, freshnessCounts, factors,
    decision: "Freshness groups are diagnostic only. No stale observations are deleted, no factor is promoted, and no BUY or production signal is approved.",
    limitations: [
      "The 2024-2026 period has been inspected in prior research and is diagnostic, not an untouched holdout.",
      "Freshness thresholds are explicit research controls, not official EGX session-calendar truth; holidays and suspensions can affect calendar gaps.",
      "Bar-count indicators can span different calendar durations; this report measures that effect but does not repair prices or infer missing sessions.",
      "Current surviving ticker universe creates survivorship bias; no point-in-time constituent universe.",
      "Returns are gross price-only; fees, slippage, corporate actions and executable liquidity are not independently validated.",
      "The five-ticker-bar forward horizon can span different calendar durations; median and p90 forward calendar days are reported by group, but returns are not normalized to a common calendar-time horizon.",
      "Observations overlap across dates and are clustered by ticker; sample sizes overstate independent information.",
      "Quintile cutoffs are global across the development universe; cross-sectional composition and ticker-specific effects remain.",
      "This is a diagnostic research report, not a trading strategy, forecast, or recommendation."
    ]
  };
}
async function main() {
  const args = process.argv.slice(2), value = (key, fallback) => { const i = args.indexOf(key); return i >= 0 ? args[i + 1] : fallback; };
  const dir = resolve(value("--input-dir", "../egx-screener-site"));
  const out = resolve(value("--out", "/tmp/egx-factor-freshness-audit.json"));
  const index = JSON.parse(await readFile(join(dir, "chart-data-index.json"), "utf8"));
  const names = Array.isArray(index.tickers) ? index.tickers : Object.values(index.tickers || {});
  index.tickers = names;
  const docs = {};
  for (let start = 0; start < names.length; start += 20) {
    const batch = await Promise.all(names.slice(start, start + 20).map(async ticker =>
      [ticker, JSON.parse(await readFile(join(dir, "chart-data", ticker + ".json"), "utf8"))]));
    for (const [ticker, doc] of batch) docs[ticker] = doc;
  }
  const report = runFactorFreshnessAudit(index, docs);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({
    output: out, status: report.status, dataset: report.dataset,
    freshnessCounts: report.freshnessCounts,
    factors: report.factors.map(factor => ({
      feature: factor.feature,
      diagnosticFreshN: factor.previouslyViewedPeriodDiagnostic.fresh.overall.n,
      diagnosticStaleN: factor.previouslyViewedPeriodDiagnostic.stale.overall.n,
      freshSpread: factor.previouslyViewedPeriodDiagnostic.fresh.topMinusBottomAvgPct,
      staleSpread: factor.previouslyViewedPeriodDiagnostic.stale.topMinusBottomAvgPct
    }))
  }, null, 2));
}
if (process.argv[1] && new URL(import.meta.url).pathname === resolve(process.argv[1]))
  main().catch(error => { console.error(error); process.exitCode = 1; });
