import { readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isValidSourceVerificationRecord } from "./verify-source-document.mjs";
import { reverifyTemporalIdentityEvidenceReport } from "./verify-temporal-identity-evidence.mjs";
import { isValidEgyptianIsin } from "./reconcile-ticker-identities.mjs";
import { resolveInstrumentIdentity } from "./validate-temporal-instrument-identity.mjs";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const finite = value => typeof value === "number" && Number.isFinite(value);
const round = (value, places = 4) => finite(value) ? Number(value.toFixed(places)) : null;
const sorted = values => [...values].sort((a, b) => a - b);
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const median = values => {
  if (!values.length) return null;
  const valuesSorted = sorted(values);
  const middle = Math.floor(valuesSorted.length / 2);
  return valuesSorted.length % 2 ? valuesSorted[middle] : (valuesSorted[middle - 1] + valuesSorted[middle]) / 2;
};
const sampleVolatility = values => {
  if (values.length < 2) return null;
  const average = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
};
const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
};

const EVENT_DATE_FIELDS = {
  cash_dividend: ["exDividendDate", "priceAdjustmentDate"],
  extraordinary_cash_dividend: ["exDividendDate", "priceAdjustmentDate"],
  stock_dividend: ["exDividendDate", "priceAdjustmentDate"],
  rights_issue: ["exRightDate"],
  stock_split: ["splitEffectiveDate"],
  reverse_stock_split: ["splitEffectiveDate"],
  capital_increase_unclassified: ["listingAndTradingEffectiveDate"],
  capital_decrease: ["capitalDecreaseEffectiveDate"],
  demerger: ["demergerEffectiveDate"],
  rebranding: ["rebrandingEffectiveDate"],
  symbol_change: ["symbolChangeEffectiveDate"]
};

export function resolveEventDate(event) {
  if (validDate(event?.studyDate)) return { date: event.studyDate, field: "studyDate" };
  const fields = EVENT_DATE_FIELDS[event?.type] || [];
  for (const field of fields) {
    if (validDate(event?.terms?.[field])) return { date: event.terms[field], field: `terms.${field}` };
  }
  return { date: null, field: null };
}

function normalizeTicker(index, document) {
  const dates = index?.dates || [];
  const keys = ["i", "h", "l", "c", "v"];
  const lengths = keys.map(key => Array.isArray(document?.[key]) ? document[key].length : -1);
  if (lengths.some(length => length < 0) || new Set(lengths).size !== 1) {
    return { valid: false, reason: "array_length_mismatch", bars: [] };
  }
  const bars = [];
  let previousIndex = -1;
  for (let row = 0; row < lengths[0]; row++) {
    const indexValue = document.i[row];
    if (!Number.isInteger(indexValue) || indexValue < 0 || indexValue >= dates.length || indexValue <= previousIndex) {
      return { valid: false, reason: "invalid_or_nonchronological_index", bars: [] };
    }
    previousIndex = indexValue;
    const bar = {
      date: dates[indexValue],
      high: document.h[row],
      low: document.l[row],
      close: document.c[row],
      volume: document.v[row]
    };
    if (!validDate(bar.date) || ![bar.high, bar.low, bar.close].every(finite) ||
      bar.high <= 0 || bar.low <= 0 || bar.close <= 0 || bar.high < bar.low ||
      bar.close < bar.low || bar.close > bar.high ||
      !(bar.volume === null || bar.volume === undefined || (finite(bar.volume) && bar.volume >= 0))) {
      return { valid: false, reason: "invalid_ohlcv_bar", bars: [] };
    }
    bars.push(bar);
  }
  return { valid: true, bars };
}

function normalizeBenchmark(document) {
  const sessions = Array.isArray(document?.sessions) ? document.sessions : [];
  const map = new Map();
  let previousDate = "";
  for (const session of sessions) {
    if (!validDate(session?.d) || session.d <= previousDate || !finite(session?.c) || session.c <= 0) {
      return { valid: false, reason: "invalid_or_nonchronological_benchmark", map: new Map() };
    }
    previousDate = session.d;
    map.set(session.d, session.c);
  }
  return { valid: sessions.length > 0, reason: sessions.length ? null : "empty_benchmark", map };
}

