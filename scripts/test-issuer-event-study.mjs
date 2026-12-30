import assert from "node:assert/strict";
import { buildIssuerEventStudy, resolveEventDate } from "./issuer-event-study.mjs";

const dates = Array.from({ length: 100 }, (_, index) =>
  new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10)
);
const index = { asof: dates.at(-1), dates, tickers: ["AAA", "BBB", "VALU"] };
const benchmark = {
  symbol: "EGX30",
  sessions: dates.map((date, position) => ({ d: date, c: 1000 + position * 2 }))
};
const documents = {};
for (const ticker of index.tickers) {
  const document = { i: [], h: [], l: [], c: [], v: [] };
  for (let position = 0; position < dates.length; position++) {
    const close = 100 + position * 0.5 + (ticker === "BBB" ? 10 : 0);
    document.i.push(position);
    document.h.push(close + 1);
    document.l.push(close - 1);
    document.c.push(close);
    document.v.push(position === 70 ? 300 : 100);
  }
  documents[ticker] = document;
}

assert.deepEqual(
  resolveEventDate({
    type: "capital_increase_unclassified",
    reportedDate: dates[40],
    terms: { listingAndTradingEffectiveDate: dates[41] }
  }),
  { date: dates[41], field: "terms.listingAndTradingEffectiveDate" }
);
assert.deepEqual(
  resolveEventDate({ type: "cash_dividend", reportedDate: dates[40], terms: { exDividendDate: dates[41] } }),
  { date: dates[41], field: "terms.exDividendDate" },
  "Cash-dividend studies must use an explicit ex-dividend date, never a generic reported date."
);
assert.deepEqual(resolveEventDate({ type: "earnings_release", studyDate: "0000-01-01" }), { date: null, field: null },
  "Year zero is not a valid Gregorian event date and must not enter the study.");
assert.deepEqual(resolveEventDate({ type: "earnings_release", studyDate: "2024-02-29" }), { date: "2024-02-29", field: "studyDate" },
  "Valid Gregorian leap days must remain accepted.");

assert.deepEqual(
  resolveEventDate({ type: "stock_dividend", reportedDate: dates[40], terms: { priceAdjustmentDate: dates[41] } }),
  { date: dates[41], field: "terms.priceAdjustmentDate" },
  "An explicit price-adjustment session may be used without relabeling it as an ex-date."
);

assert.deepEqual(
  resolveEventDate({ type: "rights_issue", reportedDate: dates[40], terms: { subscriptionEndDate: dates[42] } }),
  { date: null, field: null },
  "Reported dates and subscription deadlines must not be substituted for an ex-right date."
);
assert.deepEqual(
  resolveEventDate({ type: "rights_issue", reportedDate: dates[40], terms: { exRightDate: dates[41] } }),
  { date: dates[41], field: "terms.exRightDate" },
  "Rights-issue studies require the explicit ex-right date."
);
for (const [type, field] of [
  ["extraordinary_cash_dividend", "exDividendDate"],
  ["reverse_stock_split", "splitEffectiveDate"],
  ["capital_decrease", "capitalDecreaseEffectiveDate"],
  ["demerger", "demergerEffectiveDate"],
  ["rebranding", "rebrandingEffectiveDate"],
  ["symbol_change", "symbolChangeEffectiveDate"]
]) {
  assert.deepEqual(
    resolveEventDate({ type, reportedDate: dates[40], terms: { [field]: dates[41] } }),
    { date: dates[41], field: `terms.${field}` },
    `${type} must resolve only from its explicit effective-date term.`
  );
}

const debutHistory = { i: [], h: [], l: [], c: [], v: [] };
for (let position = 50; position < dates.length; position++) {
  const close = 12 + (position - 50) * 0.1;
  debutHistory.i.push(position);
  debutHistory.h.push(close + 0.2);
  debutHistory.l.push(close - 0.2);
  debutHistory.c.push(close);
  debutHistory.v.push(1000);
}
documents.MLIC = debutHistory;

