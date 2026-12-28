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
    }
    , {
      id: "DDD:2026-01-07:2026-01-08", ticker: "DDD",
      previousDate: "2026-01-07", date: "2026-01-08",
      flags: ["large_session_gap"], absoluteCloseMovePct: 125,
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
    id: "BBB-inactive-market-window",
    ticker: "BBB",
    from: "2026-01-08",
    to: "2026-01-12",
    classification: "inactive_market_mandatory_delisting_process",
    source: "https://example.invalid/window"
  }, {
    id: "DDD-reported-final-delisting",
    ticker: "DDD",
    from: "2026-01-08",
    to: "2026-12-31",
    classification: "reported_final_delisting",
    source: "https://example.invalid/delisting"
  }]
};

const report = buildPriceEventContextCrosswalk(ledger, corporateActions, issuerEvents, exclusions);
assert.equal(report.status, "research_price_event_context_crosswalk_not_causal_or_adjustment_evidence");
assert.equal(report.totals.priceTransitions, 4);
assert.equal(report.totals.transitionsWithContext, 2);
assert.equal(report.totals.transitionsWithPersistentQuarantine, 1);
assert.equal(report.totals.transitionsWithAnyRegisteredDisposition, 3);
assert.equal(report.totals.transitionsWithoutRegisteredContext, 1);
assert.equal(report.totals.corporateActionEffectiveDateMatches, 1);
assert.equal(report.totals.issuerEventDateMatches, 1);
assert.equal(report.totals.exclusionWindowOverlaps, 2);
assert.equal(report.totals.transientExclusionWindowOverlaps, 1);
assert.equal(report.totals.persistentDelistingQuarantineOverlaps, 1);
assert.equal(report.totals.totalContextLinks, 3);
assert.equal(report.totals.totalQuarantineLinks, 1);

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

const ccc = report.events.find(row => row.ticker === "CCC");
assert.equal(ccc.contextMatchCount, 0, "unverified ticker mappings must not create context matches");
assert.equal(report.unmatchedPriority[0].ticker, "CCC");

const ddd = report.events.find(row => row.ticker === "DDD");
assert.equal(ddd.contextMatchCount, 0,
  "persistent post-delisting quarantine must not be presented as event context");
assert.equal(ddd.quarantineOverlapCount, 1);
assert.equal(ddd.quarantineOverlaps[0].relation,
  "post_delisting_bar_interval_overlaps_persistent_otc_quarantine_not_event_context");
assert.equal(report.unmatchedPriority.some(row => row.ticker === "DDD"), false,
  "persistently quarantined observations must not be prioritized as unexplained events");
assert.equal(report.policy.persistentDelistingQuarantineIsNotEventContext, true);
assert.equal(report.policy.eventMatchDoesNotProvePriceCause, true);
assert.equal(report.policy.noAutomaticPriceAdjustment, true);
assert.equal(report.policy.noPerformanceAdmission, true);
console.log("Price event context crosswalk PASS: exact context links, window overlaps, unmatched priority, and no price-status promotion.");