function overlaps(start, end, event) {
  return validDate(event?.from) && validDate(event?.to) && start <= event.to && end >= event.from;
}

function eventTicker(event) {
  return event?.ticker || event?.instrument?.ticker || null;
}

function eventIsin(event) {
  const value = event?.isin || event?.instrument?.isin || event?.canonicalInstrumentId || event?.instrument?.canonicalInstrumentId;
  return isValidEgyptianIsin(value) ? value.trim().toUpperCase() : null;
}

// Prefer stable security identity over a reusable symbol. If either side lacks
// an ISIN, retain ticker-based matching conservatively rather than assuming
// that a symbol change or incomplete record proves two different securities.
function sameEventInstrument(left, right, resolvedIdentities = new Map()) {
  const leftIdentity = resolvedIdentities.get(left?.id);
  const rightIdentity = resolvedIdentities.get(right?.id);
  if (leftIdentity && rightIdentity) {
    return {
      matches: leftIdentity.canonicalInstrumentId === rightIdentity.canonicalInstrumentId,
      basis: leftIdentity.canonicalInstrumentId === rightIdentity.canonicalInstrumentId ? "byte_verified_bitemporal_identity" : "different_verified_instruments",
      leftIsin: leftIdentity.isin, rightIsin: rightIdentity.isin
    };
  }
  const leftTicker = eventTicker(left), rightTicker = eventTicker(right);
  return {
    matches: !!leftTicker && leftTicker === rightTicker,
    basis: leftTicker && leftTicker === rightTicker ? "ticker_fallback_identity_unverified" : "identity_unresolved_no_safe_match",
    leftIsin: eventIsin(left), rightIsin: eventIsin(right)
  };
}

function eventConfounders(event, start, end, exclusions, registeredEvents, sessionDates, resolvedIdentities = new Map()) {
  const registeredIds = new Set((registeredEvents || []).map(candidate => candidate?.id).filter(Boolean));
  const quarantines = (exclusions?.events || []).filter(candidate =>
    sameEventInstrument(event, candidate, resolvedIdentities).matches &&
    candidate?.eventId !== event?.id &&
    candidate?.id !== event?.id &&
    !(candidate?.eventId && registeredIds.has(candidate.eventId)) &&
    overlaps(start, end, candidate)
  ).map(candidate => {
    const identity = sameEventInstrument(event, candidate, resolvedIdentities);
    return {
      id: candidate.id || null,
      classification: candidate.classification || "unclassified",
      from: candidate.from,
      to: candidate.to,
      identityMatchBasis: identity.basis,
      matchedIsin: identity.leftIsin && identity.leftIsin === identity.rightIsin ? identity.leftIsin : null,
      source: "research_exclusion_register"
    };
  });
  const overlappingEvents = (registeredEvents || []).filter(candidate => {
    if (candidate === event || (candidate?.id && candidate.id === event?.id)) return false;
    if (!sameEventInstrument(event, candidate, resolvedIdentities).matches) return false;
    const candidateDate = resolveEventDate(candidate).date;
    if (!validDate(candidateDate)) return false;
    const candidatePosition = sessionDates.indexOf(candidateDate);
    if (candidatePosition < 0) return false;
    const candidateStart = sessionDates[Math.max(0, candidatePosition - 20)];
    const candidateEnd = sessionDates[Math.min(sessionDates.length - 1, candidatePosition + 20)];
    return candidateStart <= end && candidateEnd >= start;
  }).map(candidate => {
    const candidateDate = resolveEventDate(candidate).date;
    const candidatePosition = sessionDates.indexOf(candidateDate);
    const identity = sameEventInstrument(event, candidate, resolvedIdentities);
    return {
      id: candidate.id || null,
      classification: "overlapping_registered_issuer_event_window",
      eventDate: candidateDate,
      windowFrom: sessionDates[Math.max(0, candidatePosition - 20)],
      windowTo: sessionDates[Math.min(sessionDates.length - 1, candidatePosition + 20)],
      identityMatchBasis: identity.basis,
      matchedIsin: identity.leftIsin && identity.leftIsin === identity.rightIsin ? identity.leftIsin : null,
      source: "issuer_event_register"
    };
  });
  const adjustmentStatus = event?.adjustmentStatus || event?.terms?.adjustmentStatus || "";
  const unresolvedPriceBasis = typeof adjustmentStatus === "string" &&
    /(pending|unclassified|research_only|unverified)/i.test(adjustmentStatus);
  const priceBasisConfounder = unresolvedPriceBasis ? [{
    id: event.id || null,
    classification: "unresolved_corporate_action_price_basis",
    adjustmentStatus,
    source: "corporate_action_register"
  }] : [];
  const hasSourceVerification = event?.primarySourceVerified !== false &&
    isValidSourceVerificationRecord(event?.sourceVerification, event?.primaryEvidenceUrl || event?.sourceUrl || event?.eventEvidenceUrl);
  const sourceVerificationConfounder = !hasSourceVerification ? [{
    id: event.id || null,
    classification: "primary_source_byte_verification_missing_or_invalid",
    evidenceQuality: event?.primaryEvidenceQuality || "not_recorded",
    source: "issuer_event_register"
  }] : [];
  return [...quarantines, ...overlappingEvents, ...priceBasisConfounder, ...sourceVerificationConfounder];
}

