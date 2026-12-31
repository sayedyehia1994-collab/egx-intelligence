import assert from "node:assert/strict";
import "../assets/technical-engine.js";
import { buildUnifiedMarketSeries } from "./unified-market-series.mjs";

const instrumentId = "EGS60121C018";
const ticker = "COMI.CA";
const sources = ["provider_open", "provider_high", "provider_low", "provider_close", "provider_volume"];
const barFor = (date, values = {}) => ({
  date, open: 10, high: 11, low: 9, close: 10.5, volume: 100, ...values
});
const batchFor = (date, values = {}, options = {}) => {
  const bar = barFor(date, values);
  const fieldProvenance = Object.fromEntries(
    ["open", "high", "low", "close", "volume"].map((field, index) => [field, {
      sourceId: sources[index],
      score: 0.9,
      observedAt: date + "T15:00:00Z",
      conflict: false,
      conflictingSourceIds: [],
      candidates: [{ sourceId: sources[index], score: 0.9, observedAt: date + "T15:00:00Z", value: bar[field] }]
    }])
  );
  return {
    schemaVersion: "1.0.0",
    sessionDate: date,
    status: "derived_unarchived",
    sourceIds: [...sources],
    archiveRecords: Object.fromEntries(sources.map(sourceId => [sourceId, "archive-" + sourceId])),
    instruments: [{
      instrumentKey: instrumentId,
      ticker,
      instrumentId,
      currency: "EGP",
      adjustmentBasis: "unadjusted",
      bars: [bar],
      fieldProvenance,
      ...options.instrument
    }],
    ...options.batch
  };
};

const series = buildUnifiedMarketSeries({
  instrumentId,
  ticker,
  sessionBatches: [
    batchFor("2026-12-30", { open: 11, high: 12, low: 10.8, close: 11.8, volume: 130 }),
    batchFor("2026-12-28", { open: 10, high: 11, low: 9, close: 10.5, volume: 100 }),
    batchFor("2026-12-29", { open: 10.5, high: 11.5, low: 10, close: 11, volume: 120 })
  ]
});
assert.equal(series.status, "ready");
assert.equal(series.sessionCount, 3);
assert.deepEqual(series.bars.map(bar => bar.date), ["2026-12-28", "2026-12-29", "2026-12-30"]);
assert.deepEqual(series.dateRange, { from: "2026-12-28", to: "2026-12-30" });
assert.equal(series.currency, "EGP");
assert.equal(series.adjustmentBasis, "unadjusted");
assert.deepEqual(series.sourceIds, [...sources].sort());
assert.equal(series.provenanceByDate["2026-12-29"].close.sourceId, "provider_close");
assert.equal(series.archiveRecordsByDate["2026-12-29"].provider_close, "archive-provider_close");
const missingArchiveReference = batchFor("2026-12-28");
delete missingArchiveReference.archiveRecords.provider_close;
const missingArchive = buildUnifiedMarketSeries({ instrumentId, sessionBatches: [missingArchiveReference] });
assert.equal(missingArchive.status, "blocked");
assert.ok(missingArchive.rejected[0].reasons.includes("field_archive_record_missing:close"));


const engineValidation = globalThis.EGXTechnicalEngine.validateBars(series.bars);
assert.equal(engineValidation.valid, true, JSON.stringify(engineValidation.errors));
const technical = globalThis.EGXTechnicalEngine.calculate(series.bars);
assert.equal(technical.validation.count, 3);
assert.equal(technical.rows.length, 3);

const missingInstrument = buildUnifiedMarketSeries({
  instrumentId,
  ticker,
  sessionBatches: [batchFor("2026-12-28", {}, { batch: { instruments: [] } })]
});
assert.equal(missingInstrument.status, "blocked");
assert.ok(missingInstrument.rejected[0].reasons.includes("canonical_instrument_missing_from_session"));

const wrongCanonicalId = buildUnifiedMarketSeries({
  instrumentId: "EGS000000000",
  sessionBatches: [batchFor("2026-12-28")]
});
assert.equal(wrongCanonicalId.status, "blocked");

const wrongTicker = buildUnifiedMarketSeries({
  instrumentId,
  ticker: "OTHER.CA",
  sessionBatches: [batchFor("2026-12-28")]
});
assert.equal(wrongTicker.status, "blocked");
assert.ok(wrongTicker.rejected[0].reasons.includes("ticker_does_not_match_canonical_instrument"));

