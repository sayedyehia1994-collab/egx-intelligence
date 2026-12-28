import assert from "node:assert/strict";
import { buildPriceEventContextCrosswalk } from "./build-price-event-context-crosswalk.mjs";

const ledger = {
  status: "research_price_discontinuity_ledger_not_corporate_action_certified",
  asof: "2026-01-12",
  events: [
    {
      id: "AAA:2026-01-04:2026-01-05", ticker: "AAA",
      previousDate: "2026-01-04", date: "2026-01-05",
      flags: ["extreme_close_move"], absoluteCloseMovePct: 42,
      corporateActionStatus: "unverified",
      disposition: "quarantine_from_validated_performance_until_primary_source_reconciliation"
    },
    {
      id: "BBB:2026-01-07:2026-01-08", ticker: "BBB",
      previousDate: "2026-01-07", date: "2026-01-08",
      flags: ["large_session_gap"], absoluteCloseMovePct: 0,
      corporateActionStatus: "unverified"
    },
    {
      id: "CCC:2026-01-10:2026-01-11", ticker: "CCC",
      previousDate: "2026-01-10", date: "2026-01-11",
      flags: ["extreme_close_move"], absoluteCloseMovePct: 75,
      corporateActionStatus: "unverified"
    },
    {
      id: "DDD:2026-01-07:2026-01-08", ticker: "DDD",
      previousDate: "2026-01-07", date: "2026-01-08",
      flags: ["large_session_gap"], absoluteCloseMovePct: 125,
      corporateActionStatus: "unverified"
    },
    {
      id: "EEE:2026-01-07:2026-01-08", ticker: "EEE",
      previousDate: "2026-01-07", date: "2026-01-08",
      flags: ["large_session_gap"], absoluteCloseMovePct: 95,
      corporateActionStatus: "unverified"
    },
    {
      id: "FFF:2026-01-07:2026-01-08", ticker: "FFF",
      previousDate: "2026-01-07", date: "2026-01-08",
      flags: ["large_session_gap"], absoluteCloseMovePct: 85,
      corporateActionStatus: "unverified"
    }
,    {
      id: "ASPI:2021-10-04:2021-10-11", ticker: "ASPI",
      previousDate: "2021-10-04", date: "2021-10-11",
      flags: ["extreme_close_move"], absoluteCloseMovePct: 99.71,
      corporateActionStatus: "unverified"
    }
,    {
      id: "OIH:2021-02-10:2021-02-17", ticker: "OIH",
      previousDate: "2021-02-10", date: "2021-02-17",
      flags: ["extreme_close_move"], absoluteCloseMovePct: 89.64,
      corporateActionStatus: "unverified"
    },
    {
      id: "ODIN:2021-11-24:2021-12-05", ticker: "ODIN",
      previousDate: "2021-11-24", date: "2021-12-05",
      flags: ["large_session_gap"], absoluteCloseMovePct: 80.23,
      corporateActionStatus: "unverified"
    }
  ]
};
const corporateActions = {
  status: "research_only_no_automatic_price_adjustment",
  events: [
    {
      id: "AAA-stock-split",
      type: "stock_split",
      instrument: { ticker: "AAA", mappingStatus: "verified" },
      terms: { splitEffectiveDate: "2026-01-05" },
      adjustmentStatus: "pending_primary_circular",
      primaryEvidenceUrl: null,
      eventEvidenceUrl: "https://example.invalid/aaa-secondary",
      eventEvidenceQuality: "secondary_reproduction_of_exchange_notice",
      primaryEvidenceQuality: "original_exchange_notice_not_retrieved"
    },
    {
      id: "CCC-unverified-map",
      type: "stock_dividend",
      instrument: { ticker: "CCC", mappingStatus: "unverified" },
      terms: { exDividendDate: "2026-01-11" },
      primaryEvidenceUrl: "https://example.invalid/ccc"
    }
,    {
      id: "ASPI-horizontal-demerger-capital-reduction",
      type: "demerger",
      instrument: { ticker: "ASPI", mappingStatus: "verified" },
      terms: { priceAdjustmentDate: "2021-10-11" },
      primaryEvidenceUrl: null,
      issuerReleaseUrl: null,
      issuerCorroborationUrl: "https://example.invalid/issuer-plan",
      eventEvidenceUrl: "https://example.invalid/aspi-egx-secondary",
      eventEvidenceQuality: "secondary_reproduction_of_egx_listing_committee_approval_and_adjusted_data_registration_date",
      primaryEvidenceQuality: "original_egx_listing_committee_notice_not_retrieved"
    }
,    {
      id: "OIH-horizontal-demerger",
      type: "demerger",
      instrument: { ticker: "OIH", mappingStatus: "verified" },
      terms: { priceAdjustmentDate: "2021-02-17" },
      primaryEvidenceUrl: null,
      issuerReleaseUrl: null,
      issuerCorroborationUrl: "https://example.invalid/oih-issuer-report",
      eventEvidenceUrl: "https://example.invalid/oih-egx-secondary",
      eventEvidenceQuality: "secondary_reproduction_of_egx_listing_committee_approval_and_trading_resumption"
    },
  ]
};
const issuerEvents = {
  status: "curated_official_issuer_events_research_only",
  events: [{
    id: "BBB-issuer-announcement",
    ticker: "BBB",
    type: "mandatory_delisting_notice",
    studyDate: "2026-01-08",
    announcementDate: "2026-01-07",
    primaryEvidenceUrl: "https://example.invalid/bbb"
  }]
};
const exclusions = {
  status: "manual_research_quarantine_not_official_corporate_action_adjustment",
  events: [{
    id: "BBB-issuer-event-window",
    ticker: "BBB",
    from: "2026-01-08",
    to: "2026-01-12",
    classification: "issuer_event_study_window",
    source: "https://example.invalid/window"
  }, {
    id: "DDD-reported-final-delisting",
    ticker: "DDD",
    from: "2026-01-08",
    to: "2026-12-31",
    classification: "reported_final_delisting",
    sourceQuality: "secondary_reproduction_of_exchange_notice",
    primarySourceVerified: false,
    source: "https://example.invalid/delisting"
  }, {
    id: "EEE-inactive-market-delisting",
    ticker: "EEE",
    from: "2026-01-08",
    to: "2026-01-31",
    classification: "inactive_market_mandatory_delisting_process",
    source: "https://example.invalid/inactive-market"
  }, {
    id: "FFF-special-trading-mechanism",
    ticker: "FFF",
    from: "2026-01-08",
    to: "2026-01-31",
    classification: "special_trading_mechanism_review",
    source: "https://example.invalid/special-regime"
  }, {
    id: "ODIN-capital-reduction-approval-ODID-listing-context",
    ticker: "ODIN",
    from: "2021-12-01",
    to: "2021-12-05",
    eventDate: "2021-12-01",
    eventType: "capital_reduction_approval_and_separate_demerged_company_listing",
    classification: "issuer_event_study_window",
    sourceQuality: "secondary_reproduction_of_egx_capital_reduction_approval_and_odid_listing_context",
    primarySourceVerified: false,
    source: "https://example.invalid/odin-egx-secondary"
  }]
};