function summarizePostDebutWindow(offset, eventPosition, dates, stockBars, benchmark) {
  const endPosition = eventPosition + offset;
  if (endPosition >= dates.length) return { offsetSessionsAfterDebut: offset, available: false, reason: "benchmark_window_out_of_range" };
  const baseDate = dates[eventPosition];
  const endDate = dates[endPosition];
  const stockBase = stockBars.get(baseDate);
  const stockEnd = stockBars.get(endDate);
  const marketBase = benchmark.get(baseDate);
  const marketEnd = benchmark.get(endDate);
  if (!stockBase || !stockEnd) return { offsetSessionsAfterDebut: offset, from: baseDate, to: endDate, available: false, reason: "missing_exact_ticker_session" };
  if (!finite(marketBase) || !finite(marketEnd)) return { offsetSessionsAfterDebut: offset, from: baseDate, to: endDate, available: false, reason: "missing_exact_benchmark_session" };
  const stockReturnPct = (stockEnd.close / stockBase.close - 1) * 100;
  const marketReturnPct = (marketEnd / marketBase - 1) * 100;
  return {
    offsetSessionsAfterDebut: offset,
    from: baseDate,
    to: endDate,
    available: true,
    stockReturnPct: round(stockReturnPct),
    egx30PriceReturnPct: round(marketReturnPct),
    marketAdjustedReturnPct: round(stockReturnPct - marketReturnPct)
  };
}

function summarizeWindow(event, offset, eventPosition, dates, stockBars, benchmark) {
  const endPosition = eventPosition + offset;
  const basePosition = offset < 0 ? eventPosition + offset : eventPosition - 1;
  const effectiveEndPosition = offset < 0 ? eventPosition - 1 : endPosition;
  if (basePosition < 0 || effectiveEndPosition < 0 || effectiveEndPosition >= dates.length) {
    return { offsetSessions: offset, available: false, reason: "benchmark_window_out_of_range" };
  }
  const baseDate = dates[basePosition];
  const endDate = dates[effectiveEndPosition];
  const stockBase = stockBars.get(baseDate);
  const stockEnd = stockBars.get(endDate);
  const marketBase = benchmark.get(baseDate);
  const marketEnd = benchmark.get(endDate);
  if (!stockBase || !stockEnd) {
    return { offsetSessions: offset, from: baseDate, to: endDate, available: false, reason: "missing_exact_ticker_session" };
  }
  if (!finite(marketBase) || !finite(marketEnd)) {
    return { offsetSessions: offset, from: baseDate, to: endDate, available: false, reason: "missing_exact_benchmark_session" };
  }
  const stockReturnPct = (stockEnd.close / stockBase.close - 1) * 100;
  const marketReturnPct = (marketEnd / marketBase - 1) * 100;
  return {
    offsetSessions: offset,
    from: baseDate,
    to: endDate,
    available: true,
    stockReturnPct: round(stockReturnPct),
    egx30PriceReturnPct: round(marketReturnPct),
    marketAdjustedReturnPct: round(stockReturnPct - marketReturnPct)
  };
}

