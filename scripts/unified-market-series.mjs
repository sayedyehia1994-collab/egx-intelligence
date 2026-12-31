/**
 * Build a chronological, auditable OHLCV series from per-session unified batches.
 * The output is an in-memory adapter for EGXTechnicalEngine; it does not archive,
 * publish, or authorize any source data.
 */
const FIELDS = ["open", "high", "low", "close", "volume"];
const PRICE_FIELDS = ["open", "high", "low", "close"];

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}
function validTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match || !validDate(match[1])) return false;
  const [, , hour, minute, second, zone, offsetHour = "0", offsetMinute = "0"] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
}
const finitePositive = value => typeof value === "number" && Number.isFinite(value) && value > 0;
const finiteNonNegative = value => typeof value === "number" && Number.isFinite(value) && value >= 0;

function validateFieldProvenance(provenance, field, sourceIds, archiveRecords, expectedValue) {
  if (!provenance || typeof provenance !== "object" || Array.isArray(provenance)) {
    return "field_provenance_missing:" + field;
  }
  if (typeof provenance.sourceId !== "string" || !sourceIds.includes(provenance.sourceId)) {
    return "field_provenance_source_not_in_batch:" + field;
  }
  if (!archiveRecords || typeof archiveRecords[provenance.sourceId] !== "string" ||
      !archiveRecords[provenance.sourceId].trim()) {
    return "field_archive_record_missing:" + field;
  }
  if (typeof provenance.score !== "number" || !Number.isFinite(provenance.score) ||
      provenance.score < 0 || provenance.score > 1) {
    return "field_provenance_score_invalid:" + field;
  }
  if (!validTimestamp(provenance.observedAt)) return "field_provenance_timestamp_invalid:" + field;
  const winner = Array.isArray(provenance.candidates)
    ? provenance.candidates.find(candidate => candidate?.sourceId === provenance.sourceId)
    : null;
  if (!winner || winner.value !== expectedValue || winner.score !== provenance.score ||
      winner.observedAt !== provenance.observedAt) {
    return "field_provenance_winner_does_not_match_bar:" + field;
  }
  return null;
}

/**
 * @param {object} input
 * @param {object[]} input.sessionBatches Per-session outputs from buildUnifiedFieldBatch.
 * @param {string} input.instrumentId Canonical identity key; never rely on ticker alone.
 * @param {string|null} [input.ticker] Optional expected ticker for an additional identity check.
 */
