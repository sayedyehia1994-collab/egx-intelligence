import { auditExperimentRegistry, sha256 } from "./experiment-trial-registry.mjs";

const finiteP = value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
const clamp = value => Math.min(1, Math.max(0, value));

function adjustStepDown(sorted, multiplier) {
  let running = 0;
  const adjusted = new Map();
  sorted.forEach((item, index) => {
    running = Math.max(running, multiplier(index) * item.pValue);
    adjusted.set(item.trialId, clamp(running));
  });
  return adjusted;
}

function adjustStepUp(sorted, multiplier) {
  let running = 1;
  const adjusted = new Map();
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    const item = sorted[index];
    running = Math.min(running, multiplier(index) * item.pValue);
    adjusted.set(item.trialId, clamp(running));
  }
  return adjusted;
}

export function adjustPreregisteredFamilyPValues(registry, evidence, {
  alpha = 0.05,
  dependenceAssumption = "arbitrary_or_unknown"
} = {}) {
  if (!Number.isFinite(alpha) || alpha <= 0 || alpha >= 1) throw new Error("alpha must be between 0 and 1");
  if (!["independent_or_prds", "arbitrary_or_unknown"].includes(dependenceAssumption)) {
    throw new Error("dependenceAssumption must be independent_or_prds or arbitrary_or_unknown");
  }
  const audit = auditExperimentRegistry(registry);
  if (!audit.integrity.valid) throw new Error("prospective registry integrity must pass before multiplicity adjustment");
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) throw new Error("p-value evidence must be an object");
  if (evidence.registryHeadHash !== audit.integrity.headHash) throw new Error("p-value evidence registryHeadHash is stale or mismatched");
  if (typeof evidence.familyId !== "string" || !evidence.familyId.trim()) throw new Error("familyId is required");
  if (typeof evidence.primaryMetric !== "string" || !evidence.primaryMetric.trim()) throw new Error("primaryMetric is required");
  if (typeof evidence.testDefinition !== "string" || evidence.testDefinition.trim().length < 20) {
    throw new Error("testDefinition must document the preregistered primary statistical test");
  }
  if (typeof evidence.testMethod !== "string" || evidence.testMethod.trim().length < 3) throw new Error("testMethod is required");
  if (typeof evidence.statisticalTestHash !== "string" || !/^[a-f0-9]{64}$/i.test(evidence.statisticalTestHash)) throw new Error("statisticalTestHash must bind the evidence to a preregistered statistical test");

  const registrations = (registry.events ?? []).filter(event =>
    event.eventType === "trial_registered" && event.payload?.familyId === evidence.familyId);
  if (registrations.length < 2) throw new Error("at least two prospectively registered trials are required in the family");
  const primaryMetrics = new Set(registrations.map(event => event.payload?.protocol?.primaryMetric));
  if (primaryMetrics.size !== 1 || !primaryMetrics.has(evidence.primaryMetric)) {
    throw new Error("evidence primaryMetric must match one common preregistered family metric");
  }
  const statisticalTests = registrations.map(event => event.payload?.protocol?.statisticalTest);
  if (statisticalTests.some(test => !test || typeof test !== "object" || Array.isArray(test))) {
    throw new Error("every family trial must preregister protocol.statisticalTest before execution");
  }
  const statisticalTestHashes = new Set(statisticalTests.map(test => sha256(test)));
  if (statisticalTestHashes.size !== 1) throw new Error("all trials in the family must share one preregistered statistical test");
  const preregisteredTest = statisticalTests[0];
  if (typeof preregisteredTest.method !== "string" || !preregisteredTest.method.trim() ||
      typeof preregisteredTest.definition !== "string" || preregisteredTest.definition.trim().length < 20 ||
      !Number.isFinite(preregisteredTest.alpha) || preregisteredTest.alpha <= 0 || preregisteredTest.alpha >= 1 ||
      !["independent_or_prds", "arbitrary_or_unknown"].includes(preregisteredTest.dependenceAssumption)) {
    throw new Error("preregistered statisticalTest requires method, definition, alpha and dependenceAssumption");
  }
  if (evidence.statisticalTestHash !== sha256(preregisteredTest) || evidence.testMethod !== preregisteredTest.method ||
      evidence.testDefinition !== preregisteredTest.definition || alpha !== preregisteredTest.alpha ||
      dependenceAssumption !== preregisteredTest.dependenceAssumption) {
    throw new Error("p-value evidence method, definition, alpha or dependence assumption differs from the preregistered test");
  }
  const registeredIds = registrations.map(event => event.payload.trialId).sort();
  if (new Set(registeredIds).size !== registeredIds.length) throw new Error("registered family contains duplicate trial IDs");

  const results = new Map();
  for (const event of registry.events ?? []) {
    if (event.eventType === "result_attached") results.set(event.payload?.trialId, event.payload);
  }
  const invalidated = new Set((registry.events ?? [])
    .filter(event => event.eventType === "trial_invalidated")
    .map(event => event.payload?.trialId));
  const supplied = Array.isArray(evidence.tests) ? evidence.tests : [];
  const suppliedById = new Map();
  for (const item of supplied) {
    if (!item || typeof item.trialId !== "string" || !item.trialId.trim()) throw new Error("each p-value row requires trialId");
    if (suppliedById.has(item.trialId)) throw new Error("duplicate p-value row for trial " + item.trialId);
    suppliedById.set(item.trialId, item);
  }
  if (suppliedById.size !== registeredIds.length || registeredIds.some(id => !suppliedById.has(id)) ||
      [...suppliedById.keys()].some(id => !registeredIds.includes(id))) {
    throw new Error("p-value evidence must contain exactly every registered trial in the family; failed and invalidated trials cannot be dropped");
  }

  const rows = registeredIds.map(trialId => {
    const item = suppliedById.get(trialId);
    const result = results.get(trialId);
    if (invalidated.has(trialId)) {
      if (item.status !== "invalidated" || item.pValue !== null) throw new Error("invalidated trial " + trialId + " must be retained with status invalidated and null pValue");
      return { trialId, status: "invalidated", pValue: 1, pValueSource: "conservative_non_rejection" };
    }
    if (!result) throw new Error("trial " + trialId + " has no attached result; family adjustment is blocked");
    if (result.resultStatus === "failed") {
      if (item.status !== "failed" || item.pValue !== null) throw new Error("failed trial " + trialId + " must be retained with status failed and null pValue");
      return { trialId, status: "failed", pValue: 1, pValueSource: "conservative_non_rejection" };
    }
    if (result.resultStatus !== "complete") throw new Error("trial " + trialId + " has unsupported result status");
    if (item.status !== "complete" || !finiteP(item.pValue)) {
      throw new Error("completed trial " + trialId + " requires a finite pValue in [0,1]");
    }
    return { trialId, status: "complete", pValue: item.pValue, pValueSource: "supplied_primary_test" };
  });

  const sorted = [...rows].sort((a, b) => a.pValue - b.pValue || a.trialId.localeCompare(b.trialId));
  const m = sorted.length;
  const harmonic = Array.from({ length: m }, (_, index) => 1 / (index + 1)).reduce((sum, value) => sum + value, 0);
  const holm = adjustStepDown(sorted, index => m - index);
  const bh = adjustStepUp(sorted, index => m / (index + 1));
  const by = adjustStepUp(sorted, index => (m * harmonic) / (index + 1));
  const dependenceSupportedForBh = dependenceAssumption === "independent_or_prds";

  const adjusted = rows.map(row => ({
    ...row,
    adjustedPValues: {
      holm: holm.get(row.trialId),
      bh: bh.get(row.trialId),
      by: by.get(row.trialId)
    },
    decisions: {
      holm: holm.get(row.trialId) <= alpha,
      bh: dependenceSupportedForBh ? bh.get(row.trialId) <= alpha : null,
      by: by.get(row.trialId) <= alpha
    }
  }));

  return {
    schemaVersion: 1,
    status: "registered_family_multiple_testing_adjustment_research_only",
    family: {
      familyId: evidence.familyId,
      primaryMetric: evidence.primaryMetric,
      registryHeadHash: audit.integrity.headHash,
      familySize: m,
      completedCount: rows.filter(row => row.status === "complete").length,
      failedCount: rows.filter(row => row.status === "failed").length,
      invalidatedCount: rows.filter(row => row.status === "invalidated").length
    },
    protocol: {
      testMethod: preregisteredTest.method,
      testDefinition: preregisteredTest.definition,
      statisticalTestHash: evidence.statisticalTestHash,
      alpha,
      dependenceAssumption,
      preregistration: "The statistical test definition, method, alpha and dependence assumption must be identical in every trial registration and hash-bound in the supplied evidence.",
      sorting: "Ascending raw pValue, then trialId for deterministic ties.",
      holm: "Holm step-down adjusted p-values; family-wise error control under arbitrary dependence.",
      bh: "Benjamini-Hochberg adjusted p-values; FDR interpretation requires independence or a suitable positive-dependence (PRDS) condition.",
      by: "Benjamini-Yekutieli adjusted p-values; conservative FDR control under arbitrary dependence.",
      failedAndInvalidated: "Retained in the registered family with conservative pValue=1; never silently dropped from the multiplicity denominator."
    },
    inference: {
      holm: "supported_for_familywise_error_control_under_arbitrary_dependence",
      bh: dependenceSupportedForBh ? "supported_only_if_declared_independence_or_prds_is_true" : "descriptive_only_dependence_not_established",
      by: "supported_for_fdr_control_under_arbitrary_dependence",
      pValuesGeneratedHere: false,
      note: "This module adjusts supplied p-values; it does not generate or validate the underlying statistical tests, sample dependence, model selection procedure or return series."
    },
    trials: adjusted,
    decision: "Multiplicity-adjusted research evidence only. No strategy ranking, BUY signal, short-selling, leverage, execution or production eligibility is produced."
  };
}
