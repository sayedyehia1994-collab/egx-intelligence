import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
const finite = value => typeof value === "number" && Number.isFinite(value);
const unique = values => [...new Set(values)];

function isOfficialEgxUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"].includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function adjustmentAnchorFor(event) {
  const terms = event.terms || {};
  switch (event.type) {
    case "stock_dividend":
    case "cash_dividend":
      return terms.exDividendDate
        ? { kind: "ex_dividend_date", date: terms.exDividendDate, explicit: true, priceAdjustmentEligible: true }
        : terms.priceAdjustmentDate
          ? { kind: "price_adjustment_date_candidate", date: terms.priceAdjustmentDate, explicit: false, priceAdjustmentEligible: true }
          : null;
    case "stock_split":
      return terms.splitEffectiveDate
        ? { kind: "split_effective_date", date: terms.splitEffectiveDate, explicit: true, priceAdjustmentEligible: true }
        : null;
    case "right_issue":
      return terms.exRightDate || terms.exRightsDate
        ? { kind: "ex_right_date", date: terms.exRightDate || terms.exRightsDate, explicit: true, priceAdjustmentEligible: true }
        : null;
    case "capital_increase_unclassified":
      return terms.listingAndTradingEffectiveDate
        ? { kind: "new_shares_listing_effective_date", date: terms.listingAndTradingEffectiveDate, explicit: true, priceAdjustmentEligible: false }
        : null;
    default:
      return null;
  }
}

function sourceTier(event) {
  const primaryUrl = event.primaryEvidenceUrl;
  const official = isOfficialEgxUrl(primaryUrl);
  const quality = event.primaryEvidenceQuality || null;
  if (official && quality) return "official_egx_reference_recorded_document_content_not_independently_retrieved";
  if (official) return "official_egx_url_recorded_document_content_unverified";
  if (event.eventEvidenceUrl || event.sourceUrl) return "secondary_or_monthly_report_reference_only";
  return "no_event_specific_source_reference";
}

function blockersFor(event, anchor, priceEvent, officialPrimary, parity) {
  const blockers = ["vendor_raw_adjusted_and_total_return_methodology_unverified"];
  if (!officialPrimary) blockers.push("primary_egx_event_document_not_recorded_or_not_official");
  if (!anchor) blockers.push(event.type === "right_issue"
    ? "explicit_ex_right_date_and_reference_price_missing"
    : "explicit_effective_or_ex_date_missing");
  if (anchor && anchor.explicit === false) blockers.push("date_is_a_candidate_anchor_pending_circular_confirmation");
  if (!priceEvent?.seriesAvailable) blockers.push("event_price_series_missing");
  const anchorWindow = anchor?.priceAdjustmentEligible
    ? (priceEvent?.anchors?.find(item => item.eligibleAdjustmentAnchor && item.anchorDate === anchor.date)
      || priceEvent?.anchors?.find(item => item.eligibleAdjustmentAnchor))
    : null;
  if (anchor?.priceAdjustmentEligible && (!anchorWindow || anchorWindow.observationStatus === "insufficient_window" || !finite(anchorWindow.priorClose))) {
    blockers.push("pre_event_price_history_missing_at_adjustment_anchor");
  }
  if (anchorWindow?.mechanicalComparison && anchorWindow.mechanicalComparison !== "not_comparable" && anchorWindow.mechanicalComparison !== "equal_at_reported_precision") {
    blockers.push("event_session_move_differs_from_mechanical_ratio_but_does_not_identify_vendor_basis");
  }
  if (event.type === "right_issue" && !finite(event.terms?.theoreticalExRightReferencePrice)) {
    blockers.push("theoretical_ex_right_reference_price_not_available_from_verified_terms");
  }
  if (event.type === "capital_increase_unclassified") {
    blockers.push("unclassified_capital_increase_is_not_a_standard_split_or_dividend_adjustment");
    if (parity) blockers.push("vendor_indicator_parity_is_research_only_and_volume_methodology_is_unresolved");
  }
  if (event.type === "stock_split" && priceEvent?.firstSeriesDate && anchor?.date && priceEvent.firstSeriesDate > anchor.date) {
    blockers.push("price_history_begins_after_split_effective_date");
  }
  return unique(blockers);
}

