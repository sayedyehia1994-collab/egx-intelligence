import assert from "node:assert/strict";
import { buildTickerBehaviorStudy, detectTickerBehaviorEvents } from "./per-ticker-behavior-fingerprint.mjs";

function fixtureBars(count = 900) {
  const bars = [];
  let close = 100;
  const start = Date.UTC(2019, 0, 2);
  for (let i = 0; i < count; i++) {
    close = 100 + i * 0.025 + Math.sin(i / 9) * 3 + Math.sin(i / 37) * 5;
    bars.push({
      date: new Date(start + i * 3 * 86400000).toISOString().slice(0, 10),
      high: close + 1.5,
      low: close - 1.5,
      close,
      volume: 1000 + (i % 17) * 10
    });
  }
  // A low-zone observation, a sharp rise followed by a pullback, and a failed breakout.
  const lowIndex = 320;
  const priorLowAt320 = Math.min(...bars.slice(lowIndex - 252, lowIndex).map(bar => bar.close));
  bars[lowIndex].close = priorLowAt320 * 1.02;
  bars[lowIndex].high = bars[lowIndex].close + 2;
  bars[lowIndex].low = bars[lowIndex].close - 1;
  // A genuine breakdown well below the prior low must not be mislabeled as a +/-5% zone.
  bars[lowIndex + 1].close = priorLowAt320 * 0.5;
  bars[lowIndex + 1].high = bars[lowIndex + 1].close + 2;
  bars[lowIndex + 1].low = bars[lowIndex + 1].close - 1;
  for (let i = 330; i < 350; i++) {
    bars[i].close = 100 + (i - 330) * 1.2;
    bars[i].high = bars[i].close + 2;
    bars[i].low = bars[i].close - 1;
  }
  bars[350].close = 112;
  bars[350].high = 113;
  bars[350].low = 110;
  const breakoutIndex = 420;
  for (let i = breakoutIndex - 20; i < breakoutIndex; i++) {
    bars[i].close = 100 + (i - (breakoutIndex - 20)) * 0.2;
    bars[i].high = 130;
    bars[i].low = bars[i].close - 1;
  }
  bars[breakoutIndex].high = 132;
  bars[breakoutIndex].close = 125;
  bars[breakoutIndex].low = 124;
  // Add a retrospective low-zone event with a complete 60-bar outcome path.
  // Its path begins after the synthetic hard-exclusion windows.
  const longHorizonLowIndex = 780;
  const priorLowAt780 = Math.min(...bars.slice(longHorizonLowIndex - 252, longHorizonLowIndex).map(bar => bar.close));
  bars[longHorizonLowIndex].close = priorLowAt780 * 1.02;
  bars[longHorizonLowIndex].high = bars[longHorizonLowIndex].close + 2;
  bars[longHorizonLowIndex].low = bars[longHorizonLowIndex].close - 1;

  const lateLowIndex = 800;
  bars[lateLowIndex].close = 50;
  bars[lateLowIndex].high = 52;
  bars[lateLowIndex].low = 49;
  // A fully observable 5-bar event near the end must be retained even though 60 bars remain unavailable.
  bars[880].close = 52;
  bars[880].high = 53;
  bars[880].low = 51;
  return bars;
}

const bars = fixtureBars();
const detected = detectTickerBehaviorEvents(bars);
assert.ok(detected.low_price_zone.includes(320));
assert.ok(!detected.low_price_zone.includes(321), "deep breakdowns must fall outside the +/-5% low-price band");
assert.ok(detected.low_price_zone.includes(880), "event labels must not require 61 future bars");
assert.ok(detected.surge_then_pullback.includes(350));
assert.ok(detected.failed_20bar_high_breakout.includes(420));

// Future bars must not change a historical event label.
const changedFuture = bars.map(bar => ({ ...bar }));
for (let i = 351; i < changedFuture.length; i++) {
  changedFuture[i].close *= 3;
  changedFuture[i].high *= 3;
  changedFuture[i].low *= 3;
}
const changedLabels = detectTickerBehaviorEvents(changedFuture);
for (const key of Object.keys(detected)) {
  assert.equal(changedLabels[key].includes(350), detected[key].includes(350));
  assert.equal(changedLabels[key].includes(320), detected[key].includes(320));
}