function eventVolatility(eventPosition, dates, stockBars, direction, window = 20) {
  const returns = [];
  for (let step = 1; step <= window; step++) {
    const endPosition = direction === "pre" ? eventPosition - step : eventPosition + step;
    const basePosition = endPosition - 1;
    if (basePosition < 0 || endPosition >= dates.length) continue;
    const base = stockBars.get(dates[basePosition]);
    const end = stockBars.get(dates[endPosition]);
    if (!base || !end) continue;
    returns.push((end.close / base.close - 1) * 100);
  }
  return { observations: returns.length, dailyReturnStdDevPct: returns.length >= 15 ? round(sampleVolatility(returns), 5) : null };
}

function analyzeEvent(event, index, benchmark, documents, exclusions, registeredEvents, identityAssessment, resolvedIdentities) {
  const resolved = resolveEventDate(event);
  const base = {
    id: event?.id || null,
    ticker: eventTicker(event),
    isin: eventIsin(event),
    identityBasis: identityAssessment?.status || (eventIsin(event) ? "checksum_valid_isin_candidate_unverified" : eventTicker(event) ? "ticker_fallback_identity_unverified" : "identity_unavailable"),
    identityResolution: identityAssessment || null,
    issuerName: event?.issuerName || event?.instrument?.name || null,
    type: event?.type || "unclassified",
    announcementDate: event?.announcementDate || null,
    eventDate: resolved.date,
    eventDateField: resolved.field,
    eventDateSemantics: event?.studyDateSemantics || event?.dateSemantics || null,
    adjustmentStatus: event?.adjustmentStatus || null,
    referencePrice: event?.referencePrice || null,
    announcementTiming: event?.announcementTiming || "unknown",
    sourceUrl: event?.primaryEvidenceUrl || event?.sourceUrl || event?.eventEvidenceUrl || null,
    tickerEvidenceUrl: event?.tickerEvidenceUrl || null,
    evidenceQuality: event?.primaryEvidenceQuality || event?.eventEvidenceQuality || "not_recorded",
    primarySourceVerified: event?.primarySourceVerified ?? null,
    eventTerms: event?.eventTerms || event?.terms || null
  };
  if (!base.ticker) return { ...base, status: "unavailable", reason: "missing_ticker" };
  if (!resolved.date) return { ...base, status: "unavailable", reason: "no_explicit_event_date_no_reported_date_fallback" };
  const eventPosition = index.dates.indexOf(resolved.date);
  if (eventPosition < 0) return { ...base, status: "unavailable", reason: "event_date_not_in_exchange_session_calendar" };
  if (!benchmark.has(resolved.date)) return { ...base, status: "unavailable", reason: "event_date_not_in_benchmark_series" };
  const tickerDocument = documents[base.ticker];
  if (!tickerDocument) return { ...base, status: "unavailable", reason: "missing_ticker_history" };
  const normalized = normalizeTicker(index, tickerDocument);
  if (!normalized.valid) return { ...base, status: "unavailable", reason: normalized.reason };
  const stockBars = new Map(normalized.bars.map(bar => [bar.date, bar]));
  if (!stockBars.has(resolved.date)) return { ...base, status: "unavailable", reason: "missing_exact_ticker_event_session" };
  const startDate = index.dates[Math.max(0, eventPosition - 20)];
  const endDate = index.dates[Math.min(index.dates.length - 1, eventPosition + 20)];
  const confounders = eventConfounders(event, startDate, endDate, exclusions, registeredEvents, index.dates, resolvedIdentities);
  if (identityAssessment && identityAssessment.eligible !== true) confounders.push({ id: event.id || null, classification: "temporal_instrument_identity_not_byte_verified", identityStatus: identityAssessment.status, reason: identityAssessment.reason || null, source: "temporal_instrument_identity_ledger" });
  const eventBar = stockBars.get(resolved.date);
  const referencePrice = event?.referencePrice;
  const hasReferencePrice = finite(referencePrice?.value) && referencePrice.value > 0;
  const hasTickerBaseline = eventPosition > 0 && stockBars.has(index.dates[eventPosition - 1]);
  const hasBenchmarkBaseline = eventPosition > 0 && benchmark.has(index.dates[eventPosition - 1]);
  if (!hasTickerBaseline || !hasBenchmarkBaseline) {
    if (hasReferencePrice) {
      return {
        ...base,
        status: confounders.length ? "reference_price_only_quarantined" : "reference_price_only",
        confounders,
        debutClose: round(eventBar.close),
        debutCloseVsReferencePricePct: round((eventBar.close / referencePrice.value - 1) * 100),
        postDebutWindows: [1, 5, 20].map(offset =>
          summarizePostDebutWindow(offset, eventPosition, index.dates, stockBars, benchmark)
        ),
        interpretationLimit: "IPO/reference-price performance is not a market-adjusted pre-event close-to-close return and is excluded from event-type aggregates."
      };
    }
    return {
      ...base,
      status: "unavailable",
      reason: !hasTickerBaseline ? "missing_exact_ticker_pre_event_baseline" : "missing_exact_benchmark_pre_event_baseline"
    };
  }
  const windows = [-20, -5, -1, 0, 1, 5, 20].map(offset =>
    summarizeWindow(event, offset, eventPosition, index.dates, stockBars, benchmark)
  );
  const priorVolumes = [];
  for (let position = eventPosition - 20; position < eventPosition; position++) {
    const bar = stockBars.get(index.dates[position]);
    if (bar && finite(bar.volume) && bar.volume > 0) priorVolumes.push(bar.volume);
  }
  const volumeMedian = median(priorVolumes);
  const preVolatility = eventVolatility(eventPosition, index.dates, stockBars, "pre");
  const postVolatility = eventVolatility(eventPosition, index.dates, stockBars, "post");
  return {
    ...base,
    status: confounders.length ? "quarantined_confounded_window" : "descriptive_only",
    confounders,
    windows,
    eventSessionVolume: finite(eventBar?.volume) ? eventBar.volume : null,
    prior20SessionMedianVolume: round(volumeMedian, 2),
    eventVolumeVsPriorMedian: finite(eventBar?.volume) && volumeMedian > 0 ? round(eventBar.volume / volumeMedian, 4) : null,
    preEvent20SessionVolatility: preVolatility,
    postEvent20SessionVolatility: postVolatility,
    postToPreVolatilityRatio: finite(preVolatility.dailyReturnStdDevPct) && preVolatility.dailyReturnStdDevPct > 0 &&
      finite(postVolatility.dailyReturnStdDevPct) ? round(postVolatility.dailyReturnStdDevPct / preVolatility.dailyReturnStdDevPct, 4) : null
  };
}

