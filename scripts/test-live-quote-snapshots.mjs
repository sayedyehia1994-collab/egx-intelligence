import assert from "node:assert/strict";
import { validateLiveQuoteSnapshot, compareLiveQuoteSnapshots } from "./compare-live-quote-snapshots.mjs";

const now = new Date("2026-12-31T10:20:00Z");
const quote = (overrides={}) => ({
  instrumentId:"EGS60121C018",ticker:"COMI",currency:"EGP",lastPrice:127.50,
  lastTradeAt:"2026-12-31T10:19:00Z",providerUpdatedAt:"2026-12-31T10:19:30Z",
  volume:100000,trades:120,...overrides
});
const snapshot = (sourceId,retrievedAt,q=quote(),overrides={}) => ({
  schemaVersion:"1.0.0",sourceId,sessionDate:"2026-12-31",marketStatus:"open",
  retrievedAt,quotes:[q],...overrides
});

assert.equal(validateLiveQuoteSnapshot(snapshot("egx","2026-12-31T10:20:00Z"),{now}).ok,true);
assert.equal(validateLiveQuoteSnapshot(snapshot("egx","2026-12-31T10:20:00Z",quote({lastTradeAt:"2026-12-31T10:21:00Z"})),{now}).ok,false,
  "a last trade timestamp cannot be later than capture time");
assert.equal(validateLiveQuoteSnapshot(snapshot("egx","2026-12-31T10:20:00Z",quote({providerUpdatedAt:"2026-12-31T10:20:30Z"})),{now}).ok,false,
  "a provider update timestamp cannot be later than retrieval time");
assert.equal(validateLiveQuoteSnapshot(snapshot("egx","2026-12-31T10:20:00Z",quote({lastPrice:0})),{now}).ok,false);
assert.equal(validateLiveQuoteSnapshot(snapshot("egx","2026-12-31T10:20:00Z",quote({lastTradeAt:"2026-02-30T10:00:00Z"})),{now}).ok,false);
assert.equal(validateLiveQuoteSnapshot(snapshot("egx","2026-12-31T10:20:00Z",quote(),{marketStatus:"halted"}),{now}).ok,false);

const cross = compareLiveQuoteSnapshots(
  snapshot("official","2026-12-31T10:20:00Z"),
  snapshot("vendor","2026-12-31T10:20:30Z",quote({lastPrice:127.51})),
  {now}
);
assert.equal(cross.ok,true);
assert.equal(cross.summary.mode,"cross_source");
assert.equal(cross.summary.priceMismatches,0,"one piastre difference remains within the configured tolerance");

const mismatch = compareLiveQuoteSnapshots(
  snapshot("official","2026-12-31T10:20:00Z"),
  snapshot("vendor","2026-12-31T10:20:30Z",quote({lastPrice:128.00})),
  {now}
);
assert.equal(mismatch.ok,true);
assert.equal(mismatch.summary.priceMismatches,1);

const staleCapture = compareLiveQuoteSnapshots(
  snapshot("official","2026-12-31T10:20:00Z"),
  snapshot("vendor","2026-12-31T10:23:00Z"),
  {now,maxCaptureSkewSeconds:120}
);
assert.equal(staleCapture.ok,false,"cross-source snapshots outside the same capture window must not be compared as simultaneous");

const next = snapshot("official","2026-12-31T10:21:00Z",quote({
  lastPrice:127.50,lastTradeAt:"2026-12-31T10:19:00Z",
  providerUpdatedAt:"2026-12-31T10:20:50Z"
}));
const repeatedTimestamp = compareLiveQuoteSnapshots(snapshot("official","2026-12-31T10:20:00Z"),next,{now});
assert.equal(repeatedTimestamp.ok,true);
assert.equal(repeatedTimestamp.observations[0].type,"provider_timestamp_advanced_without_new_trade",
  "a refreshed provider timestamp must not be treated as proof of a fresh exchange trade");

const samePriceNewTrade = compareLiveQuoteSnapshots(
  snapshot("official","2026-12-31T10:20:00Z"),
  snapshot("official","2026-12-31T10:21:00Z",quote({
    lastPrice:127.50,lastTradeAt:"2026-12-31T10:20:45Z",providerUpdatedAt:"2026-12-31T10:20:50Z"
  })),
  {now}
);
assert.equal(samePriceNewTrade.observations[0].type,"same_price_with_new_trade");

const changedPriceNoTrade = compareLiveQuoteSnapshots(
  snapshot("official","2026-12-31T10:20:00Z"),
  snapshot("official","2026-12-31T10:21:00Z",quote({
    lastPrice:127.80,lastTradeAt:"2026-12-31T10:19:00Z",providerUpdatedAt:"2026-12-31T10:20:50Z"
  })),
  {now}
);
assert.ok(changedPriceNoTrade.discrepancies.some(x=>x.type==="price_changed_without_new_trade_timestamp"));

assert.equal(compareLiveQuoteSnapshots(
  snapshot("official","2026-12-31T10:20:00Z"),
  snapshot("official","2026-12-31T10:20:00Z"),
  {now}
).ok,false,"same-source snapshots must be strictly chronological");

assert.equal(compareLiveQuoteSnapshots(
  snapshot("official","2026-12-31T10:20:00Z"),
  snapshot("vendor","2026-12-31T10:20:30Z",quote({currency:"USD"})),
  {now}
).discrepancies.some(x=>x.type==="currency_mismatch"),true);

console.log("Live quote snapshot validation PASS: capture chronology, provider-vs-trade timestamps, source divergence and identity.");
