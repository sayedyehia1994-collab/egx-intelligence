import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeSeries } from "./run-historical-backtest.mjs";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const finite = value => typeof value === "number" && Number.isFinite(value);
const round = (value, places = 4) => finite(value) ? Number(value.toFixed(places)) : null;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const quantile = (values, q) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position), upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
};
const max = values => values.length ? Math.max(...values) : null;
const min = values => values.length ? Math.min(...values) : null;

function summarizeReturns(values) {
  return {
    observations: values.length,
    meanPct: round(mean(values)),
    medianPct: round(quantile(values, 0.5)),
    positiveRatePct: values.length ? round(100 * values.filter(value => value > 0).length / values.length, 2) : null,
    p10Pct: round(quantile(values, 0.1)),
    p90Pct: round(quantile(values, 0.9))
  };
}

function periodFor(signalYear, exitYear) {
  if (signalYear >= 2019 && signalYear <= 2022 && exitYear <= 2022) return "development_2019_2022";
  if (signalYear === 2023 && exitYear === 2023) return "validation_2023";
  if (signalYear >= 2024 && signalYear <= 2026 && exitYear <= 2026) return "retrospective_2024_2026";
  return null;
}

function overlaps(start, end, event) {
  return typeof event.from === "string" && typeof event.to === "string" &&
    start <= event.to && end >= event.from;
}

function eventWindowsForTicker(exclusions, ticker) {
  return (exclusions?.events || [])
    .filter(event => event?.ticker === ticker && typeof event.from === "string" && typeof event.to === "string")
    .map(event => ({ ...event, hard: ["reported_final_delisting", "inactive_market_mandatory_delisting_process"].includes(event.classification) }));
}

export function detectTickerBehaviorEvents(bars, { lookbackBars = 252 } = {}) {
  const events = {
    low_price_zone: [],
    surge_then_pullback: [],
    failed_20bar_high_breakout: []
  };
  if (!Array.isArray(bars) || bars.length <= lookbackBars) return events;

  // Monotonic deque keeps the trailing-low feature O(n) across the full universe.
  const lowDeque = [];
  let dequeHead = 0;
  for (let j = 0; j < lookbackBars; j++) {
    while (lowDeque.length > dequeHead && bars[lowDeque.at(-1)].close >= bars[j].close) lowDeque.pop();
    lowDeque.push(j);
  }
  // Labels require no future bars; each requested horizon independently checks outcome availability.
  for (let i = lookbackBars; i < bars.length; i++) {
    while (dequeHead < lowDeque.length && lowDeque[dequeHead] < i - lookbackBars) dequeHead++;
    const priorLow = bars[lowDeque[dequeHead]].close;
    const prior20 = bars.slice(i - 20, i);
    const close = bars[i].close;
    const prior20High = max(prior20.map(bar => bar.high));
    const prior20CloseHigh = max(prior20.map(bar => bar.close));
    const momentum20Pct = (close / bars[i - 20].close - 1) * 100;

    if (finite(priorLow) && close >= priorLow * 0.95 && close <= priorLow * 1.05) events.low_price_zone.push(i);
    if (momentum20Pct >= 8 && close <= prior20CloseHigh * 0.95) events.surge_then_pullback.push(i);
    if (finite(prior20High) && bars[i].high >= prior20High * 1.01 && close < prior20High) {
      events.failed_20bar_high_breakout.push(i);
    }

    const nextIndex = i;
    while (lowDeque.length > dequeHead && bars[lowDeque.at(-1)].close >= bars[nextIndex].close) lowDeque.pop();
    lowDeque.push(nextIndex);
  }
  return events;
}