const register = {
  events: [
    {
      id: "MNA-AAA-01",
      ticker: "AAA",
      type: "merger_acquisition",
      studyDate: dates[50],
      announcementTiming: "after_close",
      primaryEvidenceUrl: "https://example.com/official-disclosure",
      primaryEvidenceQuality: "official_exchange_disclosure"
    },
    {
      id: "MNA-BBB-01",
      ticker: "BBB",
      type: "merger_acquisition",
      studyDate: dates[70],
      announcementTiming: "unknown",
      primaryEvidenceUrl: "https://beta.egx.com.eg/ar/news/fixture",
      primaryEvidenceQuality: "official_exchange_disclosure",
      sourceVerification: {
        sourceId: "egx_official",
        sourceUrl: "https://beta.egx.com.eg/ar/news/fixture",
        publicationAt: dates[69] + "T08:00:00Z",
        retrievedAt: dates[69] + "T08:05:00Z",
        algorithm: "sha256",
        sha256: "a".repeat(64),
        byteLength: 128
      }
    },
    {
      id: "RIGHT-AAA-01",
      ticker: "AAA",
      type: "rights_issue",
      reportedDate: dates[40],
      terms: { subscriptionEndDate: dates[42] }
    },
    {
      id: "MLIC-IPO-01",
      issuerName: "Misr Life Insurance",
      ticker: "MLIC",
      type: "ipo_trading_debut",
      studyDate: dates[50],
      referencePrice: { value: 10, currency: "EGP", type: "ipo_offer_price" },
      primaryEvidenceUrl: "https://example.com/ipo-debut"
    },
    {
      id: "MLIC-split-overlap-01",
      issuerName: "Misr Life Insurance",
      ticker: "MLIC",
      type: "stock_split",
      studyDate: dates[55],
      adjustmentStatus: "pending_price_basis_reconciliation"
    },
    {
      id: "MNT-IPO-01",
      issuerName: "MNT-Halan",
      ticker: null,
      type: "ipo_trading_debut",
      studyDate: dates[60],
      primaryEvidenceUrl: "https://example.com/ipo-debut"
    },
    {
      id: "AAA-capital-increase-unresolved-basis",
      ticker: "AAA",
      type: "capital_increase_unclassified",
      studyDate: dates[80],
      adjustmentStatus: "price_basis_unverified_research_only"
    },
    {
      id: "AAA-board-change-overlap",
      ticker: "AAA",
      type: "board_change",
      studyDate: dates[90]
    },
    {
      id: "VALU-IPO-01",
      ticker: "VALU",
      type: "ipo_trading_debut",
      studyDate: dates[10]
    },
    {
      id: "VALU-earnings-01",
      ticker: "VALU",
      type: "earnings_release",
      studyDate: dates[40]
    }
  ]
};
const exclusions = {
  events: [
    {
      id: "AAA-confounder",
      ticker: "AAA",
      from: dates[49],
      to: dates[51],
      classification: "unverified_corporate_action_price_discontinuity"
    },
    {
      id: "BBB-self-event-window",
      eventId: "MNA-BBB-01",
      ticker: "BBB",
      from: dates[69],
      to: dates[71],
      classification: "issuer_event_study_window"
    },
    {
      id: "AAA-board-change-duplicate-window",
      eventId: "AAA-board-change-overlap",
      ticker: "AAA",
      from: dates[70],
      to: dates[99],
      classification: "issuer_event_study_window"
    }
  ]
};
const report = buildIssuerEventStudy(index, benchmark, documents, register, exclusions);
assert.equal(report.status, "descriptive_issuer_event_study_not_predictive");
assert.equal(report.audit.eventsRegistered, 10);
assert.equal(report.audit.eventsWithExplicitDates, 9);
assert.equal(report.audit.analyzableEvents, 1);
assert.equal(report.audit.quarantinedEvents, 7);
assert.equal(report.audit.unavailableEvents, 2);
assert.equal(report.audit.referencePriceOnlyEvents, 1);
assert.equal(report.audit.referencePriceOnlyQuarantinedEvents, 1);
assert.equal(report.audit.unresolvedPriceBasisEvents, 2);
assert.equal(report.audit.overlappingRegisteredEventWindows, 7);

