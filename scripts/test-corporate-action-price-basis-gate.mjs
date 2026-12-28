import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildCorporateActionPriceBasisGate } from "./build-corporate-action-price-basis-gate.mjs";

const register = JSON.parse(await readFile("data/reference/corporate-actions-register.json", "utf8"));
const priceByTicker = {
  WKOL: { seriesAvailable: true, barCount: 1849, firstSeriesDate: "2019-01-02", lastSeriesDate: "2026-12-27", anchors: [{ anchor: "priceAdjustmentDate", anchorDate: "2026-11-04", eligibleAdjustmentAnchor: true, priorClose: 165.2, observedCloseRatio: 1.127179, mechanicalComparison: "observed_above_theoretical", observationStatus: "diagnostic_only_not_adjustment_evidence" }] },
  CANA: { seriesAvailable: true, barCount: 1931, firstSeriesDate: "2019-01-02", lastSeriesDate: "2026-12-27", anchors: [{ anchor: "exDividendDate", anchorDate: "2026-11-12", eligibleAdjustmentAnchor: true, priorClose: 34.01, observedCloseRatio: 1.021464, mechanicalComparison: "observed_above_theoretical", observationStatus: "diagnostic_only_not_adjustment_evidence" }] },
  INEG: { seriesAvailable: true, barCount: 1585, firstSeriesDate: "2019-01-20", lastSeriesDate: "2026-12-27", anchors: [] },
  MLIC: { seriesAvailable: true, barCount: 17, firstSeriesDate: "2026-12-03", lastSeriesDate: "2026-12-27", anchors: [{ anchor: "splitEffectiveDate", anchorDate: "2026-11-11", eligibleAdjustmentAnchor: true, priorClose: null, observedCloseRatio: null, mechanicalComparison: "not_comparable", observationStatus: "insufficient_window" }] },
  ORAS: { seriesAvailable: true, barCount: 1936, firstSeriesDate: "2019-01-03", lastSeriesDate: "2026-12-27", anchors: [] },
  CIRA: { seriesAvailable: true, barCount: 1893, firstSeriesDate: "2019-01-02", lastSeriesDate: "2026-12-27", anchors: [{ anchor: "exDividendDate", anchorDate: "2026-12-22", eligibleAdjustmentAnchor: true, priorClose: 36.95, observedCloseRatio: 0.977537, mechanicalComparison: "observed_below_theoretical", observationStatus: "diagnostic_only_not_adjustment_evidence" }] }
};
const priceWindows = {
  schemaVersion: 1,
  asof: "2026-12-27",
  events: register.events.map(event => ({
    eventId: event.id,
    ...(priceByTicker[event.instrument?.ticker] || { seriesAvailable: false, barCount: 0, firstSeriesDate: null, lastSeriesDate: null, anchors: [] })
  }))
};

const registerBefore = JSON.stringify(register);
const windowsBefore = JSON.stringify(priceWindows);
const report = buildCorporateActionPriceBasisGate(register, priceWindows);
assert.equal(report.status, "corporate_action_price_basis_gate_blocked");
assert.equal(report.totals.registeredEvents, register.events.length);
assert.equal(report.totals.registeredEvents, 6);
assert.equal(report.totals.eventsWithOfficialPrimaryReference, 5);
assert.equal(report.totals.eventsWithPriceSeries, 6);
assert.equal(report.totals.eventsWithExplicitPriceAdjustmentAnchor, 3);
assert.equal(report.totals.adjustmentReadyEvents, 0);
assert.equal(report.policy.automaticAdjustmentEnabled, false);
assert.equal(report.policy.eventSessionRatioIsAdjustmentEvidence, false);
assert.ok(report.events.every(event => event.adjustmentReady === false && event.basisCertification === "not_certified"));

const wk = report.events.find(event => event.ticker === "WKOL");
assert.ok(wk.blockers.includes("date_is_a_candidate_anchor_pending_circular_confirmation"));
assert.equal(wk.priceSeries.eventSessionCloseRatio, 1.127179);
assert.ok(wk.blockers.includes("event_session_move_differs_from_mechanical_ratio_but_does_not_identify_vendor_basis"));
const cana = report.events.find(event => event.ticker === "CANA");
assert.equal(cana.adjustmentAnchor.kind, "ex_dividend_date");
assert.ok(cana.blockers.includes("event_session_move_differs_from_mechanical_ratio_but_does_not_identify_vendor_basis"));
const ineg = report.events.find(event => event.ticker === "INEG");
assert.equal(ineg.adjustmentAnchor, null);
assert.ok(ineg.blockers.includes("explicit_ex_right_date_and_reference_price_missing"));
assert.ok(ineg.blockers.includes("theoretical_ex_right_reference_price_not_available_from_verified_terms"));
const mlic = report.events.find(event => event.ticker === "MLIC");
assert.ok(mlic.blockers.includes("primary_egx_event_document_not_recorded_or_not_official"));
assert.ok(mlic.blockers.includes("pre_event_price_history_missing_at_adjustment_anchor"));
assert.ok(mlic.blockers.includes("price_history_begins_after_split_effective_date"));
const oras = report.events.find(event => event.ticker === "ORAS");
assert.equal(oras.vendorParityDiagnostic.status, "strong_historical_price_basis_match_research_only");
assert.equal(oras.vendorParityDiagnostic.adjustmentReady, false);
assert.ok(oras.blockers.includes("vendor_indicator_parity_is_research_only_and_volume_methodology_is_unresolved"));
assert.ok(oras.blockers.includes("unclassified_capital_increase_is_not_a_standard_split_or_dividend_adjustment"));
const cira = report.events.find(event => event.ticker === "CIRA");
assert.equal(cira.priceSeries.eventSessionCloseRatio, 0.977537);
assert.equal(cira.basisCertification, "not_certified");
assert.ok(cira.blockers.includes("vendor_raw_adjusted_and_total_return_methodology_unverified"));
assert.equal(JSON.stringify(register), registerBefore);
assert.equal(JSON.stringify(priceWindows), windowsBefore);

const mismatched = structuredClone(priceWindows);
mismatched.events.push({ eventId: "NOT_REGISTERED", seriesAvailable: false, anchors: [] });
assert.equal(buildCorporateActionPriceBasisGate(register, mismatched).status, "invalid_inputs");
const invalid = buildCorporateActionPriceBasisGate({}, priceWindows);
assert.equal(invalid.status, "invalid_inputs");
assert.equal(invalid.policy.automaticAdjustmentEnabled, false);

console.log("Corporate-action price-basis gate tests passed: evidence tiers, event-specific blockers, price-window semantics, input integrity and fail-closed adjustment policy.");
