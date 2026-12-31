/**
 * Deterministic field-level source ranking.
 *
 * This ranks already-admitted observations; it does not grant collection,
 * storage, processing, display, or redistribution rights and never fetches data.
 * Scores are evidence inputs supplied by upstream quality/provenance checks.
 */
const WEIGHTS = Object.freeze({
  reliability: 0.25,
  freshness: 0.20,
  coverage: 0.20,
  consistency: 0.20,
  provenance: 0.15
});
const DIMENSIONS = Object.keys(WEIGHTS);

function unit(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}
function validInstant(value) {
  if (typeof value !== "string" || !/(Z|[+-]\d{2}:\d{2})$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime());
}
function stableValue(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  if (typeof value === "string" && !value.trim()) return null;
  try { return JSON.stringify(value); } catch { return null; }
}
function rankObservation(observation, { now, sessionDate, maxAgeMs }) {
  const reasons = [];
  if (!observation || typeof observation !== "object" || Array.isArray(observation)) {
    return { eligible: false, reasons: ["observation_must_be_an_object"] };
  }
  if (typeof observation.sourceId !== "string" || !observation.sourceId.trim()) reasons.push("source_id_missing");
  if (typeof observation.field !== "string" || !observation.field.trim()) reasons.push("field_missing");
  else if (!["open", "high", "low", "close", "volume"].includes(observation.field)) reasons.push("unsupported_market_field");
  if (typeof observation.currency !== "string" || !observation.currency.trim()) reasons.push("currency_missing");
  if (typeof observation.adjustmentBasis !== "string" || !observation.adjustmentBasis.trim()) reasons.push("adjustment_basis_missing");
  if (observation.sessionDate !== sessionDate) reasons.push("session_date_mismatch");
  if (stableValue(observation.value) === null) reasons.push("field_value_missing_or_invalid");
  if (!validInstant(observation.observedAt)) reasons.push("observed_at_must_be_timezone_aware");
  else {
    const age = now - Date.parse(observation.observedAt);
    if (age < 0) reasons.push("observation_from_future");
    else if (age > maxAgeMs) reasons.push("observation_stale");
  }
  if (!observation.metrics || typeof observation.metrics !== "object") reasons.push("quality_metrics_missing");
  else for (const dimension of DIMENSIONS) {
    if (!unit(observation.metrics[dimension])) reasons.push(`invalid_${dimension}_score`);
  }
  if (reasons.length) return { eligible: false, reasons };
  const components = Object.fromEntries(DIMENSIONS.map(key => [
    key, Number((observation.metrics[key] * WEIGHTS[key]).toFixed(6))
  ]));
  const score = Number(Object.values(components).reduce((sum, value) => sum + value, 0).toFixed(6));
  return {
    eligible: true,
    score,
    components,
    ageMs: now - Date.parse(observation.observedAt)
  };
}

/**
 * Returns one winner per field, plus auditable ranked candidates and conflicts.
 * Ties resolve by sourceId lexicographically, never by input order.
 */
