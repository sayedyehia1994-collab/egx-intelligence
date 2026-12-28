import assert from "node:assert/strict";
import { buildObservations } from "./factor-discovery-lab.mjs";
import { classifyLookbackFreshness, compareMatchedCalendarDuration, runFactorFreshnessAudit } from "./factor-freshness-audit.mjs";

const bars = [];
for (let i = 0; i < 320; i++) {
  const c = 100 + i * .2 + Math.sin(i / 5);
  const day = i < 260 ? i : i + 25;
  bars.push({ date: new Date(Date.UTC(2019, 0, 1 + day)).toISOString().slice(0, 10),
    open: c - .1, high: c + 1, low: c - 1, close: c, volume: 1000 + i });
}
const dates = bars.map(bar => bar.date);
const index = { dates, asof: dates.at(-1), tickers: ["T"] };
const doc = { i: bars.map((_, i) => i), o: bars.map(x => x.open), h: bars.map(x => x.high),
  l: bars.map(x => x.low), c: bars.map(x => x.close), v: bars.map(x => x.volume) };
const built = buildObservations(index, { T: doc });
assert.ok(built.rows.length > 0);
assert.equal(built.rows[0].lookbackQuality.sma50BarWindow.windowBars, 50);
assert.equal(built.rows[0].lookbackQuality.sma50BarWindow.calendarSpanDays, 49);
assert.equal(built.rows[0].lookbackQuality.sma200BarWindow.windowBars, 200);
assert.equal(classifyLookbackFreshness(built.rows[0], "momentum20"), "fresh");
const postGap = built.rows.find(row => row.signalIndex === 260);
assert.ok(postGap, "expected an observation immediately after the synthetic 25-day gap");
assert.equal(classifyLookbackFreshness(postGap, "momentum20"), "stale");
assert.equal(classifyLookbackFreshness(postGap, "distanceSma50"), "stale");
assert.equal(classifyLookbackFreshness(postGap, "distanceSma200"), "stale");
assert.throws(() => classifyLookbackFreshness(built.rows[0], "unknownFeature"), /Unknown feature/);

const report = runFactorFreshnessAudit(index, { T: doc });
assert.equal(report.status, "diagnostic_factor_freshness_not_validated");
assert.equal(report.factors.length, 12);
assert.equal(report.protocol.developmentYears, "2019-2022");
assert.equal(report.protocol.previouslyViewedDiagnosticYears, "2024-2026");
assert.equal(report.factors[0].lookbackWindow, "core20BarWindow");
assert.ok(report.freshnessCounts.momentum20.training.fresh > 0);
assert.ok(report.factors.every(factor => factor.training.fresh.overall.n > 0));
assert.ok(report.factors.every(factor => factor.training.stale.overall.n > 0));
assert.ok(report.factors.every(factor =>
  factor.training.fresh.overall.medianForwardCalendarDays > 0 &&
  factor.training.fresh.overall.p90ForwardCalendarDays >= factor.training.fresh.overall.medianForwardCalendarDays &&
  factor.training.stale.overall.medianForwardCalendarDays > 0 &&
  factor.training.stale.overall.p90ForwardCalendarDays >= factor.training.stale.overall.medianForwardCalendarDays
), "fresh and stale groups must report forward calendar holding-duration diagnostics");
const matchRows = [
 {ticker:"A",entryDate:"2024-01-01",exitDate:"2024-01-08",forwardReturnPct:2,q:0,lookbackQuality:{core20BarWindow:{calendarSpanDays:20,maxInterbarGapDays:2}}},
 {ticker:"A",entryDate:"2024-02-01",exitDate:"2024-02-08",forwardReturnPct:4,q:0,lookbackQuality:{core20BarWindow:{calendarSpanDays:20,maxInterbarGapDays:2}}},
 {ticker:"A",entryDate:"2024-03-01",exitDate:"2024-03-08",forwardReturnPct:0,q:0,lookbackQuality:{core20BarWindow:{calendarSpanDays:36,maxInterbarGapDays:2}}},
 {ticker:"A",entryDate:"2024-04-01",exitDate:"2024-04-15",forwardReturnPct:100,q:0,lookbackQuality:{core20BarWindow:{calendarSpanDays:36,maxInterbarGapDays:2}}},
 {ticker:"B",entryDate:"2024-01-01",exitDate:"2024-01-08",forwardReturnPct:6,q:1,lookbackQuality:{core20BarWindow:{calendarSpanDays:20,maxInterbarGapDays:2}}},
 {ticker:"B",entryDate:"2024-02-01",exitDate:"2024-02-08",forwardReturnPct:2,q:1,lookbackQuality:{core20BarWindow:{calendarSpanDays:36,maxInterbarGapDays:2}}},
 {ticker:"C",entryDate:"2024-01-01",exitDate:"2024-01-08",forwardReturnPct:50,q:1,lookbackQuality:{core20BarWindow:{calendarSpanDays:20,maxInterbarGapDays:2}}}
];
const matched=compareMatchedCalendarDuration(matchRows,"momentum20",row=>row.q);
assert.equal(matched.matchedTickerQuintileCells,2);
assert.equal(matched.matchedTickers,2);
assert.deepEqual(matched.matchedCalendarDurationDays,[7]);
assert.equal(matched.balancedCellWeightN,2);
assert.equal(matched.freshRowsInMatchedCells,3);
assert.equal(matched.staleRowsInMatchedCells,2);
assert.equal(matched.freshRowsUsedInBalancedEstimate,2);
assert.equal(matched.staleRowsUsedInBalancedEstimate,2);
assert.equal(matched.unmatchedFreshRows,2);
assert.equal(matched.unmatchedStaleRows,1);
assert.equal(matched.freshAvgReturnPct,4.5);
assert.equal(matched.staleAvgReturnPct,1);
assert.equal(matched.freshMinusStaleAvgReturnPct,3.5);
assert.equal(matched.byCalendarDuration[0].calendarDays,7);
assert.match(report.decision, /no BUY/i);
console.log("Factor freshness audit PASS: feature-specific windows, explicit calendar/gap gates, forward holding-duration diagnostics, frozen cutoffs, and no data deletion.");
