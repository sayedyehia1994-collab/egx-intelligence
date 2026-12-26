import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const master = JSON.parse(await readFile(new URL("data/reference/ticker-master.json", root), "utf8"));
const snapshot = JSON.parse(await readFile(new URL("data/legacy-snapshot/screener.json", root), "utf8"));
assert.equal(master.record_count, master.instruments.length, "record_count must match instruments length");
assert.equal(master.record_count, snapshot.count, "ticker master must cover the screener snapshot");
const tickers = master.instruments.map(x => x.source_ticker);
assert.equal(new Set(tickers).size, tickers.length, "source tickers must be unique");
assert.deepEqual([...tickers].sort(), snapshot.rows.map(r => r[snapshot.fields.indexOf("ticker")]).sort(), "ticker master universe must exactly match snapshot");
for (const item of master.instruments) {
  assert.equal(item.identity_status, "source_symbol_unverified", "imported identity must remain explicitly unverified");
  assert.equal(item.canonical_instrument_id, null, "do not invent canonical instrument IDs");
  assert.deepEqual(item.verified_aliases, [], "do not infer aliases");
  assert.equal(item.source.provider, "TradingView scanner (egypt)");
}
console.log(`Ticker master contract PASS: ${tickers.length} source symbols; no inferred identities or aliases.`);