function summarizeTickerEvent(bars, signalIndices, baselineIndices, windows, horizon, periodName) {
  const collect = (indices, excludeSoft) => {
    const returns = [];
    let hardExcluded = 0, softExcluded = 0, invalid = 0;
    for (const index of indices) {
      const entryIndex = index + 1;
      const exitIndex = entryIndex + horizon;
      const signalDate = bars[index].date, exitDate = bars[exitIndex].date;
      const period = periodFor(Number(signalDate.slice(0, 4)), Number(exitDate.slice(0, 4)));
      if (period !== periodName) continue;
      const pathWindows = windows.filter(window => overlaps(signalDate, exitDate, window));
      if (pathWindows.some(window => window.hard)) { hardExcluded++; continue; }
      if (excludeSoft && pathWindows.some(window => !window.hard)) { softExcluded++; continue; }
      const entry = bars[entryIndex].close, exit = bars[exitIndex].close;
      if (!(finite(entry) && finite(exit) && entry > 0 && exit > 0)) { invalid++; continue; }
      returns.push((exit / entry - 1) * 100);
    }
    return { ...summarizeReturns(returns), hardExcluded, softExcluded, invalid };
  };
  const all = collect(signalIndices, false);
  const eventQuarantined = collect(signalIndices, true);
  const baseline = collect(baselineIndices, false);
  const baselineEventQuarantined = collect(baselineIndices, true);
  return {
    all,
    eventQuarantined,
    tickerBaseline: baseline,
    tickerBaselineEventQuarantined: baselineEventQuarantined,
    eventMinusBaselineMeanPct: all.meanPct === null || baseline.meanPct === null ? null : round(all.meanPct - baseline.meanPct),
    eventQuarantinedMinusBaselinePct: eventQuarantined.meanPct === null || baselineEventQuarantined.meanPct === null
      ? null : round(eventQuarantined.meanPct - baselineEventQuarantined.meanPct)
  };
}

function buildTickerProfile(ticker, normalized, exclusions, { lookbackBars, horizons }) {
  const bars = normalized.bars;
  const windows = eventWindowsForTicker(exclusions, ticker);
  const eventSignals = detectTickerBehaviorEvents(bars, { lookbackBars });
  const eventTypes = Object.keys(eventSignals);
  const patterns = {};
  for (const horizon of horizons) {
    const baselineIndices = [];
    // A signal consumes its signal bar plus entry and horizon outcome bars.
    for (let i = lookbackBars; i + horizon + 1 < bars.length; i += horizon + 2) baselineIndices.push(i);
    for (const eventType of eventTypes) {
      patterns[eventType] ??= {};
      const periods = {};
      for (const periodName of ["development_2019_2022", "validation_2023", "retrospective_2024_2026"]) {
        const candidates = eventSignals[eventType].filter(index => {
          const exitIndex = index + horizon + 1;
          return exitIndex < bars.length &&
            periodFor(Number(bars[index].date.slice(0, 4)), Number(bars[exitIndex].date.slice(0, 4))) === periodName;
        });
        const selected = [];
        let lastExitIndex = -1;
        for (const index of candidates) {
          const exitIndex = index + horizon + 1;
          if (index <= lastExitIndex) continue;
          selected.push(index);
          lastExitIndex = exitIndex;
        }
        periods[periodName] = summarizeTickerEvent(bars, selected, baselineIndices, windows, horizon, periodName);
      }
      patterns[eventType][String(horizon)] = {
        horizonTickerBars: horizon,
        eventDefinition: eventType,
        nonOverlappingEvents: true,
        minimumSignalSeparationTickerBars: horizon + 2,
        periods
      };
    }
  }

  const returns20 = [];
  let hardExcludedDescriptiveReturns = 0;
  for (let i = 1; i < bars.length; i++) {
    const currentYear = Number(bars[i].date.slice(0, 4));
    if (currentYear < 2019 || currentYear > 2026) continue;
    const pathStart = bars[i - 1].date, pathEnd = bars[i].date;
    if (windows.some(window => window.hard && overlaps(pathStart, pathEnd, window))) {
      hardExcludedDescriptiveReturns++;
      continue;
    }
    returns20.push((bars[i].close / bars[i - 1].close - 1) * 100);
  }
  const eligibleHorizons = horizons.filter(horizon => bars.length >= lookbackBars + horizon + 2);
  const historyStatus = eligibleHorizons.length === horizons.length
    ? "measured_research_only"
    : eligibleHorizons.length > 0 ? "partial_history_research_only" : "insufficient_history";
  return {
    ticker,
    status: historyStatus,
    coverage: {
      eligibleHorizonsTickerBars: eligibleHorizons,
      rawBars: normalized.audit.rawBars,
      usableBars: normalized.audit.usableBars,
      zeroVolumeBars: normalized.audit.zeroVolumeBars,
      invalidBars: normalized.audit.invalidBars,
      invalidIndices: normalized.audit.invalidIndices,
      arrayLengthMismatch: normalized.audit.arrayLengthMismatch,
      firstDate: bars[0]?.date || null,
      lastDate: bars.at(-1)?.date || null,
      usableBarsForBehaviorStudy: bars.length
    },
    descriptiveReturnDistribution: { ...summarizeReturns(returns20), hardExcluded: hardExcludedDescriptiveReturns },
    eventWindows: {
      loaded: windows.length,
      hard: windows.filter(window => window.hard).length,
      soft: windows.filter(window => !window.hard).length
    },
    patterns
  };
}

