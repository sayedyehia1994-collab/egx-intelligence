#!/usr/bin/env node
/**
 * Refresh the EGX Intelligence close/volume panel from Mubasher's public
 * company-profile endpoint, for the PRIVATE single-user build only.
 *
 * Rules kept here:
 *  - The panel universe is fixed. This script never adds, removes or reorders
 *    a ticker: it only refreshes market fields of tickers already in
 *    data/legacy-snapshot/screener.json.
 *  - It reads previousSession (the last completed session), never the
 *    "last price" box, which can differ from the close.
 *  - A ticker or field the provider does not return stays null and is listed
 *    in the run report. Nothing is invented and nothing is zeroed.
 *
 * Rights: Mubasher, personal non-commercial use by one private user. The page
 * must show the source attribution. No redistribution is granted, which is
 * why this build is password-gated to a single owner.
 */
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const API = "https://english.mubasher.info/api/v1/tadawuly/companyProfiles/ticker/";
const PANEL = "data/legacy-snapshot/screener.json";
const STATUS = "data/legacy-snapshot/status.json";
const QUOTES = "data/legacy-snapshot/session-quotes.json";
const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  referer: "https://english.mubasher.info/",
  origin: "https://english.mubasher.info"
};

function arg(name, fallback = null) {
  const index = process.argv.indexOf("--" + name);
  return index > -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

async function fetchTicker(ticker, attempt = 1) {
  try {
    const res = await fetch(API + encodeURIComponent(ticker), { headers: HEADERS });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const body = await res.json();
    return body && body.data ? body.data : null;
  } catch (error) {
    if (attempt < 3) {
      await new Promise(r => setTimeout(r, 400 * attempt));
      return fetchTicker(ticker, attempt + 1);
    }
    return { __error: String((error && error.message) || error) };
  }
}

async function mapLimit(items, limit, worker) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      out[index] = await worker(items[index]);
    }
  }));
  return out;
}

async function main() {
  const date = arg("date");
  const limit = Number(arg("limit", "0")) || 0;
  const root = process.cwd();
  const panel = JSON.parse(await readFile(resolve(root, PANEL), "utf8"));
  const index = name => {
    const position = panel.fields.indexOf(name);
    if (position < 0) throw new Error("panel_missing_field:" + name);
    return position;
  };
  const T = index("ticker");
  const P = index("price");
  const CH = index("change");
  const V = index("volume");
  const TO = index("turnover");

  const rows = panel.rows;
  const tickers = rows.map(row => row[T]);
  const targets = limit ? tickers.slice(0, limit) : tickers;
  const startedAt = new Date().toISOString();
  const results = await mapLimit(targets, 4, async ticker => ({ ticker, data: await fetchTicker(ticker) }));
  const byTicker = new Map(results.map(item => [item.ticker, item.data]));

  const quotes = [];
  const missing = [];
  const sessionDates = new Set();
  let errors = 0;

  for (const row of rows) {
    const ticker = row[T];
    const data = byTicker.get(ticker);
    if (data === undefined) continue;
    if (!data || data.__error) {
      errors += 1;
      missing.push({ ticker, reason: (data && data.__error) || "no_data" });
      continue;
    }
    const prev = data.previousSession || null;
    if (!prev || !prev.date) {
      missing.push({ ticker, reason: "no_previous_session" });
      continue;
    }
    sessionDates.add(prev.date);
    if (date && prev.date !== date) {
      missing.push({ ticker, reason: "session_mismatch", providerSession: prev.date });
      continue;
    }
    const close = Number(prev.close);
    if (!Number.isFinite(close) || close <= 0) {
      missing.push({ ticker, reason: "no_close" });
      continue;
    }
    const num = value => (Number.isFinite(Number(value)) ? Number(value) : null);
    row[P] = close;
    row[CH] = num(prev.changePercentage);
    row[V] = num(prev.volume);
    row[TO] = num(prev.turnover);
    quotes.push({
      ticker,
      session: prev.date,
      close,
      change: num(prev.change),
      changePercent: num(prev.changePercentage),
      volume: num(prev.volume),
      turnover: num(prev.turnover),
      trades: num(prev.trades),
      vwap: num(data.vwap)
    });
  }

  const providerSessions = [...sessionDates].sort();
  const report = {
    generatedAt: startedAt,
    requestedSession: date || null,
    providerSessions,
    requested: targets.length,
    updated: quotes.length,
    missing: missing.length,
    errors,
    missingDetail: missing.slice(0, 60)
  };

  if (!process.argv.includes("--write")) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  panel.source = "Mubasher (session close, previousSession field)";
  panel.source_note = "Panel closes refreshed from Mubasher for session " + (date || providerSessions[providerSessions.length - 1]) +
    ". Market summary, technical and fundamental fields keep their own recorded session and source.";
  await writeFile(resolve(root, PANEL), JSON.stringify(panel, null, 2) + "\n");
  await writeFile(resolve(root, QUOTES), JSON.stringify({ ...report, quotes }, null, 2) + "\n");
  const status = JSON.parse(await readFile(resolve(root, STATUS), "utf8"));
  status.session = date || providerSessions[providerSessions.length - 1] || status.session;
  status.expected_session = status.session;
  status.last_attempt_at = startedAt;
  status.last_attempt_status = quotes.length ? "success" : "failed";
  status.last_success_at = quotes.length ? startedAt : status.last_success_at;
  status.market_data_source = {
    provider: "Mubasher",
    endpoint: API + "<TICKER>",
    field: "previousSession (session close, never the last-price box)",
    rights: "personal non-commercial use, one private user, source attribution required on the page",
    audience: "private_single_user"
  };
  await writeFile(resolve(root, STATUS), JSON.stringify(status, null, 2) + "\n");

  // Presentation only, private build only: the panel's source card and its
  // caveat are hardcoded to the old snapshot provider in assets/app.js. Bake
  // the panel's real source into this build so the page never credits the
  // wrong provider. The repository file is untouched, so the public site keeps
  // its own (correct) TradingView label.
  const APP = "assets/app.js";
  const app = await readFile(resolve(root, APP), "utf8");
  const label = String(panel.source || "").trim();
  if (label) {
    const patched = app.split("TradingView scanner").join(label);
    if (patched !== app) await writeFile(resolve(root, APP), patched);
  }

  console.log(JSON.stringify(report, null, 2));
}

main().catch(error => {
  console.error((error && error.stack) || error);
  process.exit(1);
});
