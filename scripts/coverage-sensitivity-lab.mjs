import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { buildObservations } from "./factor-discovery-lab.mjs";
import { normalizeSeries } from "./run-historical-backtest.mjs";

const RULES = [
  { id: "momentum_volume", factors: ["momentum20", "volumeAcceleration5v20"] },
  { id: "momentum_volume_volatility", factors: ["momentum20", "volumeAcceleration5v20", "volatility20Pct"] },
  { id: "volume_volatility_atr", factors: ["volumeAcceleration5v20", "volatility20Pct", "atrPct"] },
  { id: "momentum_rsi_volume", factors: ["momentum20", "rsi14", "volumeAcceleration5v20"] },
  { id: "momentum_volatility_rsi", factors: ["momentum20", "volatility20Pct", "rsi14"] }
];

const finite = Number.isFinite;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const quantile = (values, q) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position), upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
};
const round = (value, digits = 4) => finite(value) ? Number(value.toFixed(digits)) : null;

function metrics(rows) {
  const returns = rows.map(row => row.forwardReturnPct);
  return {
    n: returns.length,
    tickerCount: new Set(rows.map(row => row.ticker)).size,
    avgReturnPct: round(mean(returns)),
    medianReturnPct: round(quantile(returns, 0.5)),
    positiveRatePct: returns.length ? round(100 * rows.filter(row => row.positive).length / returns.length, 2) : null,
    hit3RatePct: returns.length ? round(100 * rows.filter(row => row.hit3Pct).length / returns.length, 2) : null,
    p10ReturnPct: round(quantile(returns, 0.1)),
    p90ReturnPct: round(quantile(returns, 0.9)),
    worstObservedReturnPct: returns.length ? round(Math.min(...returns)) : null
  };
}

function cutoffMap(train, rule) {
  return Object.fromEntries(rule.factors.map(factor => [
    factor,
    quantile(train.map(row => row.features[factor]).filter(finite), 0.6)
  ]));
}

function matchesRule(row, rule, cuts) {
  return rule.factors.every(factor => finite(row.features[factor]) && row.features[factor] >= cuts[factor]);
}

/**
 * Uses only the trailing 200 ticker bars ending on the signal date.
 * The denominator is the number of shared legacy-index date slots between
 * the first and last bar in that window, not an official EGX trading calendar.
 */
function measureSignalQualityWithMap(index, bars, signalIndex, indexByDate) {
  const signalBar = bars[signalIndex];
  const coreStart = bars[signalIndex - 20];
  const smaStart = bars[signalIndex - 199];
  if (!signalBar || !coreStart || !smaStart) return null;

  const signalSlot = indexByDate.get(signalBar.date);
  const smaStartSlot = indexByDate.get(smaStart.date);
  if (!Number.isInteger(signalSlot) || !Number.isInteger(smaStartSlot) || signalSlot < smaStartSlot) return null;

  const trailingIndexSlots = signalSlot - smaStartSlot + 1;
  const trailing200SharedIndexDensityPct = 100 * 200 / trailingIndexSlots;
  const core20Window = bars.slice(signalIndex - 20, signalIndex + 1);
  const sma200Window = bars.slice(signalIndex - 199, signalIndex + 1);
  const maxGapDays = window => {
    let maximum = 0;
    for (let i = 1; i < window.length; i++) {
      maximum = Math.max(maximum, (Date.parse(window[i].date) - Date.parse(window[i - 1].date)) / 86400000);
    }
    return maximum;
  };
  return {
    core20CalendarSpanDays: (Date.parse(signalBar.date) - Date.parse(coreStart.date)) / 86400000,
    core20MaxInterbarGapDays: maxGapDays(core20Window),
    sma200CalendarSpanDays: (Date.parse(signalBar.date) - Date.parse(smaStart.date)) / 86400000,
    sma200MaxInterbarGapDays: maxGapDays(sma200Window),
    trailing200SharedIndexSlots: trailingIndexSlots,
    trailing200SharedIndexDensityPct
  };
}

export function measureSignalQuality(index, bars, signalIndex) {
  const indexByDate = new Map((index.dates || []).map((date, position) => [date, position]));
  return measureSignalQualityWithMap(index, bars, signalIndex, indexByDate);
}