export function buildTickerBehaviorStudy(index, seriesDocs, exclusions, {
  lookbackBars = 252,
  horizons = [5, 20, 60],
  minimumBars = 314
} = {}) {
  if (!Array.isArray(index?.dates) || !index.dates.length) throw new Error("Historical session index is required");
  const names = Array.isArray(index.tickers) ? index.tickers : Object.keys(index.tickers || {});
  const profiles = [];
  const audit = {
    tickerFilesExpected: names.length, tickerFilesLoaded: 0, tickerFilesMissing: 0,
    tickersWithMinimumHistory: 0, tickersInsufficientHistory: 0,
    rawBars: 0, usableBars: 0, zeroVolumeBars: 0, invalidBars: 0, invalidIndices: 0,
    arrayLengthMismatches: 0, tickersWithPartialHorizonHistory: 0,
    tickersWithNoEligibleHorizonHistory: 0, eventWindowsLoaded: exclusions?.events?.length || 0
  };
  for (const ticker of names) {
    const doc = seriesDocs[ticker];
    if (!doc) { audit.tickerFilesMissing++; continue; }
    audit.tickerFilesLoaded++;
    const normalized = normalizeSeries(index, doc);
    for (const key of ["rawBars", "usableBars", "zeroVolumeBars", "invalidBars", "invalidIndices"]) {
      audit[key] += normalized.audit[key] || 0;
    }
    if (normalized.audit.arrayLengthMismatch) audit.arrayLengthMismatches++;
    if (normalized.bars.length >= minimumBars) audit.tickersWithMinimumHistory++;
    else audit.tickersInsufficientHistory++;
    const eligibleHorizonCount = horizons.filter(horizon => normalized.bars.length >= lookbackBars + horizon + 2).length;
    if (eligibleHorizonCount > 0 && eligibleHorizonCount < horizons.length) audit.tickersWithPartialHorizonHistory++;
    if (eligibleHorizonCount === 0) audit.tickersWithNoEligibleHorizonHistory++;
    profiles.push(buildTickerProfile(ticker, normalized, exclusions, { lookbackBars, horizons }));
  }
  const summary = {};
  for (const eventType of ["low_price_zone", "surge_then_pullback", "failed_20bar_high_breakout"]) {
    summary[eventType] = {};
    for (const horizon of horizons) {
      const periodRows = profiles
        .filter(profile => profile.coverage.eligibleHorizonsTickerBars.includes(horizon))
        .map(profile => profile.patterns[eventType]?.[String(horizon)]?.periods?.retrospective_2024_2026)
        .filter(period => period && period.all.observations > 0);
      const eventCounts = periodRows.map(period => period.all.observations);
      const baselineMeans = periodRows.map(period => period.tickerBaseline.meanPct).filter(finite);
      const eventBaselineSpreads = periodRows.map(period => period.eventMinusBaselineMeanPct).filter(finite);
      summary[eventType][String(horizon)] = {
        tickersWithEvents: periodRows.length,
        eventObservations: eventCounts.reduce((sum, count) => sum + count, 0),
        medianEventsPerTicker: round(quantile(eventCounts, 0.5), 2),
        p10EventsPerTicker: round(quantile(eventCounts, 0.1), 2),
        maxEventsPerTicker: max(eventCounts),
        tickersWithAtLeast5Events: eventCounts.filter(count => count >= 5).length,
        tickersWithAtLeast10Events: eventCounts.filter(count => count >= 10).length,
        medianTickerMeanReturnPct: round(quantile(periodRows.map(period => period.all.meanPct).filter(finite), 0.5)),
        medianTickerPositiveRatePct: round(quantile(periodRows.map(period => period.all.positiveRatePct).filter(finite), 0.5), 2),
        medianTickerBaselineMeanReturnPct: round(quantile(baselineMeans, 0.5)),
        medianEventMinusBaselineMeanPct: round(quantile(eventBaselineSpreads, 0.5)),
        tickersAboveOwnBaseline: eventBaselineSpreads.filter(spread => spread > 0).length,
        tickersBelowOwnBaseline: eventBaselineSpreads.filter(spread => spread < 0).length,
        tickersEqualOwnBaseline: eventBaselineSpreads.filter(spread => spread === 0).length,
        tickersWithComparableBaseline: eventBaselineSpreads.length,
        interpretation: "descriptive cross-ticker median; sample counts and within-ticker baseline differences shown; no pooled signal, significance claim, or ranking authority"
      };
    }
  }
  return {
    schema_version: 1,
    status: "exploratory_per_ticker_behavior_fingerprint_not_validated",
    generated_at: new Date().toISOString(),
    asof: index.asof || index.dates.at(-1),
    dataset: {
      sourceRepository: "sayedyehia1994-collab/egx-screener-site",
      dateRange: { from: index.dates[0], to: index.dates.at(-1) },
      openFieldUsed: false,
      priceBasis: "unverified_source_close_series_no_corporate_action_adjustment_applied"
    },
    protocol: {
      lookbackBars,
      horizonsTickerTradedBars: horizons,
      eventDefinitions: {
        low_price_zone: "signal close within +/-5% of the minimum close across the preceding 252 ticker-traded bars; current close is excluded from the threshold",
        surge_then_pullback: "preceding 20-bar close-to-close momentum at least +8%, while signal close is at least 5% below the preceding 20-bar closing high",
        failed_20bar_high_breakout: "signal high at least 1% above the preceding 20-bar high, while signal close finishes below that prior high"
      },
      signalTiming: "all event labels use information available through signal close only",
      entry: "next available ticker-traded-bar close",
      exit: "close after 5, 20 or 60 subsequent ticker-traded bars",
      sampling: "non-overlapping event paths per ticker, event type and horizon; baseline observations sampled every horizon+2 ticker bars",
      partitions: {
        development: "signal and exit years both within 2019-2022",
        validation: "signal and exit year both 2023",
        retrospective: "signal and exit years both within 2024-2026; previously inspected period, not an untouched holdout"
      },
      eventTreatment: "reported-final-delisting and inactive-market mandatory-delisting process windows are hard exclusions; other registered event windows are retained in baseline and removed in a separate soft-quarantine sensitivity",
      outcome: "gross close-to-close price return; not an executable fill or total return",
      multipleTesting: "no inferential p-values; per-ticker and cross-ticker outputs are descriptive hypothesis discovery only",
      productionEligibility: "always false"
    },
    audit,
    crossTickerSummary: summary,
    tickers: profiles,
    limitations: [
      "Research fingerprints are descriptive and cannot generate BUY/SELL/short-selling signals or production forecasts.",
      "The current surviving ticker universe is not point-in-time and has survivorship bias.",
      "Historical price adjustment and corporate-action basis are not certified; no automatic adjustment is applied.",
      "The source open field is a previous-close proxy and is never used.",
      "Outcomes use next available traded-bar close and later close, not verified executable prices.",
      "Ticker-traded-bar horizons can span different calendar durations across illiquid securities.",
      "The 2024-2026 period has been inspected in prior research and is retrospective, not an untouched holdout.",
      "Event samples may remain serially dependent despite non-overlapping paths; cross-ticker medians are descriptive only.",
      "No transaction costs, slippage, market impact, dividends or verified total-return series are included.",
      "Legacy source redistribution and commercial display rights are not certified by this research run."
    ]
  };
}

