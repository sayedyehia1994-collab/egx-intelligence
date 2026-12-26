import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const snapshot = JSON.parse(await readFile(new URL("data/legacy-snapshot/screener.json", root), "utf8"));
const fields = snapshot.fields || [];
const index = Object.fromEntries(fields.map((field, i) => [field, i]));
if (index.ticker === undefined || index.name === undefined) throw new Error("Screener must declare ticker and name fields.");
const rows = snapshot.rows || [];
const seen = new Set();
const instruments = rows.map(row => {
  const ticker = row[index.ticker];
  if (typeof ticker !== "string" || !ticker.trim()) throw new Error("Every instrument needs a non-empty source ticker.");
  if (seen.has(ticker)) throw new Error(`Duplicate source ticker: ${ticker}`);
  seen.add(ticker);
  return {
    source_ticker: ticker,
    source_name: row[index.name] ?? null,
    source_name_ar: index.name_ar === undefined ? null : row[index.name_ar] ?? null,
    sector: index.sector === undefined ? null : row[index.sector] ?? null,
    industry: index.industry === undefined ? null : row[index.industry] ?? null,
    source: { provider: "TradingView scanner (egypt)", market: "EGX", snapshot_session: snapshot.session_date ?? null },
    identity_status: "source_symbol_unverified",
    canonical_instrument_id: null,
    verified_aliases: []
  };
}).sort((a, b) => a.source_ticker.localeCompare(b.source_ticker));
const output = {
  schema_version: "1.0.0",
  purpose: "Conservative source-symbol registry. This file does not assert official EGX identity or infer aliases.",
  generated_from: "data/legacy-snapshot/screener.json",
  snapshot_session: snapshot.session_date ?? null,
  source_market: snapshot.market ?? "egypt",
  record_count: instruments.length,
  identity_policy: {
    canonical_ids: "null until reconciled against authoritative identifiers such as EGX instrument code or ISIN",
    aliases: "empty unless independently verified",
    duplicate_names: "never merge instruments by display-name similarity",
    trading_gate: "source_symbol_unverified is not sufficient by itself for automated trade decisions"
  },
  instruments
};
await writeFile(new URL("data/reference/ticker-master.json", root), JSON.stringify(output, null, 2) + "\\n");
console.log(`Generated ${instruments.length} conservative ticker records.`);
