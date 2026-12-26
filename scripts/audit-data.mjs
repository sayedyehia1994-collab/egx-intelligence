import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const root = new URL("../data/legacy-snapshot/", import.meta.url);
const read = async name => JSON.parse(await readFile(new URL(name, root), "utf8"));
const [status, market, screener, signals, patterns, fundamentals, levels, probability] = await Promise.all([
  read("status.json"), read("market_summary.json"), read("screener.json"),
  read("signals.json"), read("patterns.json"), read("fundamentals.json"),
  read("levels.json"), read("probability.json")
]);

const issues = [];
const warnings = [];
const check = (condition, message) => { if (!condition) issues.push(message); };
const warn = (condition, message) => { if (!condition) warnings.push(message); };
const fields = screener.fields;
const tickerIndex = fields.indexOf("ticker");
const rows = screener.rows || [];
const tickers = rows.map(row => row[tickerIndex]);
const tickerSet = new Set(tickers);
const mapKeys = obj => Object.keys(obj || {});
const coverage = {};
const numericFields = fields.filter(k => !["ticker","name","sector","industry","delay","logoid","sector_ar","name_ar","tech","tech_ma","tech_osc","above_sma50","above_sma200"].includes(k));

check(market.market === "EGX", "market_summary.market must be EGX");
check(Boolean(market.session_date), "market_summary.session_date is required");
check(Array.isArray(fields) && tickerIndex >= 0, "screener.fields must contain ticker");
check(rows.length > 0 && rows.length === screener.count, "screener row count must match count");
check(tickers.every(Boolean), "every screener row must have a ticker");
check(tickerSet.size === tickers.length, "screener tickers must be unique");
check(rows.every(row => Array.isArray(row) && row.length === fields.length), "every screener row must match the declared field width");
check(status.freshness && typeof status.freshness.ok === "boolean", "status freshness must be explicit");
check(fundamentals.tickers && Object.keys(fundamentals.tickers).length > 0, "fundamentals ticker map is required");
check(signals.tickers && typeof signals.tickers === "object", "signals ticker map is required");
check(levels.tickers && typeof levels.tickers === "object", "levels ticker map is required");
check(probability.scores && typeof probability.scores === "object", "probability scores map is required");
check(Array.isArray(patterns.rows), "patterns.rows must be an array");

for (const key of numericFields) {
  const i = fields.indexOf(key);
  const present = rows.filter(r => r[i] !== null && r[i] !== undefined && r[i] !== "").length;
  coverage[key] = { present, missing: rows.length - present, coverage_pct: Number((present / rows.length * 100).toFixed(1)) };
  const invalid = rows.filter(r => r[i] !== null && r[i] !== undefined && r[i] !== "" && (typeof r[i] !== "number" || !Number.isFinite(r[i]))).length;
  warn(invalid === 0, `screener.${key}: ${invalid} non-numeric non-missing values`);
}
const tickerMaps = {
  fundamentals: mapKeys(fundamentals.tickers),
  signals: mapKeys(signals.tickers),
  levels: mapKeys(levels.tickers),
};
for (const [name, keys] of Object.entries(tickerMaps)) {
  const unknown = keys.filter(t => !tickerSet.has(t));
  const absent = [...tickerSet].filter(t => !keys.includes(t));
  warn(unknown.length === 0, `${name}: ${unknown.length} tickers outside screener universe`);
  warn(absent.length === 0, `${name}: ${absent.length} screener tickers without ${name} record`);
}
warn(status.session === market.session_date, "status.session differs from market_summary.session_date");
warn(status.session === screener.session_date, "status.session differs from screener.session_date");
warn(status.session === fundamentals.asof, "status.session differs from fundamentals.asof");
warn(status.session === probability.asof, "status.session differs from probability.asof");

const report = {
  result: issues.length ? "FAIL" : "PASS_WITH_WARNINGS",
  snapshot_session: status.session,
  market_session: market.session_date,
  screener_fetched_at: screener.fetched_at || screener.asof || null,
  universe: { screener: rows.length, fundamentals: tickerMaps.fundamentals.length, signals: tickerMaps.signals.length, levels: tickerMaps.levels.length, probability_score_buckets: mapKeys(probability.scores).length },
  patterns: patterns.rows.length,
  freshness: { source_check_ok: status.freshness?.ok === true, source_check_at: status.freshness?.checked_at || null, stale_tickers: status.panel_freshness?.stale_tickers ?? null, dormant_tickers: status.panel_freshness?.dormant_tickers ?? null },
  field_coverage: coverage,
  issues,
  warnings
};
console.log(JSON.stringify(report, null, 2));
assert.equal(issues.length, 0, "Data contract audit failed; see report above.");
