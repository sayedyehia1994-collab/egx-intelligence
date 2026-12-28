import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";

const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const effectiveDateFields = [
  "listingAndTradingEffectiveDate", "splitEffectiveDate", "priceAdjustmentDate", "exDividendDate"
];
const supportingDateFields = [
  "recordDate", "entitlementCutoff", "dueDate", "distributionDate",
  "subscriptionReopeningDate", "subscriptionEndDate"
];

function intervalOverlaps(aStart, aEnd, bStart, bEnd) {
  return isDate(aStart) && isDate(aEnd) && isDate(bStart) && isDate(bEnd) &&
    aStart <= bEnd && aEnd >= bStart;
}

function addMatch(matches, match) {
  const key = [match.sourceRegistry, match.eventId, match.relation, match.matchedDate || ""].join("|");
  if (!matches.some(item => item._key === key)) matches.push({ ...match, _key: key });
}

export function buildPriceEventContextCrosswalk(
  ledger,
  corporateActions = {},
  issuerEvents = {},
  exclusions = {}
) {
  const sourceEvents = Array.isArray(ledger?.events) ? ledger.events : [];
  const actionRows = Array.isArray(corporateActions?.events) ? corporateActions.events : [];
  const issuerRows = Array.isArray(issuerEvents?.events) ? issuerEvents.events : [];
  const exclusionRows = Array.isArray(exclusions?.events) ? exclusions.events : [];
  const rows = [];
  const totals = {
    priceTransitions: sourceEvents.length,
    transitionsWithContext: 0,
    transitionsWithHardRegimeQuarantine: 0,
    transitionsWithAnyRegisteredDisposition: 0,
    transitionsWithoutRegisteredContext: 0,
    transitionsWithoutRegisteredDisposition: 0,
    corporateActionEffectiveDateMatches: 0,
    corporateActionSupportingDateMatches: 0,
    issuerEventDateMatches: 0,
    exclusionWindowOverlaps: 0,
    transientExclusionWindowOverlaps: 0,
    persistentDelistingQuarantineOverlaps: 0,
    inactiveMarketQuarantineOverlaps: 0,
    specialTradingRegimeQuarantineOverlaps: 0,
    hardRegimeQuarantineOverlaps: 0,
    totalContextLinks: 0,
    totalRegimeQuarantineLinks: 0
  };

  for (const event of sourceEvents) {
    const matches = [];
    const regimeQuarantineOverlaps = [];
    for (const action of actionRows) {
      if (action.instrument?.mappingStatus !== "verified" || action.instrument?.ticker !== event.ticker) continue;
      for (const field of effectiveDateFields) {
        const date = action.terms?.[field];
        if (isDate(date) && date === event.date) {
          addMatch(matches, {
            sourceRegistry: "corporate_actions",
            eventId: action.id,
            eventType: action.type || null,
            relation: "effective_price_basis_date_match",
            matchedDate: date,
            dateField: field,
            mappingStatus: "verified",
            adjustmentStatus: action.adjustmentStatus || null,
            primaryEvidenceAvailable: Boolean(action.primaryEvidenceUrl || action.issuerReleaseUrl),
            primaryEvidenceQuality: action.primaryEvidenceQuality || null,
            eventEvidenceQuality: action.eventEvidenceQuality || null,
            issuerCorroborationUrl: action.issuerCorroborationUrl || null,
            evidenceUrl: action.primaryEvidenceUrl || action.eventEvidenceUrl || action.issuerReleaseUrl || null
          });
        }
      }
      for (const field of supportingDateFields) {
        const date = action.terms?.[field];
        if (isDate(date) && date === event.date) {
          addMatch(matches, {
            sourceRegistry: "corporate_actions",
            eventId: action.id,
            eventType: action.type || null,
            relation: "supporting_corporate_action_date_match_not_price_effective_date",
            matchedDate: date,
            dateField: field,
            mappingStatus: "verified",
            adjustmentStatus: action.adjustmentStatus || null,
            evidenceUrl: action.primaryEvidenceUrl || action.issuerReleaseUrl || null
          });
        }
      }
    }

    for (const issuerEvent of issuerRows) {
      if (issuerEvent.ticker !== event.ticker) continue;
      for (const field of ["studyDate", "announcementDate"]) {
        const date = issuerEvent[field];
        if (isDate(date) && date === event.date) {
          addMatch(matches, {
            sourceRegistry: "issuer_events",
            eventId: issuerEvent.id,
            eventType: issuerEvent.type || null,
            relation: field === "studyDate" ? "issuer_event_study_date_match_context_only" : "issuer_announcement_date_match_context_only",
            matchedDate: date,
            dateField: field,
            evidenceUrl: issuerEvent.primaryEvidenceUrl || null
          });
        }
      }
    }

    for (const window of exclusionRows) {
      if (window.ticker !== event.ticker ||
          !intervalOverlaps(event.previousDate, event.date, window.from, window.to)) continue;
      const quarantineClassifications = new Set([
        "reported_final_delisting",
        "inactive_market_mandatory_delisting_process",
        "special_trading_mechanism_review"
      ]);
      const isRegimeQuarantine = quarantineClassifications.has(window.classification);
      const quarantineRelation = window.classification === "reported_final_delisting"
        ? "post_delisting_bar_interval_overlaps_persistent_otc_quarantine_not_event_context"
        : window.classification === "inactive_market_mandatory_delisting_process"
          ? "inactive_market_delisting_regime_overlap_not_event_context"
          : "special_trading_mechanism_regime_overlap_not_event_context";
      addMatch(isRegimeQuarantine ? regimeQuarantineOverlaps : matches, {
        sourceRegistry: "research_exclusion_windows",
        eventId: window.id,
        eventType: window.classification || null,
        relation: isRegimeQuarantine
          ? quarantineRelation
          : "price_transition_interval_overlaps_registered_research_window_context_only",
        windowFrom: window.from,
        windowTo: window.to,
        evidenceQuality: window.sourceQuality || null,
        primarySourceVerified: window.primarySourceVerified === true,
        evidenceUrl: window.source || window.primarySource || null
      });
    }

    const sortMatches = list => {
      list.sort((a, b) =>
        a.sourceRegistry.localeCompare(b.sourceRegistry) ||
        a.eventId.localeCompare(b.eventId) ||
        a.relation.localeCompare(b.relation)
      );
      for (const match of list) delete match._key;
    };
    sortMatches(matches);
    sortMatches(regimeQuarantineOverlaps);
    const hasContext = matches.length > 0;
    const hasHardRegimeQuarantine = regimeQuarantineOverlaps.length > 0;
    if (hasContext) totals.transitionsWithContext++;
    else totals.transitionsWithoutRegisteredContext++;
    if (hasHardRegimeQuarantine) totals.transitionsWithHardRegimeQuarantine++;
    if (hasContext || hasHardRegimeQuarantine) totals.transitionsWithAnyRegisteredDisposition++;
    else totals.transitionsWithoutRegisteredDisposition++;
    totals.totalContextLinks += matches.length;
    totals.totalRegimeQuarantineLinks += regimeQuarantineOverlaps.length;
    totals.corporateActionEffectiveDateMatches += matches.filter(m =>
      m.sourceRegistry === "corporate_actions" && m.relation === "effective_price_basis_date_match").length;
    totals.corporateActionSupportingDateMatches += matches.filter(m =>
      m.sourceRegistry === "corporate_actions" && m.relation === "supporting_corporate_action_date_match_not_price_effective_date").length;
    totals.issuerEventDateMatches += matches.filter(m => m.sourceRegistry === "issuer_events").length;
    totals.exclusionWindowOverlaps += matches.filter(m => m.sourceRegistry === "research_exclusion_windows").length +
      regimeQuarantineOverlaps.length;
    totals.transientExclusionWindowOverlaps += matches.filter(m => m.sourceRegistry === "research_exclusion_windows").length;
    totals.persistentDelistingQuarantineOverlaps += regimeQuarantineOverlaps.filter(m => m.eventType === "reported_final_delisting").length;
    totals.inactiveMarketQuarantineOverlaps += regimeQuarantineOverlaps.filter(m => m.eventType === "inactive_market_mandatory_delisting_process").length;
    totals.specialTradingRegimeQuarantineOverlaps += regimeQuarantineOverlaps.filter(m => m.eventType === "special_trading_mechanism_review").length;
    totals.hardRegimeQuarantineOverlaps += regimeQuarantineOverlaps.length;

    rows.push({
      id: event.id,
      ticker: event.ticker,
      previousDate: event.previousDate,
      date: event.date,
      flags: event.flags || [],
      absoluteCloseMovePct: event.absoluteCloseMovePct ?? null,
      intradayRangePct: event.intradayRangePct ?? null,
      missingSessions: event.missingSessions ?? null,
      corporateActionStatus: event.corporateActionStatus || "unverified",
      disposition: event.disposition || "quarantine_from_validated_performance_until_primary_source_reconciliation",
      contextMatchCount: matches.length,
      contextMatches: matches,
      regimeQuarantineOverlapCount: regimeQuarantineOverlaps.length,
      regimeQuarantineOverlaps
    });
  }

  rows.sort((a, b) =>
    (b.absoluteCloseMovePct || 0) - (a.absoluteCloseMovePct || 0) ||
    (b.missingSessions || 0) - (a.missingSessions || 0) ||
    a.ticker.localeCompare(b.ticker)
  );
  const unmatchedPriority = rows.filter(row => row.contextMatchCount === 0 && row.regimeQuarantineOverlapCount === 0).slice(0, 100);
  return {
    schemaVersion: 1,
    status: "research_price_event_context_crosswalk_not_causal_or_adjustment_evidence",
    asof: ledger?.asof || null,
    sourceStatuses: {
      priceDiscontinuityLedger: ledger?.status || "missing_status",
      corporateActions: corporateActions?.status || "missing_status",
      issuerEvents: issuerEvents?.status || "missing_status",
      researchExclusions: exclusions?.status || "missing_status"
    },
    policy: {
      contextOnly: true,
      eventMatchDoesNotProvePriceCause: true,
      eventWindowDoesNotProveCorporateAction: true,
      hardRegimeQuarantineIsNotEventContext: true,
      noAutomaticPriceAdjustment: true,
      noPerformanceAdmission: true,
      unmatchedTransitionsRemainQuarantined: true
    },
    totals,
    unmatchedPriority,
    events: rows
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (key, fallback) => {
    const index = args.indexOf(key);
    return index >= 0 ? args[index + 1] : fallback;
  };
  const ledgerPath = resolve(value("--ledger", "/tmp/price-discontinuity-audit.json"));
  const corporateActionsPath = resolve(value("--corporate-actions", "data/reference/corporate-actions-register.json"));
  const issuerEventsPath = resolve(value("--issuer-events", "data/reference/issuer-events-register.json"));
  const exclusionsPath = resolve(value("--exclusions", "data/reference/research-exclusion-events.json"));
  const outputPath = resolve(value("--out", "/tmp/price-event-context-crosswalk.json"));
  const [ledger, corporateActions, issuerEvents, exclusions] = await Promise.all([
    readFile(ledgerPath, "utf8").then(JSON.parse),
    readFile(corporateActionsPath, "utf8").then(JSON.parse),
    readFile(issuerEventsPath, "utf8").then(JSON.parse),
    readFile(exclusionsPath, "utf8").then(JSON.parse)
  ]);
  const report = buildPriceEventContextCrosswalk(ledger, corporateActions, issuerEvents, exclusions);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ outputPath, asof: report.asof, totals: report.totals, policy: report.policy }, null, 2));
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
