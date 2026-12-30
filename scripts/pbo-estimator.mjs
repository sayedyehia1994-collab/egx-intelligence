import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { reportTrialReturnMatrixAvailability } from "./trial-return-matrix-audit.mjs";
import { buildTrialFamilyPurgedSplits } from "./purged-combinatorial-validation.mjs";

const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

function validatePeriodicReturnSeries(registry, matrix, readiness, nGroups) {
  const errors = [];
  const rows = matrix.observations;
  const ids = readiness.trialIds;
  const metric = (matrix.primaryMetric ?? "").trim();
  const registeredMetrics = new Set((registry.events ?? []).filter(event => event.eventType === "trial_registered" && event.payload?.familyId === matrix.familyId).map(event => event.payload?.protocol?.primaryMetric));
  if (metric !== "mean_net_return" || registeredMetrics.size !== 1 || !registeredMetrics.has(metric)) errors.push("matrix.primaryMetric and every family registration must bind to mean_net_return; PBO ranks the preregistered arithmetic mean of periodic net returns");
  if (!Number.isInteger(nGroups) || nGroups < 4 || nGroups > 12 || nGroups % 2 !== 0) {
    errors.push("nGroups must be an even integer from 4 to 12 for symmetric combinatorial partitions");
  }
  if (rows.length < nGroups) errors.push("observation count must be at least nGroups");
  const dates = new Set();
  rows.forEach((row, index) => {
    if (!validDate(row.signalDate) || !validDate(row.labelEndDate)) {
      errors.push("observation " + row.observationId + " has invalid Gregorian dates");
      return;
    }
    if (dates.has(row.signalDate)) errors.push("PBO requires exactly one portfolio return observation per period; duplicate signalDate " + row.signalDate);
    dates.add(row.signalDate);
    if (index > 0) {
      const previous = rows[index - 1];
      if (validDate(previous.labelEndDate) && previous.labelEndDate >= row.signalDate) {
        errors.push("periodic return intervals must be strictly non-overlapping; prior labelEndDate must precede the next signalDate");
      }
    }
    if (Object.keys(row.returnsByTrial ?? {}).sort().join("|") !== ids.join("|")) {
      errors.push("observation " + row.observationId + " does not contain the exact registered trial family");
    }
  });
  if (dates.size < nGroups) errors.push("unique periodic observations must be at least nGroups");
  return errors;
}

function mean(rows, trialId) {
  if (!rows.length) throw new Error("PBO cannot score an empty observation partition");
  return rows.reduce((sum, row) => sum + row.returnsByTrial[trialId], 0) / rows.length;
}

function averageRanksAscending(scores) {
  const ordered = [...scores].sort((a, b) => a.score - b.score || a.trialId.localeCompare(b.trialId));
  const ranks = new Map();
  for (let start = 0; start < ordered.length;) {
    let end = start + 1;
    while (end < ordered.length && ordered[end].score === ordered[start].score) end += 1;
    const averageRank = ((start + 1) + end) / 2;
    for (let index = start; index < end; index += 1) ranks.set(ordered[index].trialId, averageRank);
    start = end;
  }
  return { ordered, ranks };
}

function resolvePreregisteredPboConfiguration(registry, matrix, options) {
  const registrations = (registry.events ?? []).filter(event =>
    event.eventType === "trial_registered" && event.payload?.familyId === matrix.familyId);
  const configurations = registrations.map(event => event.payload?.protocol?.pbo);
  if (!configurations.length || configurations.some(value => !value || typeof value !== "object" || Array.isArray(value))) {
    throw new Error("every family trial must preregister protocol.pbo split configuration before results are observed");
  }
  const canonical = JSON.stringify(configurations[0], Object.keys(configurations[0]).sort());
  if (configurations.some(value => JSON.stringify(value, Object.keys(value).sort()) !== canonical)) {
    throw new Error("all family trials must share one identical preregistered PBO split configuration");
  }
  const config = configurations[0];
  if (!Number.isInteger(config.nGroups) || config.nGroups < 4 || config.nGroups > 12 || config.nGroups % 2 !== 0) {
    throw new Error("protocol.pbo.nGroups must be an even integer from 4 to 12");
  }
  if (!Number.isInteger(config.embargoDays) || config.embargoDays < 0 || config.embargoDays > 365) {
    throw new Error("protocol.pbo.embargoDays must be an integer from 0 to 365");
  }
  if (!Number.isInteger(config.maxSplits) || config.maxSplits < 1 || config.maxSplits > 200000) {
    throw new Error("protocol.pbo.maxSplits must be an integer from 1 to 200000");
  }
  for (const key of ["nGroups", "embargoDays", "maxSplits"]) {
    if (options[key] !== undefined && options[key] !== config[key]) {
      throw new Error("runtime PBO " + key + " must match the preregistered protocol.pbo value");
    }
  }
  return config;
}