function aggregateByType(events) {
  const groups = new Map();
  for (const event of events) {
    if (event.status !== "descriptive_only") continue;
    if (!groups.has(event.type)) groups.set(event.type, []);
    groups.get(event.type).push(event);
  }
  return [...groups.entries()].map(([type, items]) => ({
    type,
    eventCount: items.length,
    independentTickers: new Set(items.map(item => item.ticker)).size,
    inferenceStatus: "not_run_descriptive_summary_only",
    windows: [-20, -5, -1, 0, 1, 5, 20].map(offset => {
      const values = items.map(item => item.windows.find(window => window.offsetSessions === offset))
        .filter(window => window?.available && finite(window.marketAdjustedReturnPct))
        .map(window => window.marketAdjustedReturnPct);
      return {
        offsetSessions: offset,
        observations: values.length,
        meanMarketAdjustedReturnPct: round(mean(values)),
        medianMarketAdjustedReturnPct: round(median(values)),
        positiveRatePct: values.length ? round(100 * values.filter(value => value > 0).length / values.length, 2) : null
      };
    })
  }));
}

export function buildIssuerEventStudy(index, benchmarkDocument, documents, register, exclusions = {}, identityControls = null) {
  const benchmark = normalizeBenchmark(benchmarkDocument);
  if (!Array.isArray(index?.dates) || !benchmark.valid) {
    return { schemaVersion: 1, status: "unavailable", reason: benchmark.reason || "missing_session_calendar", events: [] };
  }
  const registeredEvents = register?.events || [];
  const resolvedIdentities = new Map();
  const identityAssessments = new Map();
  if (identityControls) {
    for (const event of registeredEvents) {
      const ticker = eventTicker(event);
      const eventDate = resolveEventDate(event).date;
      const decisionAt = event?.identityDecisionAt;
      if (!ticker || !eventDate || !decisionAt) {
        identityAssessments.set(event?.id, { status: "IDENTITY_DECISION_TIME_OR_EVENT_KEY_MISSING", eligible: false, reason: "A ticker, explicit event session and explicit timezone-aware identityDecisionAt are required; build time is never substituted." });
        continue;
      }
      let resolution;
      try {
        resolution = resolveInstrumentIdentity(identityControls.ledger, { reutersCode: ticker, sessionDate: eventDate, decisionAt });
      } catch (error) {
        identityAssessments.set(event?.id, { status: "IDENTITY_LEDGER_INVALID", eligible: false, reason: error.message });
        continue;
      }
      const verifiedRecord = (identityControls.verification?.records || []).find(item =>
        item.record_id === resolution.identity_record_id && item.verified === true &&
        typeof item.sha256 === "string" && item.sha256.toLowerCase() === resolution.evidence?.capture_sha256?.toLowerCase() &&
        typeof item.source_document_path === "string" && item.source_document_path.length > 0 &&
        item.source_url === resolution.evidence?.source_url
      );
      const eventIsinCandidate = eventIsin(event);
      const eventIsinConflict = !!eventIsinCandidate && resolution.isin !== eventIsinCandidate;
      const eligible = resolution.status === "IDENTITY_RESOLVED_BYTE_VERIFICATION_REQUIRED" && resolution.identityResolved === true && !!verifiedRecord && !eventIsinConflict;
      const assessment = {
        status: eligible ? "IDENTITY_RESOLVED_AND_RETAINED_BYTES_VERIFIED" : eventIsinConflict ? "IDENTITY_EVENT_ISIN_CONFLICT" : resolution.status === "IDENTITY_RESOLVED_BYTE_VERIFICATION_REQUIRED" ? "IDENTITY_EVIDENCE_BYTES_NOT_VERIFIED" : resolution.status,
        eligible,
        identityRecordId: resolution.identity_record_id || null,
        eventIsinCandidate,
        eventIsinConflict,
        canonicalInstrumentId: eligible ? resolution.canonical_instrument_id : null,
        isin: eligible ? resolution.isin : null,
        reason: eligible ? null : eventIsinConflict ? "Event-supplied checksum-valid ISIN conflicts with the official bitemporal identity record." : verifiedRecord ? resolution.reason : "A matching successful retained-original-byte verification record is required."
      };
      identityAssessments.set(event?.id, assessment);
      if (eligible) resolvedIdentities.set(event.id, { canonicalInstrumentId: resolution.canonical_instrument_id, isin: resolution.isin });
    }
  }
  const results = registeredEvents.map(event =>
    analyzeEvent(event, index, benchmark.map, documents || {}, exclusions, registeredEvents, identityAssessments.get(event?.id) || null, resolvedIdentities)
  );
  const analyzable = results.filter(event => event.status === "descriptive_only");
  return {
    schemaVersion: 1,
    status: "descriptive_issuer_event_study_not_predictive",
    asOf: index.asof || null,
    benchmark: {
      symbol: benchmarkDocument.symbol || "EGX30",
      basis: "price_index_close_to_close",
      dividendsIncluded: false,
      limitation: "Market-adjusted returns subtract EGX30 price-index returns; this is not a total-return benchmark."
    },
    protocol: {
      eventDates: "Only explicit studyDate or event-type-specific effective/ex-date fields are used; reportedDate is never used as a fallback.",
      windows: [-20, -5, -1, 0, 1, 5, 20],
      returnDefinition: "For offsets -20/-5, cumulative close-to-close return from that offset session to event-session -1; offset -1 is the zero baseline; offsets 0/+1/+5/+20 run from event-session -1 to the exact offset session. No forward-fill or nearest-session substitution.",
      marketAdjustment: "Ticker close-to-close return minus EGX30 price-index close-to-close return.",
      timing: "Unknown announcement timing is preserved; event-session response must not be interpreted as a post-announcement reaction when timing is unknown.",
      confounders: "Research exclusions and registered issuer-event +/-20-session windows are matched by Egyptian ISIN when both records provide one; if either ISIN is missing, same-ticker matching is retained conservatively and labelled as identity-unverified. Different ISINs are never conflated merely because a ticker was reused.",
      inference: "No p-values, confidence intervals, event-category rankings or predictive claims are generated; current register is too small and selectively curated.",
      ipoReferencePrice: "If no pre-event ticker close exists, a verified IPO/block-trade reference price may be compared with debut close; this is not market-adjusted and is kept separate from close-to-close event aggregates.",
      identityResolution: identityControls ? "requires explicit event.identityDecisionAt, effective-date match and matching retained-original-byte verification; no build-time timestamp fallback" : "not supplied; ISIN checksums are candidates only and never establish historical identity",
      productionEligibility: "always false"
    },
    audit: {
      eventsRegistered: results.length,
      eventsWithExplicitDates: results.filter(event => event.eventDate).length,
      analyzableEvents: analyzable.length,
      identityResolvedAndByteVerifiedEvents: results.filter(event => event.identityBasis === "IDENTITY_RESOLVED_AND_RETAINED_BYTES_VERIFIED").length,
      identityUnverifiedOrUnresolvedEvents: results.filter(event => event.identityBasis !== "IDENTITY_RESOLVED_AND_RETAINED_BYTES_VERIFIED").length,
      identityEventIsinConflicts: results.filter(event => event.identityBasis === "IDENTITY_EVENT_ISIN_CONFLICT").length,
      temporalIdentityQuarantines: results.filter(event => event.confounders?.some(confounder => confounder.classification === "temporal_instrument_identity_not_byte_verified")).length,
      referencePriceOnlyEvents: results.filter(event =>
        event.status === "reference_price_only" || event.status === "reference_price_only_quarantined"
      ).length,
      unavailableEvents: results.filter(event => event.status === "unavailable").length,
      quarantinedEvents: results.filter(event =>
        event.status === "quarantined_confounded_window" || event.status === "reference_price_only_quarantined"
      ).length,
      referencePriceOnlyQuarantinedEvents: results.filter(event => event.status === "reference_price_only_quarantined").length,
      unresolvedPriceBasisEvents: results.filter(event =>
        event.confounders?.some(confounder => confounder.classification === "unresolved_corporate_action_price_basis")
      ).length,
      overlappingRegisteredEventWindows: results.filter(event =>
        event.confounders?.some(confounder => confounder.classification === "overlapping_registered_issuer_event_window")
      ).length,
      eventTypes: [...new Set(results.map(event => event.type))].sort(),
      unavailableReasons: Object.fromEntries([...new Set(
        results.filter(event => event.status === "unavailable").map(event => event.reason)
      )].sort().map(reason => [reason, results.filter(event => event.reason === reason).length]))
    },
    aggregates: aggregateByType(results),
    events: results,
    limitations: [
      "The event register is manually curated and incomplete; it is not a complete census of EGX issuer announcements.",
      "Current event coverage is concentrated in corporate actions; mergers, acquisitions, tender offers, IPOs, earnings releases, major contracts and management changes require separately sourced records.",
      "Event timing and exact effective dates may be unknown. Reported monthly-report dates are not treated as announcement or ex-dates.",
      "The EGX30 price index is not a total-return benchmark and does not remove sector-specific or size effects.",
      "The historical ticker universe may contain survivorship and identity bias; ticker histories and price-adjustment bases are not fully certified.",
      "Daily OHLCV cannot identify intraday announcement timing, execution prices or causal effects.",
      "IPO debut close versus offer/block-trade reference price is not a market-adjusted close-to-close return; post-debut windows are reported separately and are excluded from event-type aggregates.",
      "Results are descriptive research diagnostics only; no trading signal, factor promotion or production eligibility is created."
    ]
  };
}