const dates = bars.map(bar => bar.date);
const index = { asof: dates.at(-1), dates, tickers: ["AAA", "MISSING"] };
const doc = { i: [], o: [], h: [], l: [], c: [], v: [] };
for (let i = 0; i < bars.length; i++) {
  doc.i.push(i);
  doc.o.push(i ? bars[i - 1].close : bars[i].close);
  doc.h.push(bars[i].high);
  doc.l.push(bars[i].low);
  doc.c.push(bars[i].close);
  doc.v.push(bars[i].volume);
}
const exclusions = {
  events: [
    { ticker: "AAA", from: "2025-01-01", to: "2025-02-01", classification: "issuer_event_study_window" },
    { ticker: "AAA", from: "2025-03-01", to: "2025-04-01", classification: "reported_final_delisting" },
    { ticker: "AAA", from: "2025-05-01", to: "2025-05-20", classification: "inactive_market_mandatory_delisting_process" }
  ]
};
const report = buildTickerBehaviorStudy(index, { AAA: doc }, exclusions);
assert.equal(report.status, "exploratory_per_ticker_behavior_fingerprint_not_validated");
assert.equal(report.audit.tickerFilesExpected, 2);
assert.equal(report.audit.tickerFilesLoaded, 1);
assert.equal(report.audit.tickerFilesMissing, 1);
assert.equal(report.audit.tickersWithMinimumHistory, 1);
assert.equal(report.tickers.length, 1);
assert.equal(report.tickers[0].ticker, "AAA");
assert.equal(report.tickers[0].status, "measured_research_only");
assert.equal(report.tickers[0].eventWindows.hard, 2);
assert.equal(report.tickers[0].eventWindows.soft, 1);
assert.ok(report.tickers[0].descriptiveReturnDistribution.hardExcluded > 0,
  "descriptive return paths overlapping hard-exclusion windows must be excluded");
assert.ok(report.tickers[0].patterns.low_price_zone["5"].periods.retrospective_2024_2026.all.observations > 0,
  "short-horizon outcomes with sufficient future bars must be included");
assert.deepEqual(Object.keys(report.tickers[0].patterns), [
  "low_price_zone", "surge_then_pullback", "failed_20bar_high_breakout"
]);
assert.deepEqual(report.protocol.horizonsTickerTradedBars, [5, 20, 60]);
assert.equal(report.tickers[0].patterns.low_price_zone["5"].minimumSignalSeparationTickerBars, 7);
assert.equal(report.protocol.productionEligibility, "always false");
assert.ok(report.protocol.eventDefinitions.low_price_zone.includes("+/-5%"));
assert.ok(Number.isFinite(report.crossTickerSummary.low_price_zone["60"].medianEventsPerTicker));
assert.ok(report.crossTickerSummary.low_price_zone["60"].tickersWithComparableBaseline > 0);
assert.equal(report.crossTickerSummary.low_price_zone["60"].tickersWithEvents, report.crossTickerSummary.low_price_zone["60"].tickersWithComparableBaseline);
assert.equal(report.dataset.openFieldUsed, false);
assert.ok(report.limitations.some(item => item.includes("survivorship bias")));
assert.ok(report.limitations.some(item => item.includes("corporate-action basis")));
assert.ok(report.limitations.some(item => item.includes("not an untouched holdout")));