async function main() {
  await assertHistoricalResearchProcessingAllowed();
  const args = process.argv.slice(2);
  const value = (key, fallback) => { const i = args.indexOf(key); return i >= 0 ? args[i + 1] : fallback; };
  const inputDir = resolve(value("--input-dir", "../egx-screener-site"));
  const exclusionsPath = resolve(value("--exclusions", "data/reference/research-exclusion-events.json"));
  const output = resolve(value("--out", "/tmp/egx-per-ticker-behavior.json"));
  const index = JSON.parse(await readFile(join(inputDir, "chart-data-index.json"), "utf8"));
  const names = Array.isArray(index.tickers) ? index.tickers : Object.keys(index.tickers || {});
  const documents = {};
  for (let start = 0; start < names.length; start += 20) {
    const batch = await Promise.all(names.slice(start, start + 20).map(async ticker => {
      try { return [ticker, JSON.parse(await readFile(join(inputDir, "chart-data", ticker + ".json"), "utf8"))]; }
      catch { return [ticker, null]; }
    }));
    for (const [ticker, doc] of batch) documents[ticker] = doc;
  }
  const exclusions = JSON.parse(await readFile(exclusionsPath, "utf8"));
  const report = buildTickerBehaviorStudy(index, documents, exclusions);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ output, status: report.status, asof: report.asof, audit: report.audit, crossTickerSummary: report.crossTickerSummary }, null, 2));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
