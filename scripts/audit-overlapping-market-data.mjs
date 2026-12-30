import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const FIELDS = ["h", "l", "c", "v"];
const PRICE_TOLERANCE = 0.0051; // Allows half-cent source rounding differences; larger price discrepancies fail.

function finite(value) { return typeof value === "number" && Number.isFinite(value); }
function compareValue(a, b, tolerance) {
  if (a == null || b == null) return { comparable: false, mismatch: a !== b, delta: null };
  if (!finite(Number(a)) || !finite(Number(b))) return { comparable: false, mismatch: true, delta: null };
  const delta = Math.abs(Number(a) - Number(b));
  return { comparable: true, mismatch: delta > tolerance, delta };
}

export function auditOverlappingData(ohlc, chartIndex, chartDocs) {
  const ohlcTickers = Object.keys(ohlc?.tickers || {}).sort();
  const chartTickers = (Array.isArray(chartIndex?.tickers) ? chartIndex.tickers : Object.keys(chartIndex?.tickers || {})).sort();
  const chartDates = chartIndex?.dates || [];
  const dateSet = new Set(chartDates);
  const tickerOverlap = ohlcTickers.filter(t => chartTickers.includes(t));
  const totals = Object.fromEntries(FIELDS.map(field => [field, { comparable: 0, exactMatches: 0, mismatches: 0, nullOrInvalid: 0, maxAbsoluteDifference: 0 }]));
  const openDiagnostics = { comparable: 0, nullOrInvalid: 0, mismatches: 0, maxAbsoluteDifference: 0, note: "Not used as a parity gate: chart-data open is documented as a previous-close proxy, not a verified exchange open." };
  const perTicker = [];
  let sharedDates = 0, chartOnlyDates = 0, ohlcOnlyDates = 0, malformedSeries = 0, missingChartFiles = 0;

  for (const ticker of tickerOverlap) {
    const a = ohlc.tickers[ticker];
    const b = chartDocs[ticker];
    if (!b) { missingChartFiles++; continue; }
    const datesA = a.d || [];
    const arraysA = ["o", "h", "l", "c", "v"].every(k => Array.isArray(a[k]) && a[k].length === datesA.length);
    const arraysB = ["i", "o", "h", "l", "c", "v"].every(k => Array.isArray(b[k]) && b[k].length === b.i.length);
    if (!arraysA || !arraysB) { malformedSeries++; continue; }
    const mapA = new Map(datesA.map((date, i) => [date, i]));
    const mapB = new Map();
    for (let i = 0; i < b.i.length; i++) {
      const date = chartDates[b.i[i]];
      if (date) mapB.set(date, i);
    }
    const tickerStats = { ticker, ohlcBars: datesA.length, chartBars: b.i.length, sharedDates: 0, fields: {} };
    for (const date of datesA) if (mapB.has(date)) tickerStats.sharedDates++;
    sharedDates += tickerStats.sharedDates;
    chartOnlyDates += [...mapB.keys()].filter(d => !mapA.has(d)).length;
    ohlcOnlyDates += [...mapA.keys()].filter(d => !mapB.has(d)).length;

    for (const field of FIELDS) {
      const stat = { comparable: 0, exactMatches: 0, mismatches: 0, nullOrInvalid: 0, maxAbsoluteDifference: 0 };
      for (const [date, ai] of mapA) {
        const bi = mapB.get(date);
        if (bi === undefined) continue;
        const result = compareValue(a[field][ai], b[field][bi], field === "v" ? 0 : PRICE_TOLERANCE);
        if (!result.comparable) { stat.nullOrInvalid++; continue; }
        stat.comparable++;
        if (result.mismatch) stat.mismatches++; else stat.exactMatches++;
        stat.maxAbsoluteDifference = Math.max(stat.maxAbsoluteDifference, result.delta);
      }
      for (const key of ["comparable", "exactMatches", "mismatches", "nullOrInvalid"]) totals[field][key] += stat[key];
      totals[field].maxAbsoluteDifference = Math.max(totals[field].maxAbsoluteDifference, stat.maxAbsoluteDifference);
      tickerStats.fields[field] = stat;
    }
    for (const [date, ai] of mapA) {
      const bi = mapB.get(date);
      if (bi === undefined) continue;
      const result = compareValue(a.o[ai], b.o[bi], PRICE_TOLERANCE);
      if (!result.comparable) openDiagnostics.nullOrInvalid++;
      else {
        openDiagnostics.comparable++;
        if (result.mismatch) openDiagnostics.mismatches++;
        openDiagnostics.maxAbsoluteDifference = Math.max(openDiagnostics.maxAbsoluteDifference, result.delta);
      }
    }
    perTicker.push(tickerStats);
  }

  const parityPass = malformedSeries === 0 && missingChartFiles === 0 &&
    FIELDS.every(field => totals[field].mismatches === 0 && totals[field].nullOrInvalid === 0);
  return {
    schema_version: 1,
    status: parityPass ? "overlapping_hlc_volume_parity_pass" : "overlapping_data_discrepancies_found",
    source: { ohlc: "legacy ohlc.json (250-bar panel)", chart: "legacy chart-data files (full history)", asofOhlc: ohlc?.asof || null, asofChart: chartIndex?.asof || null },
    coverage: { ohlcTickerCount: ohlcTickers.length, chartTickerCount: chartTickers.length, tickerOverlapCount: tickerOverlap.length, ohlcOnlyTickers: ohlcTickers.filter(t => !chartTickers.includes(t)), chartOnlyTickers: chartTickers.filter(t => !ohlcTickers.includes(t)), sharedTickerDatePairs: sharedDates, chartOnlyTickerDatePairs: chartOnlyDates, ohlcOnlyTickerDatePairs: ohlcOnlyDates, missingChartFiles, malformedSeries },
    comparisonPolicy: { priceAbsoluteTolerance: PRICE_TOLERANCE, volumeTolerance: 0, openFieldIsGate: false },
    fieldParity: totals,
    openFieldDiagnostics: openDiagnostics,
    parityPass,
    perTicker
  };
}

async function main() {
  await assertHistoricalResearchProcessingAllowed();
  const args = process.argv.slice(2);
  const val = (key, fallback) => { const i = args.indexOf(key); return i >= 0 ? args[i + 1] : fallback; };
  const dir = resolve(val("--input-dir", "../egx-screener-site"));
  const out = resolve(val("--out", "data/overlap-data-audit.json"));
  const ohlc = JSON.parse(await readFile(join(dir, "ohlc.json"), "utf8"));
  const chartIndex = JSON.parse(await readFile(join(dir, "chart-data-index.json"), "utf8"));
  const names = Array.isArray(chartIndex.tickers) ? chartIndex.tickers : Object.keys(chartIndex.tickers || {});
  const chartDocs = {};
  for (const ticker of names) {
    try { chartDocs[ticker] = JSON.parse(await readFile(join(dir, "chart-data", ticker + ".json"), "utf8")); }
    catch (error) { if (error.code === "ENOENT") continue; throw error; }
  }
  const report = auditOverlappingData(ohlc, chartIndex, chartDocs);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ output: out, status: report.status, coverage: report.coverage, fieldParity: report.fieldParity, openFieldDiagnostics: report.openFieldDiagnostics }, null, 2));
  if (!report.parityPass) process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) main().catch(error => { console.error(error); process.exitCode = 1; });