const report = buildPriceEventContextCrosswalk(ledger, corporateActions, issuerEvents, exclusions);
assert.equal(report.status, "research_price_event_context_crosswalk_not_causal_or_adjustment_evidence");
assert.equal(report.totals.priceTransitions, 9);
assert.equal(report.totals.transitionsWithContext, 5);
assert.equal(report.totals.transitionsWithHardRegimeQuarantine, 3);
assert.equal(report.totals.transitionsWithAnyRegisteredDisposition, 8);
assert.equal(report.totals.transitionsWithoutRegisteredContext, 4);
assert.equal(report.totals.transitionsWithoutRegisteredDisposition, 1);
assert.equal(report.totals.corporateActionEffectiveDateMatches, 3);
assert.equal(report.totals.issuerEventDateMatches, 1);
assert.equal(report.totals.exclusionWindowOverlaps, 5);
assert.equal(report.totals.transientExclusionWindowOverlaps, 2);
assert.equal(report.totals.persistentDelistingQuarantineOverlaps, 1);
assert.equal(report.totals.inactiveMarketQuarantineOverlaps, 1);
assert.equal(report.totals.specialTradingRegimeQuarantineOverlaps, 1);
assert.equal(report.totals.hardRegimeQuarantineOverlaps, 3);
assert.equal(report.totals.totalContextLinks, 6);
assert.equal(report.totals.totalRegimeQuarantineLinks, 3);

const oih = report.events.find(row => row.ticker === "OIH");
assert.equal(oih.contextMatchCount, 1);
assert.equal(oih.corporateActionStatus, "unverified");
assert.equal(oih.contextMatches[0].matchedDate, "2021-02-17");
assert.equal(oih.contextMatches[0].dateField, "priceAdjustmentDate");
assert.equal(oih.contextMatches[0].primaryEvidenceAvailable, false);
assert.equal(oih.contextMatches[0].issuerCorroborationUrl, "https://example.invalid/oih-issuer-report");

