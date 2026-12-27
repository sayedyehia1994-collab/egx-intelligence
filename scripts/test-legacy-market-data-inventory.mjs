import assert from "node:assert/strict";
import { buildLegacyArchiveInventory } from "./build-legacy-market-data-inventory.mjs";

const index = {
  asof: "2026-12-24",
  dates: ["2026-12-20", "2026-12-21", "2026-12-22"],
  tickers: { AAA: {}, BBB: {} }
};
const file = (name, data) => ({ name, raw: JSON.stringify(data) });
const report = buildLegacyArchiveInventory(index, [
  file("AAA.json", {
    i: [0, 1, 2], o: [10, 11, 12], h: [11, 12, 13],
    l: [9, 10, 11], c: [10, 11, 12], v: [100, 110, 120]
  }),
  file("BBB.json", {
    i: [0, 2], o: [20, 22], h: [21, 23],
    l: [19, 21], c: [20, 22], v: [200, 220]
  }),
  file("EXTRA.json", {
    i: [0], o: [1], h: [2], l: [1], c: [1], v: [1]
  })
]);
assert.equal(report.index.tickerCount, 2);
assert.equal(report.index.sessionCount, 3);
assert.equal(report.totals.filesFound, 3);
assert.equal(report.totals.completeFileSet, false);
assert.deepEqual(report.fileSet.missingFiles, []);
assert.deepEqual(report.fileSet.unindexedFiles, ["EXTRA.json"]);
assert.equal(report.totals.totalBars, 6);
assert.equal(report.totals.invalidBars, 0);
assert.equal(report.totals.arrayLengthMismatches, 0);
assert.equal(report.tickers.find(x => x.ticker === "AAA").indexCoveragePct, 100);
assert.equal(report.tickers.find(x => x.ticker === "BBB").maxMissingIndexGap, 1);
assert.deepEqual(report.tickers.find(x => x.ticker === "BBB").largestGapWindows[0], {
  count: 1, fromIndex: 1, toIndex: 1, fromDate: "2026-12-21", toDate: "2026-12-21"
});
assert.match(report.tickers.find(x => x.ticker === "AAA").sha256, /^[a-f0-9]{64}$/);
assert.equal(report.migrationDecision.eligible, false);
assert.equal(report.source.dataUsageRightsVerified, false);

const invalid = buildLegacyArchiveInventory(
  { dates: ["2026-12-20"], tickers: { BAD: {} } },
  [file("BAD.json", { i: [0], o: [2], h: [1], l: [2], c: [2], v: [1] })]
);
assert.equal(invalid.totals.invalidBars, 1);
assert.equal(invalid.tickers[0].invalidSamples[0].reasons[0], "invalid_ohlcv");
assert.equal(invalid.tickers[0].validIndexCount, 1);

const invalidOpen = buildLegacyArchiveInventory(
  { dates: ["2026-12-20"], tickers: { OPEN: {} } },
  [file("OPEN.json", { i: [0], o: [12], h: [11], l: [9], c: [10], v: [1] })]
);
assert.equal(invalidOpen.totals.invalidBars, 0);
assert.equal(invalidOpen.tickers[0].openProxyOutsideRangeCount, 1);
assert.equal(invalidOpen.totals.openProxyOutsideRangeBars, 1);
assert.equal(invalidOpen.tickers[0].invalidSamples.length, 0);

const unavailableOpen = buildLegacyArchiveInventory(
  { dates: ["2026-12-20"], tickers: { EXCHANGE: {} } },
  [file("EXCHANGE.json", { i: [0], o: [null], h: [11], l: [9], c: [10], v: [1] })]
);
assert.equal(unavailableOpen.totals.invalidBars, 0);
assert.equal(unavailableOpen.totals.openProxyUnavailableBars, 1);
assert.equal(unavailableOpen.tickers[0].openProxyUnavailableCount, 1);

const invalidDate = buildLegacyArchiveInventory(
  { dates: ["2026-02-30"], tickers: {} }, []
);
assert.equal(invalidDate.index.dateOrderErrors.length, 1);
console.log("Legacy market-data inventory PASS: file reconciliation, SHA-256, coverage, gaps and migration rights gate.");
