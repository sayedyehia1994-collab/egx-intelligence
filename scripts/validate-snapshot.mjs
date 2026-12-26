import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = async (name) => JSON.parse(await readFile(new URL(`../data/legacy-snapshot/${name}`, import.meta.url), "utf8"));
const [status, market, screener, signals, patterns, fundamentals, levels, probability] = await Promise.all([
  read("status.json"), read("market_summary.json"), read("screener.json"), read("signals.json"),
  read("patterns.json"), read("fundamentals.json"), read("levels.json"), read("probability.json")
]);

assert.equal(market.market, "EGX", "market summary must identify EGX");
assert.ok(market.session_date, "market summary must have a session date");
assert.ok(Array.isArray(screener.fields) && screener.fields.includes("ticker"), "screener schema must include ticker");
assert.ok(Array.isArray(screener.rows) && screener.rows.length > 0, "screener must contain rows");
const tickerIndex = screener.fields.indexOf("ticker");
const tickers = screener.rows.map(row => row[tickerIndex]);
assert.ok(tickers.every(Boolean), "every screener row must have a ticker");
assert.equal(new Set(tickers).size, tickers.length, "screener tickers must be unique");
assert.equal(screener.rows.length, screener.count, "screener count must match row count");
assert.ok(fundamentals.tickers && Object.keys(fundamentals.tickers).length > 0, "fundamentals ticker map must exist");
assert.ok(signals.tickers && typeof signals.tickers === "object", "signals ticker map must exist");
assert.ok(Array.isArray(patterns.rows), "patterns rows must be an array");
assert.ok(levels.tickers && typeof levels.tickers === "object", "levels ticker map must exist");
assert.ok(probability.scores && typeof probability.scores === "object", "probability scores must exist");
assert.ok(status.session, "status must include its source session");
assert.ok(status.freshness && typeof status.freshness.ok === "boolean", "status freshness state must be explicit");

console.log(JSON.stringify({
  result: "PASS",
  session: status.session,
  screenerRows: screener.rows.length,
  fundamentalsTickers: Object.keys(fundamentals.tickers).length,
  signalTickers: Object.keys(signals.tickers).length,
  patternRows: patterns.rows.length,
  levelsTickers: Object.keys(levels.tickers).length,
  probabilityRows: Object.keys(probability.scores).length
}, null, 2));