const invalidOhlc = buildUnifiedMarketSeries({
  instrumentId,
  sessionBatches: [batchFor("2026-12-28", { high: 9, close: 10 })]
});
assert.equal(invalidOhlc.status, "blocked");
assert.ok(invalidOhlc.rejected[0].reasons.includes("inconsistent_ohlc"));

const missingProvenance = batchFor("2026-12-28");
delete missingProvenance.instruments[0].fieldProvenance.close;
const provenanceBlocked = buildUnifiedMarketSeries({ instrumentId, sessionBatches: [missingProvenance] });
assert.equal(provenanceBlocked.status, "blocked");
assert.ok(provenanceBlocked.rejected[0].reasons.includes("field_provenance_missing:close"));

const unlistedProvenance = batchFor("2026-12-28");
unlistedProvenance.instruments[0].fieldProvenance.close.sourceId = "unlisted_provider";
const unlistedBlocked = buildUnifiedMarketSeries({ instrumentId, sessionBatches: [unlistedProvenance] });
assert.equal(unlistedBlocked.status, "blocked");
assert.ok(unlistedBlocked.rejected[0].reasons.includes("field_provenance_source_not_in_batch:close"));

const mismatchedWinnerValue = batchFor("2026-12-28");
mismatchedWinnerValue.instruments[0].fieldProvenance.close.candidates[0].value = 99;
const mismatchedWinner = buildUnifiedMarketSeries({ instrumentId, sessionBatches: [mismatchedWinnerValue] });
assert.equal(mismatchedWinner.status, "blocked");
assert.ok(mismatchedWinner.rejected[0].reasons.includes("field_provenance_winner_does_not_match_bar:close"));

const duplicateDates = buildUnifiedMarketSeries({
  instrumentId,
  sessionBatches: [batchFor("2026-12-28"), batchFor("2026-12-28")]
});
assert.equal(duplicateDates.status, "blocked");
assert.equal(duplicateDates.sessionCount, 0);
assert.ok(duplicateDates.rejected.filter(x => x.reasons.includes("duplicate_session_batch")).length === 2);

const mixedBasis = buildUnifiedMarketSeries({
  instrumentId,
  sessionBatches: [
    batchFor("2026-12-28"),
    batchFor("2026-12-29", {}, { instrument: { adjustmentBasis: "split_adjusted" } })
  ]
});
assert.equal(mixedBasis.status, "blocked");
assert.deepEqual(mixedBasis.bars, []);
assert.ok(mixedBasis.reasons.includes("mixed_currency_or_adjustment_basis_across_sessions"));

const mixedCurrency = buildUnifiedMarketSeries({
  instrumentId,
  sessionBatches: [
    batchFor("2026-12-28"),
    batchFor("2026-12-29", {}, { instrument: { currency: "USD" } })
  ]
});
assert.equal(mixedCurrency.status, "blocked");

const partial = buildUnifiedMarketSeries({
  instrumentId,
  sessionBatches: [
    batchFor("2026-12-28"),
    { ...batchFor("2026-12-29"), status: "blocked" }
  ]
});
assert.equal(partial.status, "partial");
assert.equal(partial.sessionCount, 1);
assert.ok(partial.rejected.some(x => x.reasons.includes("session_batch_not_eligible_for_analysis")));

const noVolume = batchFor("2026-12-28");
delete noVolume.instruments[0].bars[0].volume;
delete noVolume.instruments[0].fieldProvenance.volume;
const noVolumeSeries = buildUnifiedMarketSeries({ instrumentId, sessionBatches: [noVolume] });
assert.equal(noVolumeSeries.status, "partial");
assert.equal(noVolumeSeries.bars.length, 1);
assert.equal(noVolumeSeries.bars[0].volume, undefined);
assert.ok(noVolumeSeries.rejected.some(x => x.reasons[0].startsWith("volume_missing_for_sessions:")));

assert.throws(() => buildUnifiedMarketSeries({ sessionBatches: [], instrumentId: "" }), /canonical identity/);
assert.throws(() => buildUnifiedMarketSeries({ sessionBatches: {} , instrumentId }), /sessionBatches must be an array/);

console.log("Unified market series PASS: canonical identity, chronology, OHLCV validation, field provenance, basis/currency consistency and technical-engine compatibility.");