export function buildUnifiedMarketSeries({ sessionBatches, instrumentId, ticker = null } = {}) {
  if (!Array.isArray(sessionBatches)) throw new TypeError("sessionBatches must be an array");
  if (typeof instrumentId !== "string" || !instrumentId.trim()) {
    throw new TypeError("instrumentId must be a non-empty canonical identity");
  }
  if (ticker !== null && (typeof ticker !== "string" || !ticker.trim())) {
    throw new TypeError("ticker must be a non-empty string or null");
  }

  const rejected = [];
  const candidates = [];
  for (const batch of sessionBatches) {
    if (!batch || typeof batch !== "object" || Array.isArray(batch)) {
      rejected.push({ sessionDate: null, reasons: ["session_batch_must_be_an_object"] });
      continue;
    }
    if (batch.status !== "derived_unarchived" || batch.schemaVersion !== "1.0.0") {
      rejected.push({ sessionDate: batch.sessionDate ?? null, reasons: ["session_batch_not_eligible_for_analysis"] });
      continue;
    }
    if (!validDate(batch.sessionDate)) {
      rejected.push({ sessionDate: batch.sessionDate ?? null, reasons: ["session_date_invalid"] });
      continue;
    }
    if (!Array.isArray(batch.sourceIds) || batch.sourceIds.length === 0 ||
        batch.sourceIds.some(id => typeof id !== "string" || !id.trim()) ||
        new Set(batch.sourceIds).size !== batch.sourceIds.length) {
      rejected.push({ sessionDate: batch.sessionDate, reasons: ["session_source_ids_invalid"] });
      continue;
    }
    const matches = Array.isArray(batch.instruments)
      ? batch.instruments.filter(item => item?.instrumentId === instrumentId)
      : [];
    if (matches.length !== 1) {
      rejected.push({
        sessionDate: batch.sessionDate,
        reasons: [matches.length === 0 ? "canonical_instrument_missing_from_session" : "canonical_instrument_duplicated_in_session"]
      });
      continue;
    }
    const instrument = matches[0];
    if (ticker && instrument.ticker !== ticker) {
      rejected.push({ sessionDate: batch.sessionDate, reasons: ["ticker_does_not_match_canonical_instrument"] });
      continue;
    }
    if (typeof instrument.ticker !== "string" || !instrument.ticker.trim()) {
      rejected.push({ sessionDate: batch.sessionDate, reasons: ["instrument_ticker_missing"] });
      continue;
    }
    if (typeof instrument.currency !== "string" || !instrument.currency.trim() ||
        typeof instrument.adjustmentBasis !== "string" || !instrument.adjustmentBasis.trim()) {
      rejected.push({ sessionDate: batch.sessionDate, reasons: ["currency_or_adjustment_basis_missing"] });
      continue;
    }
    if (!Array.isArray(instrument.bars) || instrument.bars.length !== 1 ||
        instrument.bars[0]?.date !== batch.sessionDate) {
      rejected.push({ sessionDate: batch.sessionDate, reasons: ["session_must_contain_exactly_one_matching_bar"] });
      continue;
    }
    const bar = instrument.bars[0];
    const reasons = [];
    for (const field of PRICE_FIELDS) {
      if (!finitePositive(bar[field])) reasons.push("invalid_" + field);
    }
    if (reasons.length === 0) {
      if (bar.high < bar.low || bar.open < bar.low || bar.open > bar.high ||
          bar.close < bar.low || bar.close > bar.high) reasons.push("inconsistent_ohlc");
    }
    if (bar.volume !== undefined && bar.volume !== null && !finiteNonNegative(bar.volume)) {
      reasons.push("invalid_volume");
    }
    const provenance = instrument.fieldProvenance;
    for (const field of PRICE_FIELDS) {
      const error = validateFieldProvenance(provenance?.[field], field, batch.sourceIds, batch.archiveRecords, bar[field]);
      if (error) reasons.push(error);
    }
    if (bar.volume !== undefined && bar.volume !== null) {
      const error = validateFieldProvenance(provenance?.volume, "volume", batch.sourceIds, batch.archiveRecords, bar.volume);
      if (error) reasons.push(error);
    }
    if (reasons.length) {
      rejected.push({ sessionDate: batch.sessionDate, reasons });
      continue;
    }
    candidates.push({
      sessionDate: batch.sessionDate,
      ticker: instrument.ticker,
      instrumentId: instrument.instrumentId,
      currency: instrument.currency,
      adjustmentBasis: instrument.adjustmentBasis,
      bar: { ...bar },
      fieldProvenance: { ...provenance },
      sourceIds: [...batch.sourceIds],
      archiveRecords: { ...batch.archiveRecords }
    });
  }

  const dateCounts = new Map();
  for (const item of candidates) dateCounts.set(item.sessionDate, (dateCounts.get(item.sessionDate) ?? 0) + 1);
  const duplicateDates = new Set([...dateCounts].filter(([, count]) => count > 1).map(([date]) => date));
  const uniqueCandidates = candidates.filter(item => {
    if (!duplicateDates.has(item.sessionDate)) return true;
    rejected.push({ sessionDate: item.sessionDate, reasons: ["duplicate_session_batch"] });
    return false;
  }).sort((a, b) => a.sessionDate === b.sessionDate ? 0 : a.sessionDate < b.sessionDate ? -1 : 1);

  const bases = new Set(uniqueCandidates.map(item => item.currency + "|" + item.adjustmentBasis));
  if (bases.size > 1) {
    return {
      schemaVersion: "1.0.0",
      status: "blocked",
      instrumentId,
      ticker,
      bars: [],
      provenanceByDate: {},
      archiveRecordsByDate: {},
      sourceIds: [],
      rejected,
      reasons: ["mixed_currency_or_adjustment_basis_across_sessions"]
    };
  }

  const bars = uniqueCandidates.map(item => item.bar);
  const provenanceByDate = Object.fromEntries(uniqueCandidates.map(item => [item.sessionDate, item.fieldProvenance]));
  const archiveRecordsByDate = Object.fromEntries(uniqueCandidates.map(item => [item.sessionDate, item.archiveRecords]));
  const sourceIds = [...new Set(uniqueCandidates.flatMap(item =>
    FIELDS.map(field => item.fieldProvenance[field]?.sourceId).filter(Boolean)
  ))].sort();
  const first = uniqueCandidates[0] ?? null;
  const missingVolumeDates = uniqueCandidates.filter(item =>
    item.bar.volume === undefined || item.bar.volume === null
  ).map(item => item.sessionDate);
  if (missingVolumeDates.length) {
    rejected.push({ sessionDate: null, reasons: ["volume_missing_for_sessions:" + missingVolumeDates.join(",")] });
  }
  return {
    schemaVersion: "1.0.0",
    status: bars.length === 0 ? "blocked" : rejected.length > 0 ? "partial" : "ready",
    instrumentId,
    ticker: first?.ticker ?? ticker,
    currency: first?.currency ?? null,
    adjustmentBasis: first?.adjustmentBasis ?? null,
    dateRange: { from: bars[0]?.date ?? null, to: bars.at(-1)?.date ?? null },
    sessionCount: bars.length,
    bars,
    provenanceByDate,
    archiveRecordsByDate,
    sourceIds,
    rejected
  };
}