const quarantined = report.events.find(event => event.id === "MNA-AAA-01");
assert.equal(quarantined.status, "quarantined_confounded_window");
assert.ok(quarantined.confounders.some(item => item.id === "AAA-confounder"));
assert.equal(quarantined.windows.find(window => window.offsetSessions === 0).available, true);
const unresolvedBasis = report.events.find(event => event.id === "AAA-capital-increase-unresolved-basis");
assert.equal(unresolvedBasis.status, "quarantined_confounded_window");
assert.ok(unresolvedBasis.confounders.some(item => item.classification === "unresolved_corporate_action_price_basis"));
const overlappingEvent = report.events.find(event => event.id === "AAA-board-change-overlap");
assert.equal(overlappingEvent.status, "quarantined_confounded_window");
assert.ok(overlappingEvent.confounders.some(item => item.classification === "overlapping_registered_issuer_event_window"));
assert.equal(quarantined.confounders.some(item => item.id === "AAA-board-change-duplicate-window"), false);
assert.equal(quarantined.confounders.filter(item => item.id === "AAA-board-change-overlap").length, 1);

const unverifiedSourceReport = buildIssuerEventStudy(index, benchmark, documents, {
  events: [{ ...register.events[1], primarySourceVerified: false, primaryEvidenceQuality: "republished_exchange_disclosure_not_directly_verified" }]
});
assert.equal(unverifiedSourceReport.events[0].status, "quarantined_confounded_window");
assert.ok(unverifiedSourceReport.events[0].confounders.some(item => item.classification === "primary_source_byte_verification_missing_or_invalid"));
assert.equal(unverifiedSourceReport.aggregates.length, 0);

const { sourceVerification: ignoredVerification, ...legacyBooleanOnlyEvent } = register.events[1];
const legacyBooleanOnlyReport = buildIssuerEventStudy(index, benchmark, documents, {
  events: [{ ...legacyBooleanOnlyEvent, primarySourceVerified: true }]
});
assert.equal(legacyBooleanOnlyReport.events[0].status, "quarantined_confounded_window");
assert.ok(legacyBooleanOnlyReport.events[0].confounders.some(item => item.classification === "primary_source_byte_verification_missing_or_invalid"));

// A checksum-valid ISIN is only a candidate: without bitemporal and retained-byte
// evidence it must not establish cross-ticker identity or rule out ticker reuse.
const identityEvents = [
  { id: "OLD-SYMBOL", ticker: "AAA", isin: "EGS01071C017", type: "board_change", studyDate: dates[50] },
  { id: "REUSED-SYMBOL", ticker: "AAA", isin: "EGS60231C015", type: "earnings_release", studyDate: dates[51] },
  { id: "RENAMED-SYMBOL", ticker: "NEW", isin: "EGS01071C017", type: "cash_dividend", studyDate: dates[52] }
];
const identityReport = buildIssuerEventStudy(index, benchmark, documents, { events: identityEvents });
const oldSymbolEvent = identityReport.events.find(event => event.id === "OLD-SYMBOL");
assert.ok(oldSymbolEvent.confounders.some(item => item.id === "REUSED-SYMBOL" && item.identityMatchBasis === "ticker_fallback_identity_unverified"),
  "Different event ISIN values without a bitemporal identity proof must not suppress conservative same-ticker confounder matching.");
assert.equal(oldSymbolEvent.confounders.some(item => item.id === "RENAMED-SYMBOL"), false,
  "A checksum-valid ISIN alone must not connect a changed ticker to a prior security.");
assert.equal(oldSymbolEvent.identityBasis, "checksum_valid_isin_candidate_unverified");
assert.equal(identityReport.events.find(event => event.id === "OLD-SYMBOL").identityResolution, null);

const conservativeFallbackReport = buildIssuerEventStudy(index, benchmark, documents, {
  events: [
    { id: "IDENTITY-KNOWN", ticker: "AAA", isin: "EGS01071C017", type: "board_change", studyDate: dates[50] },
    { id: "IDENTITY-MISSING", ticker: "AAA", type: "earnings_release", studyDate: dates[51] }
  ]
});
assert.ok(conservativeFallbackReport.events[0].confounders.some(item =>
  item.id === "IDENTITY-MISSING" && item.identityMatchBasis === "ticker_fallback_identity_unverified"),
  "Missing or unverified identity must retain conservative same-ticker confounder matching.");