export function estimateProbabilityOfBacktestOverfitting(registry, matrix, options = {}) {
  const readiness = reportTrialReturnMatrixAvailability(registry, matrix);
  if (readiness.status !== "complete_common_sample_matrix_ready_for_split_research" || readiness.errors.length) {
    throw new Error("PBO requires a complete registry-bound common-sample return matrix: " + [...readiness.errors, readiness.status].join("; "));
  }
  const invalidated = readiness.invalidatedTrialIds ?? [];
  if (invalidated.length) throw new Error("PBO is blocked while registered family members are invalidated; resolve data/protocol validity without silently removing trials: " + invalidated.join(", "));
  const config = resolvePreregisteredPboConfiguration(registry, matrix, options);
  const { nGroups, embargoDays, maxSplits } = config;
  const validationErrors = validatePeriodicReturnSeries(registry, matrix, readiness, nGroups);
  if (validationErrors.length) throw new Error("PBO periodic-return contract failed: " + validationErrors.join("; "));

  const nTestGroups = nGroups / 2;
  const plan = buildTrialFamilyPurgedSplits(registry, matrix, { nGroups, nTestGroups, embargoDays, maxSplits });
  if (plan.summary.leakageViolations !== 0) throw new Error("PBO split plan contains leakage violations");
  if (plan.summary.eligibleSplits !== plan.configuration.splitCount) {
    throw new Error("PBO requires every symmetric split to be eligible; partial split families are not accepted");
  }
  const rowsById = new Map(matrix.observations.map(row => [row.observationId, row]));
  const trialIds = [...readiness.trialIds];
  if (trialIds.length < 2) throw new Error("PBO requires at least two registered candidate trials");

  const splitResults = plan.splits.map(split => {
    const trainRows = split.trainSampleIds.map(id => rowsById.get(id));
    const testRows = split.testSampleIds.map(id => rowsById.get(id));
    if (trainRows.some(row => !row) || testRows.some(row => !row)) throw new Error("split references an observation outside the audited matrix");
    const inSample = trialIds.map(trialId => ({ trialId, score: mean(trainRows, trialId) }));
    const bestScore = Math.max(...inSample.map(row => row.score));
    const tiedWinners = inSample.filter(row => row.score === bestScore).map(row => row.trialId).sort();
    const selectedTrialId = tiedWinners[0];
    const outOfSample = trialIds.map(trialId => ({ trialId, score: mean(testRows, trialId) }));
    const { ranks } = averageRanksAscending(outOfSample);
    const rank = ranks.get(selectedTrialId);
    const relativeRank = rank / (trialIds.length + 1);
    const logit = Math.log(relativeRank / (1 - relativeRank));
    return {
      splitId: split.splitId,
      testGroupIds: split.testGroupIds,
      trainObservationCount: trainRows.length,
      testObservationCount: testRows.length,
      selectedInSampleWinner: selectedTrialId,
      inSampleWinnerTieCount: tiedWinners.length,
      selectedTrialInSampleMeanNetReturn: bestScore,
      selectedTrialOutOfSampleMeanNetReturn: outOfSample.find(row => row.trialId === selectedTrialId).score,
      outOfSampleAverageRank: rank,
      outOfSampleRelativeRank: relativeRank,
      outOfSampleRankLogit: logit,
      overfitEvent: logit < 0,
      inSampleScores: inSample,
      outOfSampleScores: outOfSample
    };
  });

  const overfitCount = splitResults.filter(split => split.overfitEvent).length;
  const pbo = overfitCount / splitResults.length;
  const logits = splitResults.map(split => split.outOfSampleRankLogit).sort((a, b) => a - b);
  const median = logits.length % 2
    ? logits[Math.floor(logits.length / 2)]
    : (logits[logits.length / 2 - 1] + logits[logits.length / 2]) / 2;

  return {
    schemaVersion: 1,
    status: "probability_of_backtest_overfitting_research_only",
    estimand: {
      pbo,
      overfitSplits: overfitCount,
      totalSymmetricSplits: splitResults.length,
      medianOutOfSampleRankLogit: median,
      definition: "PBO is the fraction of symmetric splits in which the in-sample selected winner has an out-of-sample relative rank below 0.5 (equivalently, rank logit < 0)."
    },
    trialFamily: {
      familyId: matrix.familyId,
      trialIds,
      trialCount: trialIds.length,
      registryHeadHash: matrix.registryHeadHash,
      dataSnapshotSha256: matrix.dataSnapshotSha256,
      universeDefinitionSha256: matrix.universeDefinitionSha256,
      primaryMetric: matrix.primaryMetric,
      returnBasis: matrix.returnBasis,
      frequency: matrix.frequency,
      currency: matrix.currency,
      observationCount: matrix.observations.length,
      invalidatedTrialsIncluded: false
    },
    protocol: {
      method: "Combinatorially symmetric cross-validation (CSCV) over the existing purged/embargoed combinatorial split planner.",
      partitioning: "Even number of contiguous chronological groups; exactly half are test groups in every combination.",
      scoring: "Arithmetic mean of periodic net returns for each registered trial over the eligible in-sample and out-of-sample observations.",
      selection: "Select the highest in-sample mean; exact ties resolve by ascending trialId for deterministic reproducibility.",
      ranking: "Out-of-sample ascending average ranks; exact ties receive midranks; relative rank = average rank / (number of trials + 1).",
      pboThreshold: "An overfit event occurs only when the selected trial's out-of-sample rank logit is strictly below zero; exact median rank is not counted as overfitting.",
      purging: "Uses the registry-bound common-sample CPCV split plan; any split with leakage or ineligibility blocks the complete estimate.",
      embargoDays,
      preregisteredSplitConfiguration: { nGroups, embargoDays, maxSplits },
      limits: "This estimate is conditional on the registered trial family, supplied periodic net returns, chosen partitions and mean-return metric. It is not a forward-only deployment estimate or proof of future profitability."
    },
    diagnostics: {
      splitCount: splitResults.length,
      leakageViolations: plan.summary.leakageViolations,
      eligibleSplits: plan.summary.eligibleSplits,
      minTrainObservations: Math.min(...splitResults.map(split => split.trainObservationCount)),
      minTestObservations: Math.min(...splitResults.map(split => split.testObservationCount)),
      inSampleWinnerTieSplits: splitResults.filter(split => split.inSampleWinnerTieCount > 1).length
    },
    biasAssessment: {
      status: "pbo_estimated_conditionally_on_registered_family_and_supplied_periodic_returns",
      pbo,
      dsr: null,
      dsrReason: "DSR is not estimated by this module; it requires a separate validated Sharpe-ratio, effective-trial-count and return-distribution estimator."
    },
    splits: splitResults,
    decision: "Research-only selection-bias diagnostic. No strategy ranking, BUY signal, short-selling, leverage, execution, holdout access or production eligibility is produced."
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (key, fallback) => { const index = args.indexOf(key); return index >= 0 ? args[index + 1] : fallback; };
  const registryPath = resolve(value("--registry", "data/research/experiment-trial-registry.json"));
  const matrixPath = resolve(value("--matrix", "data/research/trial-return-matrix.json"));
  const output = resolve(value("--out", "/tmp/egx-pbo-estimate.json"));
  const registry = JSON.parse(await readFile(registryPath, "utf8"));
  let matrix = null;
  try { matrix = JSON.parse(await readFile(matrixPath, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const readiness = reportTrialReturnMatrixAvailability(registry, matrix);
  let report;
  if (readiness.status === "matrix_not_available_no_prospective_trials" && !matrix) {
    report = {
      schemaVersion: 1,
      status: "no_prospective_trial_family_available",
      estimand: { pbo: null, overfitSplits: 0, totalSymmetricSplits: 0 },
      biasAssessment: { status: "not_estimable", pbo: null, dsr: null, reason: "The prospective registry is empty; no candidate family or return matrix exists." },
      decision: "No PBO estimate or strategy approval is available."
    };
  } else {
    const options = {};
    if (args.includes("--groups")) options.nGroups = Number(value("--groups", null));
    if (args.includes("--embargo-days")) options.embargoDays = Number(value("--embargo-days", null));
    if (args.includes("--max-splits")) options.maxSplits = Number(value("--max-splits", null));
    report = estimateProbabilityOfBacktestOverfitting(registry, matrix, options);
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({ output, status: report.status, pbo: report.estimand?.pbo ?? null, splitCount: report.estimand?.totalSymmetricSplits ?? 0 }, null, 2));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main().catch(error => { console.error(error); process.exitCode = 1; });