const FILTERS = [
  { id: "all_observations", description: "No quality filter", test: () => true },
  { id: "core20_gap_le_5d", description: "Core 20-bar window maximum interbar gap <= 5 calendar days", test: q => q.core20MaxInterbarGapDays <= 5 },
  { id: "core20_gap_le_10d", description: "Core 20-bar window maximum interbar gap <= 10 calendar days", test: q => q.core20MaxInterbarGapDays <= 10 },
  { id: "core20_gap_le_20d", description: "Core 20-bar window maximum interbar gap <= 20 calendar days", test: q => q.core20MaxInterbarGapDays <= 20 },
  { id: "core20_span_le_35d", description: "Core 20-bar window calendar span <= 35 days", test: q => q.core20CalendarSpanDays <= 35 },
  { id: "core20_span_le_45d", description: "Core 20-bar window calendar span <= 45 days", test: q => q.core20CalendarSpanDays <= 45 },
  { id: "core20_span_le_60d", description: "Core 20-bar window calendar span <= 60 days", test: q => q.core20CalendarSpanDays <= 60 },
  { id: "sma200_gap_le_10d", description: "SMA200 window maximum interbar gap <= 10 calendar days", test: q => q.sma200MaxInterbarGapDays <= 10 },
  { id: "sma200_gap_le_20d", description: "SMA200 window maximum interbar gap <= 20 calendar days", test: q => q.sma200MaxInterbarGapDays <= 20 },
  { id: "sma200_gap_le_30d", description: "SMA200 window maximum interbar gap <= 30 calendar days", test: q => q.sma200MaxInterbarGapDays <= 30 },
  { id: "trailing200_density_ge_50pct", description: "At least 50% density across shared index slots in the trailing 200-bar window", test: q => q.trailing200SharedIndexDensityPct >= 50 },
  { id: "trailing200_density_ge_75pct", description: "At least 75% density across shared index slots in the trailing 200-bar window", test: q => q.trailing200SharedIndexDensityPct >= 75 },
  { id: "trailing200_density_ge_90pct", description: "At least 90% density across shared index slots in the trailing 200-bar window", test: q => q.trailing200SharedIndexDensityPct >= 90 },
  { id: "combined_core20_gap10_sma200_gap20", description: "Core 20-bar maximum gap <= 10 days and SMA200 maximum gap <= 20 days", test: q => q.core20MaxInterbarGapDays <= 10 && q.sma200MaxInterbarGapDays <= 20 }
];

function periodRows(rows, predicate) {
  const selected = rows.filter(predicate);
  const nonOverlap = selected.filter(row => (row.signalIndex - 200) % 6 === 0);
  return {
    allSignals: metrics(selected),
    nonOverlappingEverySixthTickerBar: metrics(nonOverlap)
  };
}