const odin = report.events.find(row => row.ticker === "ODIN");
assert.equal(odin.contextMatchCount, 1);
assert.equal(odin.corporateActionStatus, "unverified");
assert.equal(odin.contextMatches[0].eventId, "ODIN-capital-reduction-approval-ODID-listing-context");
assert.equal(odin.contextMatches[0].eventType, "issuer_event_study_window");
assert.equal(odin.contextMatches[0].windowFrom, "2021-12-01");
assert.equal(odin.contextMatches[0].windowTo, "2021-12-05");
assert.equal(odin.contextMatches[0].primarySourceVerified, false);

const aspi = report.events.find(row => row.ticker === "ASPI");
assert.equal(aspi.contextMatchCount, 1);
assert.equal(aspi.corporateActionStatus, "unverified",
  "context matching must not promote the price-ledger corporate-action status");
assert.equal(aspi.contextMatches[0].primaryEvidenceAvailable, false);
assert.equal(aspi.contextMatches[0].eventEvidenceQuality,
  "secondary_reproduction_of_egx_listing_committee_approval_and_adjusted_data_registration_date");
assert.equal(aspi.contextMatches[0].matchedDate, "2021-10-11");
assert.equal(aspi.contextMatches[0].dateField, "priceAdjustmentDate");
assert.equal(aspi.contextMatches[0].issuerCorroborationUrl, "https://example.invalid/issuer-plan");

const aaa = report.events.find(row => row.ticker === "AAA");
assert.equal(aaa.contextMatches[0].relation, "effective_price_basis_date_match");
assert.equal(aaa.corporateActionStatus, "unverified",
  "context matches must never upgrade the underlying price reconciliation status");
assert.equal(aaa.contextMatches[0].primaryEvidenceAvailable, false);
assert.equal(aaa.contextMatches[0].eventEvidenceQuality, "secondary_reproduction_of_exchange_notice");
assert.equal(aaa.contextMatches[0].evidenceUrl, "https://example.invalid/aaa-secondary");
assert.equal(aaa.disposition, "quarantine_from_validated_performance_until_primary_source_reconciliation");

const bbb = report.events.find(row => row.ticker === "BBB");
assert.equal(bbb.contextMatchCount, 2);
assert.ok(bbb.contextMatches.some(match => match.sourceRegistry === "issuer_events"));
assert.ok(bbb.contextMatches.some(match => match.sourceRegistry === "research_exclusion_windows"));
assert.equal(bbb.regimeQuarantineOverlapCount, 0);

const ccc = report.events.find(row => row.ticker === "CCC");
assert.equal(ccc.contextMatchCount, 0, "unverified ticker mappings must not create context matches");
assert.equal(report.unmatchedPriority[0].ticker, "CCC");

const ddd = report.events.find(row => row.ticker === "DDD");
assert.equal(ddd.contextMatchCount, 0,
  "persistent post-delisting quarantine must not be presented as event context");
assert.equal(ddd.regimeQuarantineOverlapCount, 1);
assert.equal(ddd.regimeQuarantineOverlaps[0].relation,
  "post_delisting_bar_interval_overlaps_persistent_otc_quarantine_not_event_context");
assert.equal(ddd.regimeQuarantineOverlaps[0].evidenceQuality, "secondary_reproduction_of_exchange_notice");
assert.equal(ddd.regimeQuarantineOverlaps[0].primarySourceVerified, false);
assert.equal(report.unmatchedPriority.some(row => row.ticker === "DDD"), false,
  "persistently quarantined observations must not be prioritized as unexplained events");
assert.equal(report.policy.hardRegimeQuarantineIsNotEventContext, true);
const eee = report.events.find(row => row.ticker === "EEE");
assert.equal(eee.contextMatchCount, 0);
assert.equal(eee.regimeQuarantineOverlapCount, 1);
assert.equal(eee.regimeQuarantineOverlaps[0].relation, "inactive_market_delisting_regime_overlap_not_event_context");
const fff = report.events.find(row => row.ticker === "FFF");
assert.equal(fff.contextMatchCount, 0);
assert.equal(fff.regimeQuarantineOverlapCount, 1);
assert.equal(fff.regimeQuarantineOverlaps[0].relation, "special_trading_mechanism_regime_overlap_not_event_context");

assert.equal(report.policy.eventMatchDoesNotProvePriceCause, true);
assert.equal(report.policy.noAutomaticPriceAdjustment, true);
assert.equal(report.policy.noPerformanceAdmission, true);
console.log("Price event context crosswalk PASS: exact context links, window overlaps, unmatched priority, and no price-status promotion.");