async function main() {
  await assertHistoricalResearchProcessingAllowed();
  const args = process.argv.slice(2);
  const value = name => {
    const position = args.indexOf(name);
    return position >= 0 ? args[position + 1] : null;
  };
  const inputDir = resolve(value("--input-dir") || "legacy-data");
  const registerPath = resolve(value("--events") || "data/reference/corporate-actions-register.json");
  const exclusionsPath = resolve(value("--exclusions") || "data/reference/research-exclusion-events.json");
  const additionalEventsPath = value("--additional-events") ? resolve(value("--additional-events")) : null;
  const benchmarkPath = resolve(value("--benchmark") || join(inputDir, "index_series.json"));
  const outPath = resolve(value("--out") || "/tmp/issuer-event-study.json");
  const identityLedgerPath = resolve(value("--identity-ledger") || "data/reference/temporal-instrument-identity-ledger.template.json");
  const identityVerificationPath = value("--identity-verification") ? resolve(value("--identity-verification")) : null;
  const [index, register, exclusions, benchmark, additionalEvents, identityLedger, identityVerification] = await Promise.all([
    readFile(join(inputDir, "chart-data-index.json"), "utf8").then(JSON.parse),
    readFile(registerPath, "utf8").then(JSON.parse),
    readFile(exclusionsPath, "utf8").then(JSON.parse),
    readFile(benchmarkPath, "utf8").then(JSON.parse),
    additionalEventsPath ? readFile(additionalEventsPath, "utf8").then(JSON.parse) : Promise.resolve({ events: [] }),
    readFile(identityLedgerPath, "utf8").then(JSON.parse),
    identityVerificationPath ? readFile(identityVerificationPath, "utf8").then(JSON.parse) : Promise.resolve({ records: [] })
  ]);
  const verifiedIdentityEvidence = await reverifyTemporalIdentityEvidenceReport({
    ledger: identityLedger,
    verification: identityVerification,
    repositoryRoot: process.cwd()
  });
  const combinedRegister = {
    ...register,
    events: [...(register.events || []), ...(additionalEvents.events || [])]
  };
  const documents = {};
  for (const ticker of combinedRegister.events || []) {
    const symbol = ticker?.ticker || ticker?.instrument?.ticker;
    if (!symbol || documents[symbol]) continue;
    try {
      documents[symbol] = JSON.parse(await readFile(join(inputDir, "chart-data", `${symbol}.json`), "utf8"));
    } catch {}
  }
  const report = buildIssuerEventStudy(index, benchmark, documents, combinedRegister, exclusions, { ledger: identityLedger, verification: verifiedIdentityEvidence });
  await writeFile(outPath, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify({ status: report.status, audit: report.audit, output: outPath }, null, 2) + "\n");
}

const isDirectExecution = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectExecution) main().catch(error => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
