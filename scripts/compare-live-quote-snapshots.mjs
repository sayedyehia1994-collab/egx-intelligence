#!/usr/bin/env node
import { readFile } from "node:fs/promises";

/**
 * Offline comparison of manually supplied live-quote snapshots.
 * This does not fetch providers, grant source rights, or admit a production feed.
 * providerUpdatedAt is the vendor/page timestamp; lastTradeAt is the exchange
 * execution time. They are deliberately separate so a refreshed page timestamp
 * cannot masquerade as a new trade.
 */
function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d] = value.split("-").map(Number);
  if (y < 1 || m < 1 || m > 12) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  return d >= 1 && d <= days[m-1];
}
function validTimestamp(value) {
  if (typeof value !== "string") return false;
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!m || !validDate(m[1])) return false;
  const [, ,hh,mm,ss,zone,,oh,om] = m;
  if (+hh>23 || +mm>59 || +ss>59) return false;
  if (zone!=="Z" && (+oh>14 || +om>59 || (+oh===14 && +om!==0))) return false;
  return Number.isFinite(Date.parse(value));
}
const seconds = value => Date.parse(value) / 1000;
const priceKey = row => row.instrumentId;

export function validateLiveQuoteSnapshot(snapshot, { now = new Date() } = {}) {
  const errors = [], warnings = [];
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return { ok:false, errors:["snapshot must be an object"], warnings:[], summary:null };
  }
  for (const field of ["sourceId","sessionDate","marketStatus","retrievedAt","quotes"]) {
    if (snapshot[field] === undefined || snapshot[field] === null || snapshot[field] === "") errors.push("missing " + field);
  }
  if (typeof snapshot.sourceId !== "string" || !snapshot.sourceId.trim()) errors.push("sourceId must be non-empty");
  if (!validDate(snapshot.sessionDate)) errors.push("sessionDate must be a real Gregorian YYYY-MM-DD date");
  if (!["open","closed","pre_open","post_close","unknown"].includes(snapshot.marketStatus)) errors.push("unsupported marketStatus");
  if (!validTimestamp(snapshot.retrievedAt)) errors.push("retrievedAt must be timezone-aware ISO timestamp");
  else if (Date.parse(snapshot.retrievedAt) > now.getTime() + 5*60*1000) errors.push("retrievedAt is in the future");
  if (!Array.isArray(snapshot.quotes) || snapshot.quotes.length === 0) errors.push("quotes must be a non-empty array");
  const seen = new Set();
  for (const [i,q] of (snapshot.quotes || []).entries()) {
    const label = "quote #" + i;
    if (!q || typeof q !== "object" || Array.isArray(q)) { errors.push(label + " must be an object"); continue; }
    for (const field of ["instrumentId","ticker","currency","lastPrice","lastTradeAt","providerUpdatedAt"]) {
      if (q[field] === undefined || q[field] === null || q[field] === "") errors.push(label + ": missing " + field);
    }
    if (typeof q.instrumentId !== "string" || !q.instrumentId.trim() || q.instrumentId !== q.instrumentId.trim()) errors.push(label + ": instrumentId must be a canonical non-empty string without surrounding whitespace");
    if (typeof q.ticker !== "string" || !q.ticker.trim()) errors.push(label + ": invalid ticker");
    if (typeof q.currency !== "string" || !/^[A-Z]{3}$/.test(q.currency)) errors.push(label + ": currency must be ISO-style uppercase code");
    if (typeof q.lastPrice !== "number" || !Number.isFinite(q.lastPrice) || q.lastPrice <= 0) errors.push(label + ": lastPrice must be positive and finite");
    if (q.volume !== undefined && (!Number.isFinite(q.volume) || q.volume < 0)) errors.push(label + ": volume must be non-negative and finite");
    if (q.trades !== undefined && (!Number.isInteger(q.trades) || q.trades < 0)) errors.push(label + ": trades must be a non-negative integer");
    if (!validTimestamp(q.lastTradeAt)) errors.push(label + ": lastTradeAt must be timezone-aware ISO timestamp");
    if (!validTimestamp(q.providerUpdatedAt)) errors.push(label + ": providerUpdatedAt must be timezone-aware ISO timestamp");
    if (validTimestamp(snapshot.retrievedAt) && validTimestamp(q.providerUpdatedAt) &&
        Date.parse(q.providerUpdatedAt) > Date.parse(snapshot.retrievedAt)) errors.push(label + ": providerUpdatedAt cannot be after retrievedAt");
    if (validTimestamp(q.lastTradeAt) && validTimestamp(q.providerUpdatedAt) &&
        Date.parse(q.lastTradeAt) > Date.parse(q.providerUpdatedAt)) errors.push(label + ": lastTradeAt cannot be after providerUpdatedAt");
    if (validTimestamp(q.lastTradeAt) && validTimestamp(snapshot.retrievedAt) &&
        Date.parse(q.lastTradeAt) > Date.parse(snapshot.retrievedAt)) errors.push(label + ": lastTradeAt cannot be after retrievedAt");
    if (q.instrumentId && seen.has(q.instrumentId)) errors.push("duplicate instrumentId " + q.instrumentId);
    if (q.instrumentId) seen.add(q.instrumentId);
  }
  return {
    ok: errors.length === 0, errors, warnings,
    summary: { sourceId:snapshot.sourceId || null, sessionDate:snapshot.sessionDate || null,
      marketStatus:snapshot.marketStatus || null, quoteCount:seen.size,
      retrievedAt:snapshot.retrievedAt || null }
  };
}