const invalidChecksumReport = buildIssuerEventStudy(index, benchmark, documents, {
  events: [
    { id: "IDENTITY-CHECKSUM-VALID", ticker: "AAA", isin: "EGS01071C017", type: "board_change", studyDate: dates[50] },
    { id: "IDENTITY-CHECKSUM-INVALID", ticker: "AAA", isin: "EGS01071C018", type: "earnings_release", studyDate: dates[51] }
  ]
});
assert.ok(invalidChecksumReport.events[0].confounders.some(item =>
  item.id === "IDENTITY-CHECKSUM-INVALID" && item.identityMatchBasis === "ticker_fallback_identity_unverified"),
  "A malformed/checksum-invalid ISIN must not be treated as proof of distinct identity.");

const identityEvidence = { source_url: "https://beta.egx.com.eg/en/listed/stocks", captured_at: "2026-01-01T09:00:00+02:00", capture_sha256: "a".repeat(64) };
const identityKnownFrom = "2026-01-01T09:00:00+02:00";
const identityLedger = { schema_version: "1.0.0", records: [
  { record_id: "AAA-OLD", reuters_code: "AAA.CA", isin: "EGS01071C017", canonical_instrument_id: "EGS01071C017", valid_from: dates[0], valid_to_exclusive: dates[51], known_from: identityKnownFrom, known_to_exclusive: null, evidence: identityEvidence },
  { record_id: "AAA-REUSED", reuters_code: "AAA.CA", isin: "EGS60231C015", canonical_instrument_id: "EGS60231C015", valid_from: dates[51], valid_to_exclusive: null, known_from: identityKnownFrom, known_to_exclusive: null, evidence: identityEvidence },
  { record_id: "NEW-RENAMED", reuters_code: "NEW.CA", isin: "EGS01071C017", canonical_instrument_id: "EGS01071C017", valid_from: dates[52], valid_to_exclusive: null, known_from: identityKnownFrom, known_to_exclusive: null, evidence: identityEvidence }
]};
const identityVerification = { records: identityLedger.records.map(record => ({
  record_id: record.record_id, verified: true, sha256: record.evidence.capture_sha256,
  source_document_path: "data/reference/fixtures/egx-listing.bin", source_url: record.evidence.source_url
})) };
const asKnownEvents = identityEvents.map(event => ({ ...event, identityDecisionAt: "2026-01-02T09:00:00+02:00" }));
const byteVerifiedIdentityReport = buildIssuerEventStudy(index, benchmark, documents, { events: asKnownEvents }, {}, {
  ledger: identityLedger, verification: identityVerification
});
const oldVerifiedEvent = byteVerifiedIdentityReport.events.find(event => event.id === "OLD-SYMBOL");
assert.equal(oldVerifiedEvent.identityBasis, "IDENTITY_RESOLVED_AND_RETAINED_BYTES_VERIFIED");
assert.ok(oldVerifiedEvent.confounders.some(item => item.id === "RENAMED-SYMBOL" && item.identityMatchBasis === "byte_verified_bitemporal_identity"),
  "A byte-verified bitemporal ISIN must connect the same security across a ticker change.");
assert.equal(oldVerifiedEvent.confounders.some(item => item.id === "REUSED-SYMBOL"), false,
  "Bitemporal ticker reuse must exclude a different verified security despite the same ticker.");
const missingDecisionTime = buildIssuerEventStudy(index, benchmark, documents, { events: [identityEvents[0]] }, {}, {
  ledger: identityLedger, verification: identityVerification
});
assert.equal(missingDecisionTime.events[0].identityBasis, "IDENTITY_DECISION_TIME_OR_EVENT_KEY_MISSING");
assert.ok(missingDecisionTime.events[0].confounders.some(item => item.classification === "temporal_instrument_identity_not_byte_verified"),
  "The build timestamp must never be substituted for an event's explicit identity decision time.");
