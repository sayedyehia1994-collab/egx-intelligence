import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const engineSource = await readFile(new URL("../assets/technical-engine.js", import.meta.url), "utf8");
const importerSource = await readFile(new URL("../assets/local-research-import.js", import.meta.url), "utf8");
const window = {};
const context = { window, globalThis: window };
vm.runInNewContext(engineSource, context);
vm.runInNewContext(importerSource, context);
const api = window.EGXLocalResearch;
const engine = window.EGXTechnicalEngine;
assert.ok(api && engine, "local research and technical engine APIs must load");

const rows = ["date,open,high,low,close,volume,symbol,currency,adjustment"];
for (let i = 0; i < 220; i++) {
  const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
  const close = 100 + i;
  rows.push([date, close, close + 2, close - 2, close + 1, 1000 + i, "ABUK.CA", "EGP", "raw"].join(","));
}
const csv = rows.join("\n");
const parsed = api.parseLocalOhlcvCsv(csv);
assert.equal(parsed.ticker, "ABUK.CA");
assert.equal(parsed.currency, "EGP");
assert.equal(parsed.adjustmentBasis, "raw");
assert.equal(parsed.rowCount, 220);
assert.equal(parsed.bars[0].date, "2026-01-01");
assert.equal(parsed.bars[219].date, "2026-08-08");
assert.equal(parsed.bars[0].volume, 1000);
assert.equal(parsed.warnings.length, 0);

const analysis = api.analyzeLocalOhlcvCsv(csv, {}, engine);
assert.equal(analysis.mode, "browser_memory_only");
assert.equal(analysis.networkRequests, 0);
assert.equal(analysis.persisted, false);
assert.equal(analysis.calculated.rows.length, 220);
assert.equal(analysis.calculated.rows[219].sma["20"], 310.5);
assert.equal(analysis.calculated.rows[219].sma["50"], 295.5);
assert.equal(analysis.calculated.rows[219].rsi, 100);
assert.ok(analysis.calculated.rows[219].relativeVolume > 1);

const noSymbolColumn = "Date,Open,High,Low,Close,Volume\n2026-12-30,10,12,9,11,100";
assert.throws(() => api.parseLocalOhlcvCsv(noSymbolColumn), /enter the ticker label/);
const fallback = api.parseLocalOhlcvCsv(noSymbolColumn, { ticker: "COMI.CA", currency: "EGP", adjustmentBasis: "unknown" });
assert.equal(fallback.ticker, "COMI.CA");
assert.ok(fallback.warnings.some(x => x.includes("Adjustment basis is unknown")));
assert.ok(fallback.warnings.some(x => x.includes("Currency is supplied")));

const timestampCsv = "ts_ms,open,high,low,close,volume,ticker\n1798627200000,10,12,9,11,100,ABUK.CA";
const timestampParsed = api.parseLocalOhlcvCsv(timestampCsv);
assert.equal(timestampParsed.bars[0].date, "2026-12-30");

const quotedCsv = 'Date,Open,High,Low,Close,Volume,Symbol,Note\n2026-12-30,10,12,9,11,"1,200",ABUK.CA,"sample, note"';
const quoted = api.parseLocalOhlcvCsv(quotedCsv);
assert.equal(quoted.bars[0].volume, 1200);

assert.throws(() => api.parseLocalOhlcvCsv(csv, { ticker: "COMI.CA" }), /does not match/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,symbol\n2026-12-30,10,12,9,11,ABUK.CA\n2026-12-30,11,13,10,12,ABUK.CA"
), /unique and strictly chronological/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,symbol\n2026-12-30,10,12,9,11,ABUK.CA\n2026-12-29,11,13,10,12,ABUK.CA"
), /unique and strictly chronological/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,symbol\n2026-12-30,10,8,9,11,ABUK.CA"
), /invalid OHLC relationship/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,symbol\n2026-02-30,10,12,9,11,ABUK.CA"
), /invalid session date/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,volume,symbol\n2026-12-30,10,12,9,11,-1,ABUK.CA"
), /non-negative whole number/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,symbol\n2026-12-30,10,12,9,11,ABUK.CA\n2026-12-29,10,12,9,11,COMI.CA"
), /more than one symbol/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,currency,symbol\n2026-12-30,10,12,9,11,EGP,ABUK.CA\n2026-12-29,10,12,9,11,USD,ABUK.CA"
), /mixes currencies/);
assert.throws(() => api.parseLocalOhlcvCsv(
  "date,open,high,low,close,adjustment,symbol\n2026-12-30,10,12,9,11,raw,ABUK.CA\n2026-12-29,10,12,9,11,all,ABUK.CA"
), /mixes adjustment bases/);
assert.throws(() => api.parseLocalOhlcvCsv("date,open,high,low,close\n"), /header and at least one data row/);
assert.throws(() => api.parseLocalOhlcvCsv("date,open,high,low\n2026-12-30,10,12,9"), /required CSV column missing/);
assert.throws(() => api.parseLocalOhlcvCsv('date,open,high,low,close,symbol\n2026-12-30,10,12,9,11,"unterminated'), /inside a quoted field/);

const tooMany = ["date,open,high,low,close,symbol"];
for (let i = 0; i < 2001; i++) tooMany.push(["2020-01-01", 10, 12, 9, 11, "ABUK.CA"].join(","));
assert.throws(() => api.parseLocalOhlcvCsv(tooMany.join("\n")), /2,000-row/);

const panel = api.renderPanel();
assert.ok(panel.includes('type="file"'));
assert.ok(panel.includes("لا يُرسل الملف إلى الخادم"));
assert.ok(panel.includes("مسح التحليل المحلي"));
assert.equal(api.limits.maxRows, 2000);
assert.equal(api.limits.maxFileBytes, 5 * 1024 * 1024);
assert.equal(importerSource.includes("fetch("), false, "local importer must not make network requests");
assert.equal(importerSource.includes("localStorage"), false, "local importer must not persist browser data");
assert.equal(importerSource.includes("sessionStorage"), false, "local importer must not persist browser data");

process.stdout.write("Local private OHLCV import tests passed.\n");