/**
 * Compare either two consecutive captures from one source or near-simultaneous
 * captures from two sources. This reports price mismatches and timestamp/last-
 * trade distinctions; it never treats a provider refresh timestamp as proof of
 * a new exchange trade.
 */
export function compareLiveQuoteSnapshots(a, b, {
  maxCaptureSkewSeconds = 120,
  absoluteTolerance = 0.01,
  relativeTolerance = 0.0005,
  expectedInstrumentIds = null,
  now = new Date()
} = {}) {
  const errors = [];
  const va = validateLiveQuoteSnapshot(a, { now });
  const vb = validateLiveQuoteSnapshot(b, { now });
  errors.push(...va.errors.map(x => "A: " + x), ...vb.errors.map(x => "B: " + x));
  for (const [name,value] of [["maxCaptureSkewSeconds",maxCaptureSkewSeconds],["absoluteTolerance",absoluteTolerance],["relativeTolerance",relativeTolerance]]) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) errors.push(name + " must be finite and non-negative");
  }
  let expectedIds = null;
  if (expectedInstrumentIds !== null) {
    if (!Array.isArray(expectedInstrumentIds) || expectedInstrumentIds.length === 0 ||
        expectedInstrumentIds.some(id => typeof id !== "string" || !id.trim() || id !== id.trim()) ||
        new Set(expectedInstrumentIds).size !== expectedInstrumentIds.length) {
      errors.push("expectedInstrumentIds must be a non-empty array of unique non-empty strings");
    } else expectedIds = new Set(expectedInstrumentIds);
  }
  if (va.ok && vb.ok) {
    if (a.sessionDate !== b.sessionDate) errors.push("snapshots must refer to the same sessionDate");
    if (a.marketStatus !== b.marketStatus) errors.push("snapshots must have the same marketStatus");
    const sameSource = a.sourceId === b.sourceId;
    const deltaSeconds = Math.abs(seconds(a.retrievedAt) - seconds(b.retrievedAt));
    if (sameSource && Date.parse(b.retrievedAt) <= Date.parse(a.retrievedAt)) errors.push("same-source snapshots must be strictly chronological (A before B)");
    if (!sameSource && deltaSeconds > maxCaptureSkewSeconds) errors.push("cross-source captures exceed maxCaptureSkewSeconds");
    if (errors.length) return { ok:false, errors, summary:null, discrepancies:[], observations:[] };

    const mapA = new Map(a.quotes.map(q => [priceKey(q),q]));
    const mapB = new Map(b.quotes.map(q => [priceKey(q),q]));
    const ids = new Set([...mapA.keys(),...mapB.keys()]);
    const discrepancies = [], observations = [];
    let matched = 0;
    for (const id of ids) {
      const x = mapA.get(id), y = mapB.get(id);
      if (!x || !y) { discrepancies.push({instrumentId:id,type:x?"missing_in_B":"missing_in_A"}); continue; }
      matched++;
      if (x.ticker !== y.ticker) discrepancies.push({instrumentId:id,type:"ticker_identity_mismatch",tickerA:x.ticker,tickerB:y.ticker});
      if (x.currency !== y.currency) discrepancies.push({instrumentId:id,type:"currency_mismatch",currencyA:x.currency,currencyB:y.currency});
      const delta = Math.abs(x.lastPrice-y.lastPrice);
      const relative = delta / Math.max(Math.abs(x.lastPrice),Math.abs(y.lastPrice),1e-12);
      const sameSourceTradeTime = sameSource && x.lastTradeAt === y.lastTradeAt;
      if (delta > absoluteTolerance && relative > relativeTolerance) discrepancies.push({
        instrumentId:id,type:sameSourceTradeTime?"price_changed_without_new_trade_timestamp":"price_mismatch",
        priceA:x.lastPrice,priceB:y.lastPrice, lastTradeAt:sameSourceTradeTime?x.lastTradeAt:undefined,
        absoluteDifference:delta,relativeDifference:relative
      });
      if (sameSource) {
        const tradeAdvanced = Date.parse(y.lastTradeAt) > Date.parse(x.lastTradeAt);
        const providerAdvanced = Date.parse(y.providerUpdatedAt) > Date.parse(x.providerUpdatedAt);
        if (!tradeAdvanced && providerAdvanced) observations.push({
          instrumentId:id,type:"provider_timestamp_advanced_without_new_trade",
          lastTradeAt:x.lastTradeAt,providerUpdatedAtA:x.providerUpdatedAt,providerUpdatedAtB:y.providerUpdatedAt,
          priceUnchanged:y.lastPrice===x.lastPrice
        });
        else if (tradeAdvanced && y.lastPrice===x.lastPrice) observations.push({
          instrumentId:id,type:"same_price_with_new_trade",lastTradeAtA:x.lastTradeAt,lastTradeAtB:y.lastTradeAt
        });
      }
    }
    const idsA = new Set(a.quotes.map(q => q.instrumentId));
    const idsB = new Set(b.quotes.map(q => q.instrumentId));
    const universe = expectedIds ? {
      expectedInstrumentCount: expectedIds.size,
      coveredInA: [...expectedIds].filter(id => idsA.has(id)).length,
      coveredInB: [...expectedIds].filter(id => idsB.has(id)).length,
      coveragePctA: Number((100 * [...expectedIds].filter(id => idsA.has(id)).length / expectedIds.size).toFixed(2)),
      coveragePctB: Number((100 * [...expectedIds].filter(id => idsB.has(id)).length / expectedIds.size).toFixed(2)),
      missingExpectedInA: [...expectedIds].filter(id => !idsA.has(id)),
      missingExpectedInB: [...expectedIds].filter(id => !idsB.has(id)),
      unexpectedInA: [...idsA].filter(id => !expectedIds.has(id)),
      unexpectedInB: [...idsB].filter(id => !expectedIds.has(id))
    } : null;
    return {
      ok:true, errors:[],
      summary:{sourceA:a.sourceId,sourceB:b.sourceId,mode:sameSource?"consecutive_same_source":"cross_source",
        sessionDate:a.sessionDate,captureSkewSeconds:deltaSeconds,quotesA:a.quotes.length,quotesB:b.quotes.length,
        matchedInstruments:matched,missingInstruments:discrepancies.filter(x=>x.type==="missing_in_A"||x.type==="missing_in_B").length,
        priceMismatches:discrepancies.filter(x=>x.type==="price_mismatch").length,
        identityMismatches:discrepancies.filter(x=>x.type==="ticker_identity_mismatch"||x.type==="currency_mismatch").length,
        expectedUniverse:universe},
      discrepancies, observations
    };
  }
  return { ok:false, errors, summary:null, discrepancies:[], observations:[] };
}

async function main() {
  const [fileA,fileB,universeFile] = process.argv.slice(2);
  if (!fileA || !fileB) {
    console.error("Usage: node scripts/compare-live-quote-snapshots.mjs <snapshot-a.json> <snapshot-b.json> [expected-instrument-ids.json]");
    process.exitCode = 2; return;
  }
  const [a,b,universeRaw] = await Promise.all([
    readFile(fileA,"utf8"),readFile(fileB,"utf8"),
    universeFile ? readFile(universeFile,"utf8") : Promise.resolve(null)
  ]).then(values=>values.map(value=>value===null?null:JSON.parse(value)));
  const expectedInstrumentIds = universeRaw === null ? null :
    (Array.isArray(universeRaw) ? universeRaw : universeRaw?.instrumentIds);
  if (universeRaw !== null && !Array.isArray(expectedInstrumentIds)) {
    console.error("Expected universe file must be a JSON array or an object with an instrumentIds array.");
    process.exitCode = 2; return;
  }
  const result = compareLiveQuoteSnapshots(a,b,{expectedInstrumentIds});
  process.stdout.write(JSON.stringify(result,null,2) + "\n");
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