const conflictingEventIsin = buildIssuerEventStudy(index, benchmark, documents, { events: [{
  ...asKnownEvents[0], isin: "EGS60231C015"
}] }, {}, { ledger: identityLedger, verification: identityVerification });
assert.equal(conflictingEventIsin.events[0].identityBasis, "IDENTITY_EVENT_ISIN_CONFLICT");
assert.equal(conflictingEventIsin.events[0].identityResolution.eventIsinConflict, true,
  "A checksum-valid event ISIN that conflicts with the official point-in-time mapping must be quarantined.");
const clean = report.events.find(event => event.id === "MNA-BBB-01");
assert.equal(clean.status, "descriptive_only");
assert.equal(clean.identityBasis, "ticker_fallback_identity_unverified");
assert.equal(clean.confounders.some(item => item.id === "BBB-self-event-window"), false);
assert.equal(clean.confounders.some(item => item.id === "MNA-BBB-01"), false);
assert.equal(clean.announcementTiming, "unknown");
assert.equal(clean.eventVolumeVsPriorMedian, 3);
assert.equal(clean.windows.find(window => window.offsetSessions === -1).marketAdjustedReturnPct, 0);
assert.ok(Number.isFinite(clean.windows.find(window => window.offsetSessions === 5).marketAdjustedReturnPct));
assert.ok(clean.preEvent20SessionVolatility.observations >= 15);
assert.ok(clean.postEvent20SessionVolatility.observations >= 15);
assert.ok(Number.isFinite(clean.postToPreVolatilityRatio));

const missingDate = report.events.find(event => event.id === "RIGHT-AAA-01");
assert.equal(missingDate.status, "unavailable");
assert.equal(missingDate.reason, "no_explicit_event_date_no_reported_date_fallback");
assert.equal(missingDate.eventTerms.subscriptionEndDate, dates[42]);
const debutWithoutBaseline = report.events.find(event => event.id === "MLIC-IPO-01");
assert.equal(debutWithoutBaseline.status, "reference_price_only_quarantined");
assert.ok(debutWithoutBaseline.confounders.some(item => item.classification === "overlapping_registered_issuer_event_window"));
assert.equal(debutWithoutBaseline.debutCloseVsReferencePricePct, 20);
assert.deepEqual(debutWithoutBaseline.postDebutWindows.map(window => window.offsetSessionsAfterDebut), [1, 5, 20]);
assert.ok(debutWithoutBaseline.postDebutWindows.every(window => window.available));
const valuIpo = report.events.find(event => event.id === "VALU-IPO-01");
const valuEarnings = report.events.find(event => event.id === "VALU-earnings-01");
assert.equal(valuIpo.status, "quarantined_confounded_window");
assert.equal(valuEarnings.status, "quarantined_confounded_window");
assert.ok(valuIpo.confounders.some(item => item.classification === "overlapping_registered_issuer_event_window"));
assert.ok(valuEarnings.confounders.some(item => item.classification === "overlapping_registered_issuer_event_window"));

const unmappedIpo = report.events.find(event => event.id === "MNT-IPO-01");
assert.equal(unmappedIpo.status, "unavailable");
assert.equal(unmappedIpo.reason, "missing_ticker");
assert.equal(report.aggregates.length, 1);
assert.equal(report.aggregates[0].eventCount, 1);
assert.equal(report.aggregates[0].inferenceStatus, "not_run_descriptive_summary_only");
assert.equal("pValue" in report.aggregates[0], false);
assert.equal(report.protocol.productionEligibility, "always false");

const missingBenchmark = {
  ...benchmark,
  sessions: benchmark.sessions.filter(session => session.d !== dates[70])
};
const missingBenchmarkReport = buildIssuerEventStudy(index, missingBenchmark, documents, {
  events: [register.events[1]]
});
assert.equal(missingBenchmarkReport.events[0].status, "unavailable");
assert.equal(missingBenchmarkReport.events[0].reason, "event_date_not_in_benchmark_series");

const invalidDocument = { ...documents.AAA, c: [...documents.AAA.c] };
invalidDocument.c[10] = null;
const invalidReport = buildIssuerEventStudy(index, benchmark, { AAA: invalidDocument }, {
  events: [register.events[0]]
});
assert.equal(invalidReport.events[0].status, "unavailable");
assert.equal(invalidReport.events[0].reason, "invalid_ohlcv_bar");

console.log("Issuer event study contract PASS.");