export function runCoverageSensitivity(index, documents, { horizon = 5, minIndex = 200 } = {}) {
  const built = buildObservations(index, documents, { horizon, minIndex });
  const rows = built.rows;
  const barsByTicker = {};
  for (const ticker of (Array.isArray(index?.tickers) ? index.tickers : Object.keys(documents || {}))) {
    if (documents[ticker]) barsByTicker[ticker] = normalizeSeries(index, documents[ticker]).bars;
  }

  const qualityByKey = new Map();
  const indexByDate = new Map((index.dates || []).map((date, position) => [date, position]));
  for (const row of rows) {
    const quality = measureSignalQualityWithMap(index, barsByTicker[row.ticker] || [], row.signalIndex, indexByDate);
    if (quality) qualityByKey.set(row, quality);
  }
  const eligibleRows = rows.filter(row => qualityByKey.has(row));
  const train = eligibleRows.filter(row => row.year >= 2019 && row.year <= 2022);
  const validation = eligibleRows.filter(row => row.year === 2023);
  const diagnostic = eligibleRows.filter(row => row.year >= 2024 && row.year <= 2026);

  // Freeze all factor cutoffs on the unfiltered 2019-2022 development cohort.
  // This isolates the impact of eligibility filters from any threshold refitting.
  const cutoffs = Object.fromEntries(RULES.map(rule => [rule.id, cutoffMap(train, rule)]));
  const filters = FILTERS.map(filter => {
    const keep = row => {
      const quality = qualityByKey.get(row);
      return Boolean(quality && filter.test(quality));
    };
    const trainKept = train.filter(keep);
    const validationKept = validation.filter(keep);
    const diagnosticKept = diagnostic.filter(keep);
    const candidateResults = RULES.map(rule => {
      const cuts = cutoffs[rule.id];
      const match = row => matchesRule(row, rule, cuts);
      const validationSummary = periodRows(validationKept, match);
      const diagnosticSummary = periodRows(diagnosticKept, match);
      return {
        id: rule.id,
        factors: rule.factors,
        frozenDevelopmentCutoffs: cuts,
        training: periodRows(trainKept, match),
        validation: validationSummary,
        previouslyViewedDiagnostic2024to2026: diagnosticSummary,
        validationEligible: validationSummary.allSignals.n >= 100 && validationSummary.nonOverlappingEverySixthTickerBar.n >= 20
      };
    });
    const validationRanking = [...candidateResults].filter(result => result.validationEligible)
      .sort((a, b) => (b.validation.allSignals.avgReturnPct ?? -Infinity) - (a.validation.allSignals.avgReturnPct ?? -Infinity))
      .map((result, position) => ({ rank: position + 1, id: result.id, avgReturnPct: result.validation.allSignals.avgReturnPct, n: result.validation.allSignals.n }));
    return {
      id: filter.id,
      description: filter.description,
      retention: {
        training: { keptObservations: trainKept.length, originalObservations: train.length, keptTickers: new Set(trainKept.map(row => row.ticker)).size },
        validation: { keptObservations: validationKept.length, originalObservations: validation.length, keptTickers: new Set(validationKept.map(row => row.ticker)).size },
        previouslyViewedDiagnostic2024to2026: { keptObservations: diagnosticKept.length, originalObservations: diagnostic.length, keptTickers: new Set(diagnosticKept.map(row => row.ticker)).size }
      },
      candidates: candidateResults,
      validationRanking
    };
  });

  return {
    schema_version: 1,
    status: "exploratory_lookback_coverage_sensitivity_not_validated",
    dataset: {
      source_repository: "sayedyehia1994-collab/egx-screener-site",
      asof: index.asof || index.dates?.at(-1) || null,
      dateRange: { from: index.dates?.[0] || null, to: index.dates?.at(-1) || null },
      tickerCount: (Array.isArray(index.tickers) ? index.tickers : Object.values(index.tickers || {})).length,
      observations: rows.length,
      observationsWithMeasurableQuality: eligibleRows.length,
      tickersWithUsable200BarHistory: Object.keys(barsByTicker).filter(ticker => barsByTicker[ticker].length >= 200).length,
      audit: built.audit
    },
    protocol: {
      developmentYears: "2019-2022",
      validationYear: 2023,
      previouslyViewedDiagnosticYears: "2024-2026",
      entry: "next available ticker-traded-bar close",
      exit: "close after five subsequent ticker-traded bars",
      returnBasis: "gross price-only forward return before fees and slippage",
      factorCutoffs: "frozen at the 60th percentile from the unfiltered 2019-2022 development cohort; no refitting per filter",
      qualityFilterTiming: "signal-time only; trailing windows end at signal close; no future bars are used to classify signal quality",
      densityDenominator: "shared legacy archive index date slots, not an official EGX trading-session calendar",
      nonOverlap: "one observation per six ticker bars, deterministic ticker-local spacing",
      selection: "validation ranking uses 2023 only; 2024-2026 are previously viewed diagnostics, not an untouched holdout"
    },
    filters: filters.map(({ id, description, retention, validationRanking }) => ({ id, description, retention, validationRanking })),
    candidatesByFilter: Object.fromEntries(filters.map(filter => [filter.id, filter.candidates])),
    decision: "No filter threshold or candidate is approved for production or as a BUY signal.",
    limitations: [
      "Research sensitivity only; thresholds are diagnostic candidates, not production gates.",
      "Shared-index date slots are a proxy and are not an authoritative EGX trading calendar; missing slots do not prove a missed trade.",
      "The source archive has no verified point-in-time universe and creates survivorship bias.",
      "Returns are gross price-only; corporate-action basis, dividends, fees, slippage and executable liquidity are not independently validated.",
      "The 2024-2026 diagnostic period has been inspected in prior work and is not an untouched holdout.",
      "The filter variants are multiple comparisons; no multiple-testing correction or probability calibration is applied.",
      "This sensitivity holds development cutoffs fixed to isolate filtering effects; it does not refit thresholds for each filtered cohort.",
      "No observations are altered, filled forward, or removed from the source archive."
    ]
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (key, fallback) => { const position = args.indexOf(key); return position >= 0 ? args[position + 1] : fallback; };
  const inputDir = resolve(value("--input-dir", "../egx-screener-site"));
  const output = resolve(value("--out", "/tmp/egx-coverage-sensitivity.json"));
  const index = JSON.parse(await readFile(join(inputDir, "chart-data-index.json"), "utf8"));
  const names = Array.isArray(index.tickers) ? index.tickers : Object.values(index.tickers || {});
  index.tickers = names;
  const documents = {};
  for (let start = 0; start < names.length; start += 20) {
    const batch = await Promise.all(names.slice(start, start + 20).map(async ticker => [
      ticker,
      JSON.parse(await readFile(join(inputDir, "chart-data", ticker + ".json"), "utf8"))
    ]));
    for (const [ticker, document] of batch) documents[ticker] = document;
  }
  const report = runCoverageSensitivity(index, documents);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({
    output,
    status: report.status,
    dataset: report.dataset,
    filters: report.filters,
    decision: report.decision
  }, null, 2));
}

if (process.argv[1] && new URL(import.meta.url).pathname === resolve(process.argv[1])) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