export function buildCorporateActionPriceBasisGate(register, priceWindows) {
  const errors = [];
  if (!isRecord(register) || register.schemaVersion !== 1 || !Array.isArray(register.events)) {
    return {
      schemaVersion: 1,
      status: "invalid_inputs",
      errors: ["schemaVersion 1 corporate-action register with events array is required"],
      totals: { registeredEvents: 0, eventsWithOfficialPrimaryReference: 0, eventsWithPriceSeries: 0, eventsWithExplicitPriceAdjustmentAnchor: 0, adjustmentReadyEvents: 0 },
      policy: { automaticAdjustmentEnabled: false, adjustmentReadyEvents: 0, tradeGate: "blocked" },
      events: []
    };
  }
  if (!isRecord(priceWindows) || priceWindows.schemaVersion !== 1 || !Array.isArray(priceWindows.events)) {
    return {
      schemaVersion: 1,
      status: "invalid_inputs",
      errors: ["schemaVersion 1 corporate-action price-window report with events array is required"],
      totals: { registeredEvents: register.events.length, eventsWithOfficialPrimaryReference: 0, eventsWithPriceSeries: 0, eventsWithExplicitPriceAdjustmentAnchor: 0, adjustmentReadyEvents: 0 },
      policy: { automaticAdjustmentEnabled: false, adjustmentReadyEvents: 0, tradeGate: "blocked" },
      events: []
    };
  }

  const seen = new Set();
  for (const event of register.events) {
    if (!event?.id || seen.has(event.id)) errors.push(`missing_or_duplicate_register_event_id:${event?.id || "<missing>"}`);
    if (event?.id) seen.add(event.id);
  }
  const priceById = new Map();
  for (const event of priceWindows.events) {
    if (!event?.eventId || priceById.has(event.eventId)) errors.push(`missing_or_duplicate_price_window_event_id:${event?.eventId || "<missing>"}`);
    if (event?.eventId) priceById.set(event.eventId, event);
  }
  for (const id of priceById.keys()) if (!seen.has(id)) errors.push(`unmatched_price_window_event:${id}`);

  const events = register.events.map(event => {
    const priceEvent = priceById.get(event.id) || null;
    const anchor = adjustmentAnchorFor(event);
    const officialPrimary = isOfficialEgxUrl(event.primaryEvidenceUrl);
    const parity = event.vendorParityDiagnostic || null;
    const anchorWindow = anchor?.priceAdjustmentEligible
      ? (priceEvent?.anchors?.find(item => item.eligibleAdjustmentAnchor && item.anchorDate === anchor.date)
        || priceEvent?.anchors?.find(item => item.eligibleAdjustmentAnchor) || null)
      : null;
    const blockers = blockersFor(event, anchor, priceEvent, officialPrimary, parity);
    return {
      eventId: event.id,
      ticker: event.instrument?.ticker || null,
      isin: event.instrument?.isin || null,
      eventType: event.type || null,
      mappingVerified: event.instrument?.mappingStatus === "verified" && !!event.instrument?.ticker && !!event.instrument?.isin,
      primarySourceTier: sourceTier(event),
      primaryEgxReferenceRecorded: officialPrimary,
      primaryEvidenceQuality: event.primaryEvidenceQuality || null,
      adjustmentAnchor: anchor,
      anchorDateSemantics: event.dateSemantics || null,
      priceSeries: {
        available: priceEvent?.seriesAvailable === true,
        barCount: finite(priceEvent?.barCount) ? priceEvent.barCount : null,
        firstDate: priceEvent?.firstSeriesDate || null,
        lastDate: priceEvent?.lastSeriesDate || null,
        priorCloseAvailable: finite(anchorWindow?.priorClose),
        eventSessionCloseRatio: finite(anchorWindow?.observedCloseRatio) ? anchorWindow.observedCloseRatio : null,
        mechanicalRatioComparison: anchorWindow?.mechanicalComparison || "not_comparable",
        interpretation: "event-session close movement includes market movement and cannot identify whether the vendor history is raw, backward-adjusted, or total-return adjusted"
      },
      vendorParityDiagnostic: parity ? {
        status: parity.status || "unclassified",
        adjustmentReady: parity.adjustmentReady === true,
        automaticAdjustmentEnabled: parity.automaticAdjustmentEnabled === true,
        interpretation: "research-only indicator parity is not a vendor methodology certificate"
      } : null,
      basisCertification: "not_certified",
      adjustmentReady: false,
      blockers
    };
  });

  const eventsWithOfficialPrimaryReference = events.filter(event => event.primaryEgxReferenceRecorded).length;
  const eventsWithPriceSeries = events.filter(event => event.priceSeries.available).length;
  const eventsWithExplicitPriceAdjustmentAnchor = events.filter(event => event.adjustmentAnchor?.explicit === true && event.adjustmentAnchor?.priceAdjustmentEligible === true).length;
  const reportStatus = errors.length ? "invalid_inputs" : "corporate_action_price_basis_gate_blocked";
  return {
    schemaVersion: 1,
    status: reportStatus,
    asof: priceWindows.asof || register.asOf || null,
    source: {
      register: "data/reference/corporate-actions-register.json",
      priceWindows: "corporate-action-price-windows.json"
    },
    totals: {
      registeredEvents: events.length,
      eventsWithOfficialPrimaryReference,
      eventsWithPriceSeries,
      eventsWithExplicitPriceAdjustmentAnchor,
      eventsMissingExplicitPriceAdjustmentAnchor: events.length - eventsWithExplicitPriceAdjustmentAnchor,
      eventsRequiringReview: events.length,
      adjustmentReadyEvents: 0
    },
    policy: {
      automaticAdjustmentEnabled: false,
      adjustmentReadyEvents: 0,
      rawVersusAdjustedVendorBasis: "unknown",
      eventSessionRatioIsAdjustmentEvidence: false,
      tradeGate: "blocked_until_primary_terms_vendor_basis_and_total_return_methodology_are_independently_reconciled",
      decision: "No historical price is modified; no corporate action is certified for automatic adjustment."
    },
    errors,
    events
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (name, fallback) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : fallback;
  };
  const registerPath = resolve(value("--register", "data/reference/corporate-actions-register.json"));
  const priceWindowsPath = resolve(value("--price-windows", "/tmp/corporate-action-price-windows.json"));
  const outputPath = resolve(value("--out", "/tmp/corporate-action-price-basis-gate.json"));
  const [register, priceWindows] = await Promise.all([
    readFile(registerPath, "utf8").then(JSON.parse),
    readFile(priceWindowsPath, "utf8").then(JSON.parse)
  ]);
  const report = buildCorporateActionPriceBasisGate(register, priceWindows);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ output: outputPath, status: report.status, totals: report.totals, policy: report.policy, errors: report.errors }, null, 2));
  if (report.errors.length) process.exitCode = 1;
}

if (process.argv[1] && new URL(import.meta.url).pathname === resolve(process.argv[1])) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
