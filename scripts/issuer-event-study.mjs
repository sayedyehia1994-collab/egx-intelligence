import { readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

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
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const EVENT_DATE_FIELDS = {
  cash_dividend: ["exDividendDate", "priceAdjustmentDate"],
  stock_dividend: ["exDividendDate", "priceAdjustmentDate"],
  right_issue: ["exRightDate"],
  stock_split: ["splitEffectiveDate"],
  capital_increase_unclassified: ["listingAndTradingEffectiveDate", "effectiveDate"]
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

function eventConfounders(event, start, end, exclusions, registeredEvents, sessionDates) {
  const ticker = event?.ticker || event?.instrument?.ticker;
  const registeredIds = new Set((registeredEvents || []).map(candidate => candidate?.id).filter(Boolean));
  const quarantines = (exclusions?.events || []).filter(candidate =>
    candidate?.ticker === ticker &&
    candidate?.eventId !== event?.id &&
    candidate?.id !== event?.id &&
    !(candidate?.eventId && registeredIds.has(candidate.eventId)) &&
    overlaps(start, end, candidate)
  ).map(candidate => ({
    id: candidate.id || null,
    classification: candidate.classification || "unclassified",
    from: candidate.from,
    to: candidate.to,
    source: "research_exclusion_register"
  }));
  const overlappingEvents = (registeredEvents || []).filter(candidate => {
    if (candidate === event || (candidate?.id && candidate.id === event?.id)) return false;
    if ((candidate?.ticker || candidate?.instrument?.ticker) !== ticker) return false;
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
    return {
      id: candidate.id || null,
      classification: "overlapping_registered_issuer_event_window",
      eventDate: candidateDate,
      windowFrom: sessionDates[Math.max(0, candidatePosition - 20)],
      windowTo: sessionDates[Math.min(sessionDates.length - 1, candidatePosition + 20)],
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
  const sourceVerificationConfounder = event?.primarySourceVerified === false ? [{
    id: event.id || null,
    classification: "primary_source_not_directly_verified",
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

function analyzeEvent(event, index, benchmark, documents, exclusions, registeredEvents) {
  const resolved = resolveEventDate(event);
  const base = {
    id: event?.id || null,
    ticker: event?.ticker || event?.instrument?.ticker || null,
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
  const confounders = eventConfounders(event, startDate, endDate, exclusions, registeredEvents, index.dates);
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

export function buildIssuerEventStudy(index, benchmarkDocument, documents, register, exclusions = {}) {
  const benchmark = normalizeBenchmark(benchmarkDocument);
  if (!Array.isArray(index?.dates) || !benchmark.valid) {
    return { schemaVersion: 1, status: "unavailable", reason: benchmark.reason || "missing_session_calendar", events: [] };
  }
  const registeredEvents = register?.events || [];
  const results = registeredEvents.map(event =>
    analyzeEvent(event, index, benchmark.map, documents || {}, exclusions, registeredEvents)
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
      confounders: "Any same-ticker research-exclusion window or registered issuer-event +/-20-session window overlapping the current event window quarantines the event from clean descriptive aggregation.",
      inference: "No p-values, confidence intervals, event-category rankings or predictive claims are generated; current register is too small and selectively curated.",
      ipoReferencePrice: "If no pre-event ticker close exists, a verified IPO/block-trade reference price may be compared with debut close; this is not market-adjusted and is kept separate from close-to-close event aggregates.",
      productionEligibility: "always false"
    },
    audit: {
      eventsRegistered: results.length,
      eventsWithExplicitDates: results.filter(event => event.eventDate).length,
      analyzableEvents: analyzable.length,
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


export function buildIssuerEventFalsification(index, benchmarkDocument, documents, register, exclusions = {}) {
  const eventReport = buildIssuerEventStudy(index, benchmarkDocument, documents, register, exclusions);
  if (eventReport.status !== "descriptive_issuer_event_study_not_predictive") {
    return { schemaVersion: 1, status: "unavailable", reason: eventReport.reason || "issuer_event_study_unavailable", events: [] };
  }
  const benchmark = normalizeBenchmark(benchmarkDocument);
  const registeredEvents = register?.events || [];
  const placeboShifts = [-60, -45, 45, 60];
  const outcomeOffsets = [0, 1, 5, 20];
  const events = [];
  const skipped = [];
  for (const actual of eventReport.events.filter(item => item.status === "descriptive_only")) {
    const ticker = actual.ticker;
    const document = documents?.[ticker];
    if (!document) {
      skipped.push({ eventId: actual.id, reason: "missing_ticker_history" });
      continue;
    }
    const normalized = normalizeTicker(index, document);
    if (!normalized.valid) {
      skipped.push({ eventId: actual.id, reason: normalized.reason });
      continue;
    }
    const stockBars = new Map(normalized.bars.map(bar => [bar.date, bar]));
    const actualPosition = index.dates.indexOf(actual.eventDate);
    const controls = [];
    for (const shift of placeboShifts) {
      const placeboPosition = actualPosition + shift;
      if (placeboPosition < 1 || placeboPosition >= index.dates.length) {
        skipped.push({ eventId: actual.id, shiftSessions: shift, reason: "outside_exchange_calendar" });
        continue;
      }
      const placeboDate = index.dates[placeboPosition];
      if (placeboDate.slice(0, 4) !== actual.eventDate.slice(0, 4)) {
        skipped.push({ eventId: actual.id, shiftSessions: shift, placeboDate, reason: "cross_year_control_not_matched" });
        continue;
      }
      if (!stockBars.has(placeboDate)) {
        skipped.push({ eventId: actual.id, shiftSessions: shift, placeboDate, reason: "missing_exact_ticker_session" });
        continue;
      }
      if (!benchmark.map.has(placeboDate)) {
        skipped.push({ eventId: actual.id, shiftSessions: shift, placeboDate, reason: "missing_exact_benchmark_session" });
        continue;
      }
      const placeboEvent = {
        id: String(actual.id || "event") + "::date_shift_placebo::" + String(shift),
        ticker,
        studyDate: placeboDate,
        primarySourceVerified: true,
        primaryEvidenceQuality: "synthetic_date_shift_negative_control"
      };
      const startDate = index.dates[Math.max(0, placeboPosition - 20)];
      const endDate = index.dates[Math.min(index.dates.length - 1, placeboPosition + 20)];
      const confounders = eventConfounders(
        placeboEvent, startDate, endDate, exclusions, registeredEvents, index.dates
      );
      if (confounders.length) {
        skipped.push({
          eventId: actual.id,
          shiftSessions: shift,
          placeboDate,
          reason: "placebo_window_confounded",
          confounders
        });
        continue;
      }
      const windows = outcomeOffsets.map(offset =>
        summarizeWindow(placeboEvent, offset, placeboPosition, index.dates, stockBars, benchmark.map)
      );
      controls.push({
        shiftSessions: shift,
        placeboDate,
        windows
      });
    }
    const actualWindows = outcomeOffsets.map(offset => {
      const window = actual.windows.find(item => item.offsetSessions === offset);
      return {
        offsetSessions: offset,
        available: Boolean(window?.available),
        marketAdjustedReturnPct: window?.available ? window.marketAdjustedReturnPct : null
      };
    });
    const comparisons = outcomeOffsets.map(offset => {
      const actualWindow = actualWindows.find(item => item.offsetSessions === offset);
      const placeboValues = controls.map(control =>
        control.windows.find(item => item.offsetSessions === offset)
      ).filter(item => item?.available && finite(item.marketAdjustedReturnPct))
        .map(item => item.marketAdjustedReturnPct);
      const placeboMean = mean(placeboValues);
      const placeboMedian = median(placeboValues);
      const actualValue = actualWindow?.available ? actualWindow.marketAdjustedReturnPct : null;
      return {
        offsetSessions: offset,
        actualMarketAdjustedReturnPct: actualValue,
        placeboCount: placeboValues.length,
        placeboMeanMarketAdjustedReturnPct: round(placeboMean),
        placeboMedianMarketAdjustedReturnPct: round(placeboMedian),
        actualMinusPlaceboMeanPct: finite(actualValue) && finite(placeboMean) ? round(actualValue - placeboMean) : null,
        empiricalUpperTailFraction: finite(actualValue) && placeboValues.length
          ? round(placeboValues.filter(value => value >= actualValue).length / placeboValues.length, 4)
          : null,
        inferenceStatus: "descriptive_negative_control_not_a_p_value"
      };
    });
    events.push({
      eventId: actual.id,
      ticker,
      type: actual.type,
      eventDate: actual.eventDate,
      actualStatus: actual.status,
      controlsRequested: placeboShifts.length,
      controlsRetained: controls.length,
      comparisons
    });
  }
  const eligibleEvents = events.filter(event => event.controlsRetained >= 2);
  const aggregate = outcomeOffsets.map(offset => {
    const rows = eligibleEvents.map(event => event.comparisons.find(item => item.offsetSessions === offset))
      .filter(item => item.placeboCount >= 2 &&
        finite(item.actualMarketAdjustedReturnPct) &&
        finite(item.placeboMeanMarketAdjustedReturnPct));
    const actualValues = rows.map(item => item.actualMarketAdjustedReturnPct);
    const placeboValues = rows.map(item => item.placeboMeanMarketAdjustedReturnPct);
    return {
      offsetSessions: offset,
      eventCount: rows.length,
      meanActualMarketAdjustedReturnPct: round(mean(actualValues)),
      meanEventLevelPlaceboReturnPct: round(mean(placeboValues)),
      meanActualMinusPlaceboPct: rows.length ? round(mean(rows.map(item => item.actualMinusPlaceboMeanPct))) : null,
      inferenceStatus: "descriptive_only_no_p_value_or_causal_claim"
    };
  });
  return {
    schemaVersion: 1,
    status: "exploratory_issuer_event_date_shift_placebo_audit_not_inferential",
    asOf: index.asof || null,
    protocol: {
      controlOffsetsTickerSessions: placeboShifts,
      controlDateRule: "same ticker, exact traded session, same calendar year as the real event",
      controlWindow: "same -1 baseline and +0/+5/+20 market-adjusted close windows as the event study",
      confounders: "exclude date-shift controls whose +/-20-session window overlaps any registered same-ticker event or research-exclusion window",
      eligibleRealEvents: "only events admitted as descriptive_only by the existing source, date, price-basis and confounder gates",
      interpretation: "date-shifted negative controls diagnose background ticker-specific movement; they do not estimate causal effects or produce p-values"
    },
    audit: {
      registeredEvents: eventReport.audit.eventsRegistered,
      descriptiveEventsEligibleForControls: eventReport.audit.analyzableEvents,
      eventsWithAtLeastTwoControls: eligibleEvents.length,
      retainedPlaceboControls: events.reduce((sum, event) => sum + event.controlsRetained, 0),
      skippedControls: skipped.length,
      skippedReasons: Object.fromEntries([...new Set(skipped.map(item => item.reason))]
        .sort().map(reason => [reason, skipped.filter(item => item.reason === reason).length]))
    },
    aggregate,
    events,
    skipped,
    limitations: [
      "The event register is manually curated and small; date-shift controls do not repair selection bias or incomplete event capture.",
      "Controls are deterministic same-year shifts, not randomized assignments; the empirical upper-tail fraction is not a p-value.",
      "Same-ticker controls can still differ in market regime, liquidity, volatility and unobserved news despite event-window quarantine.",
      "The EGX30 benchmark is a price index, not a total-return benchmark.",
      "Daily OHLCV cannot establish intraday announcement timing or causal attribution.",
      "No control result can promote a BUY signal, forecast or production eligibility."
    ]
  };
}

async function main() {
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
  const [index, register, exclusions, benchmark, additionalEvents] = await Promise.all([
    readFile(join(inputDir, "chart-data-index.json"), "utf8").then(JSON.parse),
    readFile(registerPath, "utf8").then(JSON.parse),
    readFile(exclusionsPath, "utf8").then(JSON.parse),
    readFile(benchmarkPath, "utf8").then(JSON.parse),
    additionalEventsPath ? readFile(additionalEventsPath, "utf8").then(JSON.parse) : Promise.resolve({ events: [] })
  ]);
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
  const report = buildIssuerEventStudy(index, benchmark, documents, combinedRegister, exclusions);
  await writeFile(outPath, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(JSON.stringify({ status: report.status, audit: report.audit, output: outPath }, null, 2) + "\n");
}

const isDirectExecution = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectExecution) main().catch(error => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