// Tickers with enough history for 5 bars, but not 20/60, must still enter the 5-bar
// cross-ticker summary rather than being discarded by a global 60-bar status gate.
const shortBars = Array.from({ length: 259 }, (_, i) => ({
  date: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
  high: 101, low: 99, close: 100, volume: 1000
}));
const shortDates = shortBars.map(bar => bar.date);
const shortDoc = { i: [], o: [], h: [], l: [], c: [], v: [] };
for (let i = 0; i < shortBars.length; i++) {
  shortDoc.i.push(i);
  shortDoc.o.push(100);
  shortDoc.h.push(shortBars[i].high);
  shortDoc.l.push(shortBars[i].low);
  shortDoc.c.push(shortBars[i].close);
  shortDoc.v.push(shortBars[i].volume);
}
const shortStudy = buildTickerBehaviorStudy(
  { asof: shortDates.at(-1), dates: shortDates, tickers: ["SHORT"] },
  { SHORT: shortDoc },
  { events: [] }
);
assert.equal(shortStudy.tickers[0].status, "partial_history_research_only");
assert.deepEqual(shortStudy.tickers[0].coverage.eligibleHorizonsTickerBars, [5]);
assert.equal(shortStudy.audit.tickersWithPartialHorizonHistory, 1);
assert.equal(shortStudy.crossTickerSummary.low_price_zone["5"].tickersWithEvents, 1);
assert.equal(shortStudy.crossTickerSummary.low_price_zone["5"].eventObservations, 1);
assert.equal(shortStudy.crossTickerSummary.low_price_zone["20"].tickersWithEvents, 0);

assert.equal(shortStudy.crossTickerSummary.low_price_zone["60"].tickersWithEvents, 0);

// Verify every exact minimum-history boundary: 5-bar outcomes start at 259,
// 20-bar outcomes at 274, and 60-bar outcomes at 314 usable ticker bars.
function buildBoundaryStudy(count) {
  const boundaryBars = Array.from({ length: count }, (_, i) => ({
    date: new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
    high: 101, low: 99, close: 100, volume: 1000
  }));
  const boundaryDates = boundaryBars.map(bar => bar.date);
  const boundaryDoc = { i: [], o: [], h: [], l: [], c: [], v: [] };
  for (let i = 0; i < boundaryBars.length; i++) {
    boundaryDoc.i.push(i);
    boundaryDoc.o.push(100);
    boundaryDoc.h.push(boundaryBars[i].high);
    boundaryDoc.l.push(boundaryBars[i].low);
    boundaryDoc.c.push(boundaryBars[i].close);
    boundaryDoc.v.push(boundaryBars[i].volume);
  }
  return buildTickerBehaviorStudy(
    { asof: boundaryDates.at(-1), dates: boundaryDates, tickers: ["BOUNDARY"] },
    { BOUNDARY: boundaryDoc },
    { events: [] }
  );
}
for (const boundary of [
  { bars: 258, eligible: [], status: "insufficient_history" },
  { bars: 259, eligible: [5], status: "partial_history_research_only" },
  { bars: 273, eligible: [5], status: "partial_history_research_only" },
  { bars: 274, eligible: [5, 20], status: "partial_history_research_only" },
  { bars: 313, eligible: [5, 20], status: "partial_history_research_only" },
  { bars: 314, eligible: [5, 20, 60], status: "measured_research_only" }
]) {
  const boundaryStudy = buildBoundaryStudy(boundary.bars);
  assert.equal(boundaryStudy.tickers[0].status, boundary.status, `unexpected profile status at ${boundary.bars} bars`);
  assert.deepEqual(boundaryStudy.tickers[0].coverage.eligibleHorizonsTickerBars, boundary.eligible,
    `unexpected eligible horizons at ${boundary.bars} bars`);
  for (const horizon of [5, 20, 60]) {
    const expectedEvents = boundary.eligible.includes(horizon) ? 1 : 0;
    const lastObservableSignalIndex = boundary.bars - horizon - 2;
    const expectedObservations = lastObservableSignalIndex < 252
      ? 0
      : Math.floor((lastObservableSignalIndex - 252) / (horizon + 2)) + 1;
    const summary = boundaryStudy.crossTickerSummary.low_price_zone[String(horizon)];
    assert.equal(summary.tickersWithEvents, expectedEvents,
      `unexpected ${horizon}-bar ticker inclusion at ${boundary.bars} bars`);
    assert.equal(summary.eventObservations, expectedObservations,
      `unexpected ${horizon}-bar observation count at ${boundary.bars} bars`);
  }
}
assert.ok(!("signals" in report));
assert.ok(!("shortSignals" in report));
console.log("Per-ticker behavior fingerprint contract PASS.");