export function selectBestSourcePerField({
  observations,
  sessionDate,
  now = Date.now(),
  maxAgeMs = 24 * 60 * 60 * 1000
}) {
  if (!Array.isArray(observations)) throw new TypeError("observations must be an array");
  if (!Number.isFinite(now)) throw new TypeError("now must be a finite epoch timestamp");
  if (!Number.isFinite(maxAgeMs) || maxAgeMs < 0) throw new TypeError("maxAgeMs must be non-negative");
  if (typeof sessionDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
    throw new TypeError("sessionDate must be YYYY-MM-DD");
  }
  const groups = new Map();
  const rejected = [];
  for (const observation of observations) {
    const result = rankObservation(observation, { now, sessionDate, maxAgeMs });
    if (!result.eligible) {
      rejected.push({
        sourceId: observation?.sourceId ?? null,
        instrumentKey: observation?.instrumentId ?? observation?.ticker ?? null,
        field: observation?.field ?? null,
        reasons: result.reasons
      });
      continue;
    }
    const instrumentKey = observation.instrumentId ?? observation.ticker ?? null;
    const groupKey = JSON.stringify([instrumentKey, observation.field]);
    if (!groups.has(groupKey)) groups.set(groupKey, { instrumentKey, field: observation.field, candidates: [] });
    groups.get(groupKey).candidates.push({ observation, ...result });
  }
  const selections = Object.create(null);
  const instruments = Object.create(null);
  for (const group of [...groups.values()].sort((a, b) => {
    const leftInstrument = String(a.instrumentKey ?? "");
    const rightInstrument = String(b.instrumentKey ?? "");
    if (leftInstrument !== rightInstrument) return leftInstrument < rightInstrument ? -1 : 1;
    return a.field === b.field ? 0 : a.field < b.field ? -1 : 1;
  })) {
    const { instrumentKey, field } = group;
    const currencies = new Set(group.candidates.map(candidate => candidate.observation.currency));
    const adjustmentBases = new Set(group.candidates.map(candidate => candidate.observation.adjustmentBasis));
    if (currencies.size > 1 || adjustmentBases.size > 1) {
      for (const candidate of group.candidates) {
        const reasons = [];
        if (currencies.size > 1) reasons.push("currency_mismatch_within_instrument_field");
        if (adjustmentBases.size > 1) reasons.push("adjustment_basis_mismatch_within_instrument_field");
        rejected.push({ sourceId: candidate.observation.sourceId, instrumentKey, field, reasons });
      }
      continue;
    }
    const sourceCounts = new Map();
    for (const candidate of group.candidates) {
      sourceCounts.set(candidate.observation.sourceId, (sourceCounts.get(candidate.observation.sourceId) ?? 0) + 1);
    }
    const duplicateSources = new Set([...sourceCounts].filter(([, count]) => count > 1).map(([sourceId]) => sourceId));
    const candidates = group.candidates.filter(candidate => {
      if (!duplicateSources.has(candidate.observation.sourceId)) return true;
      rejected.push({
        sourceId: candidate.observation.sourceId,
        instrumentKey,
        field,
        reasons: ["duplicate_source_field_observation"]
      });
      return false;
    });
    if (candidates.length === 0) continue;
    candidates.sort((a, b) => b.score - a.score ||
      (a.observation.sourceId < b.observation.sourceId ? -1 :
        a.observation.sourceId > b.observation.sourceId ? 1 : 0));
    const winner = candidates[0];
    const distinctValues = [...new Set(candidates.map(item => stableValue(item.observation.value)))];
    const selected = {
      value: winner.observation.value,
      sourceId: winner.observation.sourceId,
      currency: winner.observation.currency,
      adjustmentBasis: winner.observation.adjustmentBasis,
      ticker: winner.observation.ticker ?? null,
      instrumentId: winner.observation.instrumentId ?? null,
      score: winner.score,
      scoreComponents: winner.components,
      observedAt: winner.observation.observedAt,
      sessionDate,
      conflict: distinctValues.length > 1,
      conflictingSourceIds: candidates
        .filter(item => stableValue(item.observation.value) !== stableValue(winner.observation.value))
        .map(item => item.observation.sourceId)
        .sort(),
      candidates: candidates.map(item => ({
        sourceId: item.observation.sourceId,
        score: item.score,
        scoreComponents: item.components,
        observedAt: item.observation.observedAt,
        value: item.observation.value
      }))
    };
    if (instrumentKey === null) selections[field] = selected;
    else {
      if (!instruments[instrumentKey]) instruments[instrumentKey] = { selections: Object.create(null) };
      instruments[instrumentKey].selections[field] = selected;
    }
  }
  return {
    sessionDate,
    selectedFieldCount: Object.keys(selections).length + Object.values(instruments).reduce((sum, item) => sum + Object.keys(item.selections).length, 0),
    selectedInstrumentCount: Object.keys(instruments).length,
    selections,
    instruments,
    rejected
  };
}

export const SOURCE_SCORE_WEIGHTS = WEIGHTS;
