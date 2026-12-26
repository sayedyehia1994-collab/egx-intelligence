import assert from "node:assert/strict";
import { auditOverlappingData } from "./audit-overlapping-market-data.mjs";

const ohlc = { asof: "2024-01-03", tickers: { AAA: { d: ["2024-01-02", "2024-01-03"], o: [9, 10], h: [11, 12], l: [8, 9], c: [10, 11], v: [100, 200] } } };
const chartIndex = { asof: "2024-01-03", dates: ["2024-01-02", "2024-01-03"], tickers: ["AAA"] };
const chartDocs = { AAA: { i: [0, 1], o: [9, 9.5], h: [11, 12], l: [8, 9], c: [10, 11], v: [100, 200] } };
const pass = auditOverlappingData(ohlc, chartIndex, chartDocs);
assert.equal(pass.parityPass, true);
assert.equal(pass.coverage.tickerOverlapCount, 1);
assert.equal(pass.coverage.sharedTickerDatePairs, 2);
assert.equal(pass.fieldParity.c.mismatches, 0);\n\nconst rounded = structuredClone(chartDocs);\nrounded.AAA.c[1] = 11.005;\nassert.equal(auditOverlappingData(ohlc, chartIndex, rounded).parityPass, true, "half-cent rounding difference is tolerated");\nrounded.AAA.c[1] = 11.006;\nassert.equal(auditOverlappingData(ohlc, chartIndex, rounded).parityPass, false, "larger price discrepancy must fail");
assert.equal(pass.openFieldDiagnostics.mismatches, 1, "open is diagnostic only, not a parity gate");

const broken = structuredClone(chartDocs);
broken.AAA.c[1] = 11.25;
const fail = auditOverlappingData(ohlc, chartIndex, broken);
assert.equal(fail.parityPass, false);
assert.equal(fail.fieldParity.c.mismatches, 1);
assert.equal(fail.status, "overlapping_data_discrepancies_found");

const missing = auditOverlappingData(ohlc, chartIndex, {});
assert.equal(missing.parityPass, false);
assert.equal(missing.coverage.missingChartFiles, 1);
console.log("Overlapping market data audit PASS: date alignment, H/L/C/V parity, open-field diagnostic, and fail-closed discrepancies.");
