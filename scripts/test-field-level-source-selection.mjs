import assert from "node:assert/strict";
import { selectBestSourcePerField, SOURCE_SCORE_WEIGHTS } from "./field-level-source-selection.mjs";
const now = Date.parse("2026-12-31T18:00:00Z");
const metrics = (overrides = {}) => ({
  reliability: 0.8, freshness: 0.8, coverage: 0.8, consistency: 0.8, provenance: 0.8, ...overrides
});
const obs = (sourceId, field, value, overrides = {}) => ({
  sourceId, field, value, sessionDate: "2026-12-31", currency: "EGP", adjustmentBasis: "unadjusted",
  observedAt: "2026-12-31T17:55:00Z", metrics: metrics(), ...overrides
});
const inputs = [
  obs("provider_a", "close", 42.5, { metrics: metrics({ reliability: 0.7, freshness: 0.7 }) }),
  obs("provider_b", "close", 42.6, { metrics: metrics({ reliability: 0.95, freshness: 0.95, consistency: 0.95 }) }),
  obs("provider_c", "volume", 120000, { metrics: metrics({ coverage: 1, provenance: 1 }) }),
  obs("provider_a", "volume", 119900, { metrics: metrics({ reliability: 1, freshness: 1, coverage: 0.7, consistency: 0.9, provenance: 0.8 }) }),
  obs("old_provider", "close", 42.5, { observedAt: "2026-12-29T10:00:00Z" }),
  obs("wrong_day", "close", 42.5, { sessionDate: "2026-12-30" }),
  obs("bad_metrics", "close", 42.5, { metrics: metrics({ reliability: 2 }) })
];
const result = selectBestSourcePerField({ observations: inputs, sessionDate: "2026-12-31", now, maxAgeMs: 60 * 60 * 1000 });
assert.equal(result.selectedFieldCount, 2);
assert.equal(result.selections.close.sourceId, "provider_b");
assert.equal(result.selections.close.conflict, true);
assert.deepEqual(result.selections.close.conflictingSourceIds, ["provider_a"]);
assert.equal(result.selections.volume.sourceId, "provider_a");
assert.equal(result.rejected.length, 3);
assert.ok(result.rejected.some(x => x.reasons.includes("observation_stale")));
assert.ok(result.rejected.some(x => x.reasons.includes("session_date_mismatch")));
assert.ok(result.rejected.some(x => x.reasons.includes("invalid_reliability_score")));
const tie = selectBestSourcePerField({
  observations: [obs("z_provider", "open", 10), obs("a_provider", "open", 10)],
  sessionDate: "2026-12-31", now
});
assert.equal(tie.selections.open.sourceId, "a_provider", "tie-break must not depend on input order");
assert.equal(Object.values(SOURCE_SCORE_WEIGHTS).reduce((a,b)=>a+b,0), 1);
const duplicateProvider = selectBestSourcePerField({
  observations: [
    obs("duplicate_source", "close", 10, { ticker: "TEST.CA" }),
    obs("duplicate_source", "close", 11, { ticker: "TEST.CA" }),
    obs("independent_source", "close", 10.5, { ticker: "TEST.CA" })
  ],
  sessionDate: "2026-12-31", now
});
assert.equal(duplicateProvider.instruments["TEST.CA"].selections.close.sourceId, "independent_source",
  "a provider supplying duplicate observations for the same instrument/field must be excluded from that contest");
assert.equal(duplicateProvider.rejected.filter(x => x.reasons.includes("duplicate_source_field_observation")).length, 2);

const perInstrument = selectBestSourcePerField({
  observations: [
    obs("provider_a", "close", 10, { ticker: "COMI.CA" }),
    obs("provider_b", "close", 20, { ticker: "FWRY.CA" }),
    obs("provider_c", "close", 11, { ticker: "COMI.CA", metrics: metrics({ reliability: 1, freshness: 1 }) })
  ],
  sessionDate: "2026-12-31", now
});
assert.equal(perInstrument.selectedFieldCount, 2);
assert.equal(perInstrument.selectedInstrumentCount, 2);
assert.equal(perInstrument.instruments["COMI.CA"].selections.close.sourceId, "provider_c");
assert.equal(perInstrument.instruments["FWRY.CA"].selections.close.value, 20,
  "observations for different tickers must never compete with each other");

const unsupportedField = selectBestSourcePerField({
  observations: [obs("provider_x", "__proto__", 1)],
  sessionDate: "2026-12-31", now
});
assert.equal(unsupportedField.selectedFieldCount, 0);
assert.ok(unsupportedField.rejected[0].reasons.includes("unsupported_market_field"));
const incomparable = selectBestSourcePerField({
  observations: [
    obs("unadjusted_source", "close", 10, { ticker: "TEST.CA", adjustmentBasis: "unadjusted" }),
    obs("adjusted_source", "close", 10.5, { ticker: "TEST.CA", adjustmentBasis: "split_adjusted" })
  ],
  sessionDate: "2026-12-31", now
});
assert.equal(incomparable.selectedFieldCount, 0,
  "values from different corporate-action bases must never compete as if directly comparable");
assert.ok(incomparable.rejected.every(x => x.reasons.includes("adjustment_basis_mismatch_within_instrument_field")));
const mixedCurrency = selectBestSourcePerField({
  observations: [
    obs("egp_source", "close", 10, { ticker: "TEST.CA", currency: "EGP" }),
    obs("usd_source", "close", 0.3, { ticker: "TEST.CA", currency: "USD" })
  ],
  sessionDate: "2026-12-31", now
});
assert.equal(mixedCurrency.selectedFieldCount, 0);
assert.ok(mixedCurrency.rejected.every(x => x.reasons.includes("currency_mismatch_within_instrument_field")));


assert.throws(() => selectBestSourcePerField({ observations: {}, sessionDate: "2026-12-31", now }));
assert.throws(() => selectBestSourcePerField({ observations: [], sessionDate: "not-a-date", now }));
console.log("Field-level source selection PASS: independent fields, weighted evidence, stale/session rejection, conflict provenance and deterministic ties.");
