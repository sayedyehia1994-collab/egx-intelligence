import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { reportTrialReturnMatrixAvailability } from "./trial-return-matrix-audit.mjs";

const EULER_MASCHERONI = 0.5772156649015329;
const EULER_NUMBER = Math.E;
const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

function normalCdf(value) {
  const x = Math.abs(value);
  const t = 1 / (1 + 0.2316419 * x);
  const density = 0.3989422804014327 * Math.exp(-0.5 * x * x);
  const tail = density * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return value >= 0 ? 1 - tail : tail;
}

function normalQuantile(p) {
  if (!(p > 0 && p < 1)) throw new Error("normal quantile probability must be strictly between zero and one");
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const low = 0.02425, high = 1 - low;
  if (p < low) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > high) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export function computeDeflatedSharpeRatio({
  observedSharpe, varianceAcrossTrialSharpe, independentTrialCount,
  sampleSize, skewness, kurtosis, nullSharpe = 0
}) {
  for (const [name, value] of Object.entries({ observedSharpe, varianceAcrossTrialSharpe, independentTrialCount, sampleSize, skewness, kurtosis, nullSharpe })) {
    if (!Number.isFinite(value)) throw new Error(name + " must be finite");
  }
  if (varianceAcrossTrialSharpe < 0) throw new Error("varianceAcrossTrialSharpe must be non-negative");
  if (independentTrialCount < 1) throw new Error("independentTrialCount must be at least one");
  if (!Number.isInteger(sampleSize) || sampleSize < 30) throw new Error("sampleSize must be an integer of at least 30");
  if (kurtosis < 1) throw new Error("Pearson kurtosis must be at least one");
  const denominatorSquared = 1 - skewness * observedSharpe + ((kurtosis - 1) / 4) * observedSharpe * observedSharpe;
  if (!Number.isFinite(denominatorSquared) || denominatorSquared <= 0) throw new Error("DSR non-normality denominator must be strictly positive");

  let expectedMaximumSharpe = nullSharpe;
  let extremeValueMultiplier = 0;
  if (independentTrialCount > 1 + 1e-12) {
    const first = normalQuantile(1 - 1 / independentTrialCount);
    const second = normalQuantile(1 - 1 / (independentTrialCount * EULER_NUMBER));
    extremeValueMultiplier = (1 - EULER_MASCHERONI) * first + EULER_MASCHERONI * second;
    expectedMaximumSharpe += Math.sqrt(varianceAcrossTrialSharpe) * extremeValueMultiplier;
  }
  const zScore = ((observedSharpe - expectedMaximumSharpe) * Math.sqrt(sampleSize - 1)) / Math.sqrt(denominatorSquared);
  return {
    dsr: normalCdf(zScore),
    zScore,
    expectedMaximumSharpe,
    extremeValueMultiplier,
    denominator: Math.sqrt(denominatorSquared),
    formula: "Phi(((observedSharpe - expectedMaximumSharpe) * sqrt(T - 1)) / sqrt(1 - skewness * observedSharpe + ((PearsonKurtosis - 1) / 4) * observedSharpe^2))"
  };
}

function moments(values) {
  if (!Array.isArray(values) || values.length < 30 || values.some(value => !Number.isFinite(value))) {
    throw new Error("each trial requires at least 30 finite periodic net returns");
  }
  const n = values.length;
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const centered = values.map(value => value - mean);
  const m2 = centered.reduce((sum, value) => sum + value * value, 0) / n;
  if (!(m2 > 0)) throw new Error("trial return series has zero variance; Sharpe ratio is undefined");
  const m3 = centered.reduce((sum, value) => sum + value ** 3, 0) / n;
  const m4 = centered.reduce((sum, value) => sum + value ** 4, 0) / n;
  const standardDeviation = Math.sqrt(centered.reduce((sum, value) => sum + value * value, 0) / (n - 1));
  return {
    mean,
    standardDeviation,
    sharpe: mean / standardDeviation,
    skewness: m3 / (m2 ** 1.5),
    kurtosis: m4 / (m2 * m2)
  };
}

function correlation(left, right) {
  const leftMean = left.reduce((sum, value) => sum + value, 0) / left.length;
  const rightMean = right.reduce((sum, value) => sum + value, 0) / right.length;
  let numerator = 0, leftSquares = 0, rightSquares = 0;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index] - leftMean, b = right[index] - rightMean;
    numerator += a * b;
    leftSquares += a * a;
    rightSquares += b * b;
  }
  if (!(leftSquares > 0 && rightSquares > 0)) throw new Error("trial correlation is undefined for a zero-variance series");
  return numerator / Math.sqrt(leftSquares * rightSquares);
}

function assertPositiveDefinite(matrix) {
  const n = matrix.length;
  const lower = Array.from({ length: n }, () => Array(n).fill(0));
  for (let row = 0; row < n; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      let sum = matrix[row][column];
      for (let k = 0; k < column; k += 1) sum -= lower[row][k] * lower[column][k];
      if (row === column) {
        if (!(sum > 1e-10)) throw new Error("trial return correlation matrix is not positive definite; effective independent trial count is withheld");
        lower[row][column] = Math.sqrt(sum);
      } else {
        lower[row][column] = sum / lower[column][column];
      }
    }
  }
}

function estimateEffectiveTrials(seriesByTrial, trialIds) {
  const count = trialIds.length;
  if (count < 2) return { averageCorrelation: 0, effectiveTrialCount: 1, correlationMatrix: [[1]] };
  const correlationMatrix = Array.from({ length: count }, (_, row) =>
    Array.from({ length: count }, (_, column) => row === column ? 1 : correlation(seriesByTrial[trialIds[row]], seriesByTrial[trialIds[column]])));
  assertPositiveDefinite(correlationMatrix);
  let total = 0, pairs = 0;
  for (let row = 0; row < count; row += 1) {
    for (let column = row + 1; column < count; column += 1) {
      total += correlationMatrix[row][column];
      pairs += 1;
    }
  }
  const averageCorrelation = total / pairs;
  const implied = averageCorrelation + (1 - averageCorrelation) * count;
  const effectiveTrialCount = Math.min(count, Math.max(1, implied));
  return { averageCorrelation, effectiveTrialCount, correlationMatrix };
}

export function minimumPeriodsForFullRankTrialCorrelation(trialCount) {
  if (!Number.isInteger(trialCount) || trialCount < 1) throw new Error("trialCount must be a positive integer");
  // A centered T-by-M return matrix has rank at most min(T - 1, M).
  // Full rank of the M-by-M sample correlation matrix therefore requires T > M.
  return trialCount + 1;
}

function validateMatrixAndProtocol(registry, matrix, readiness) {
  const errors = [];
  const family = (registry.events ?? []).filter(event =>
    event.eventType === "trial_registered" && event.payload?.familyId === matrix.familyId);
  const protocols = family.map(event => event.payload?.protocol?.dsr);
  const protocol = protocols[0] ?? null;
  if (!family.length || protocols.some(value => !value || typeof value !== "object" || Array.isArray(value))) {
    errors.push("every family trial must preregister protocol.dsr before results are observed");
  } else {
    const canonical = JSON.stringify(protocols[0], Object.keys(protocols[0]).sort());
    if (protocols.some(value => JSON.stringify(value, Object.keys(value).sort()) !== canonical)) {
      errors.push("all family trials must share one identical preregistered DSR protocol");
    }
    const preregistered = protocols[0];
    if (preregistered.selectionMetric !== "sharpe_ratio") errors.push("protocol.dsr.selectionMetric must be sharpe_ratio");
    if (preregistered.independentTrialCountMethod !== "average_pairwise_correlation_eq9") errors.push("unsupported effective independent-trial estimator");
    if (!Number.isFinite(preregistered.nullSharpe) || preregistered.nullSharpe < 0) errors.push("protocol.dsr.nullSharpe must be a finite non-negative per-period threshold");
    if (!Number.isInteger(preregistered.minimumObservations) || preregistered.minimumObservations < 30) errors.push("protocol.dsr.minimumObservations must be at least 30");
    else if (Array.isArray(matrix.observations) && matrix.observations.length < preregistered.minimumObservations) errors.push("return matrix is shorter than the preregistered protocol.dsr.minimumObservations");
  }
  if (matrix.returnBasis !== "net_of_costs" || !["daily", "weekly", "monthly"].includes(matrix.frequency) || matrix.currency !== "EGP") {
    errors.push("DSR requires periodic net-of-cost returns with declared daily, weekly or monthly frequency in EGP");
  }
  const rows = matrix.observations;
  if (!Array.isArray(rows) || rows.length < 30) errors.push("DSR requires at least 30 common periodic return observations");
  const dates = new Set();
  if (Array.isArray(rows)) rows.forEach((row, index) => {
    if (!validDate(row.signalDate) || !validDate(row.labelEndDate)) {
      errors.push("period " + (index + 1) + " has invalid dates");
      return;
    }
    if (dates.has(row.signalDate)) errors.push("DSR requires one portfolio return observation per period; duplicate signalDate " + row.signalDate);
    dates.add(row.signalDate);
    if (index > 0 && rows[index - 1].labelEndDate >= row.signalDate) errors.push("periodic return intervals must be strictly non-overlapping");
    if (Object.keys(row.returnsByTrial ?? {}).sort().join("|") !== readiness.trialIds.join("|")) {
      errors.push("period " + row.observationId + " does not contain the exact registered family columns");
    }
  });
  if (dates.size < 30) errors.push("DSR requires at least 30 unique periodic observations");
  const trialCount = readiness.trialIds.length;
  if (Array.isArray(rows) && trialCount >= 2 && rows.length < minimumPeriodsForFullRankTrialCorrelation(trialCount)) {
    errors.push("sample length must exceed the registered trial count to permit a full-rank common-sample correlation matrix");
  }
  return { errors, protocol: protocols[0] ?? null };
}

export function estimateTrialFamilyDsr(registry, matrix) {
  const readiness = reportTrialReturnMatrixAvailability(registry, matrix);
  if (readiness.status !== "complete_common_sample_matrix_ready_for_split_research" || readiness.errors.length) {
    throw new Error("DSR requires a complete registry-bound common-sample return matrix: " + [...readiness.errors, readiness.status].join("; "));
  }
  if ((readiness.invalidatedTrialIds ?? []).length) {
    throw new Error("DSR is blocked while registered family members are invalidated; resolve validity without silently removing trials");
  }
  const validated = validateMatrixAndProtocol(registry, matrix, readiness);
  if (validated.errors.length) throw new Error("DSR input contract failed: " + validated.errors.join("; "));
  const trialIds = [...readiness.trialIds];
  const seriesByTrial = Object.fromEntries(trialIds.map(id => [id, matrix.observations.map(row => row.returnsByTrial[id])]));
  const statistics = trialIds.map(trialId => ({ trialId, ...moments(seriesByTrial[trialId]) }));
  const bestSharpe = Math.max(...statistics.map(item => item.sharpe));
  const selected = statistics.filter(item => item.sharpe === bestSharpe).sort((a, b) => a.trialId.localeCompare(b.trialId))[0];
  const effective = estimateEffectiveTrials(seriesByTrial, trialIds);
  const varianceAcrossTrialSharpe = statistics.reduce((sum, item) => sum + (item.sharpe - statistics.reduce((s, row) => s + row.sharpe, 0) / statistics.length) ** 2, 0) / (statistics.length - 1);
  const result = computeDeflatedSharpeRatio({
    observedSharpe: selected.sharpe,
    varianceAcrossTrialSharpe,
    independentTrialCount: effective.effectiveTrialCount,
    sampleSize: matrix.observations.length,
    skewness: selected.skewness,
    kurtosis: selected.kurtosis,
    nullSharpe: validated.protocol.nullSharpe
  });
  return {
    schemaVersion: 1,
    status: "deflated_sharpe_ratio_research_only",
    family: {
      familyId: matrix.familyId,
      trialIds,
      trialCount: trialIds.length,
      registryHeadHash: matrix.registryHeadHash,
      dataSnapshotSha256: matrix.dataSnapshotSha256,
      universeDefinitionSha256: matrix.universeDefinitionSha256,
      observationCount: matrix.observations.length,
      frequency: matrix.frequency,
      returnBasis: matrix.returnBasis,
      currency: matrix.currency
    },
    selection: {
      selectedTrialId: selected.trialId,
      selectionMetric: "highest observed per-period Sharpe ratio",
      observedSharpePerPeriod: selected.sharpe,
      sampleMeanNetReturn: selected.mean,
      sampleStandardDeviation: selected.standardDeviation,
      skewness: selected.skewness,
      pearsonKurtosis: selected.kurtosis
    },
    multiplicity: {
      registeredTrialCount: trialIds.length,
      averagePairwiseCorrelation: effective.averageCorrelation,
      effectiveIndependentTrialCount: effective.effectiveTrialCount,
      method: "N_hat = rho_bar + (1 - rho_bar) * M, using equal-weighted average pairwise correlation (Bailey-López de Prado, Eq. 9).",
      varianceAcrossTrialSharpe,
      correlationMatrix: effective.correlationMatrix
    },
    estimand: {
      dsr: result.dsr,
      zScore: result.zScore,
      expectedMaximumSharpePerPeriod: result.expectedMaximumSharpe,
      extremeValueMultiplier: result.extremeValueMultiplier,
      sampleSize: matrix.observations.length,
      nullSharpePerPeriod: validated.protocol.nullSharpe
    },
    protocol: {
      selectionMetric: validated.protocol.selectionMetric,
      independentTrialCountMethod: validated.protocol.independentTrialCountMethod,
      minimumObservations: validated.protocol.minimumObservations,
      sharpeBasis: "Non-annualized per-period Sharpe ratio; all return observations are common-period, portfolio-level and net of costs.",
      moments: "Population central-moment skewness and Pearson kurtosis are estimated from the selected trial's periodic net-return series.",
      correlation: "The implied independent trial count follows the paper's equal-weighted average-correlation interpolation. It captures linear dependence only; short-sample and non-positive-definite matrices fail closed.",
      temporalDependence: "No serial-autocorrelation, volatility-clustering, heteroskedasticity or effective-time-sample-size correction is performed. Non-overlapping return intervals do not establish independent observations; DSR is conditional and must not guide decisions unless IID/time-dependence assumptions are independently justified.",
      inference: "DSR is a conditional probability that the selected strategy's true Sharpe exceeds the preregistered null threshold under the model assumptions; it is not a p-value for positive net profit or proof of future performance."
    },
    decision: "Research-only DSR diagnostic. No strategy ranking, BUY signal, short-selling, leverage, execution, holdout access or production eligibility is produced."
  };
}

async function main() {
  const args = process.argv.slice(2);
  const value = (key, fallback) => { const index = args.indexOf(key); return index >= 0 ? args[index + 1] : fallback; };
  const registry = JSON.parse(await readFile(resolve(value("--registry", "data/research/experiment-trial-registry.json")), "utf8"));
  let matrix = null;
  try { matrix = JSON.parse(await readFile(resolve(value("--matrix", "data/research/trial-return-matrix.json")), "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const readiness = reportTrialReturnMatrixAvailability(registry, matrix);
  let report;
  if (readiness.status === "matrix_not_available_no_prospective_trials" && !matrix) {
    report = {
      schemaVersion: 1,
      status: "no_prospective_trial_family_available",
      estimand: { dsr: null, expectedMaximumSharpePerPeriod: null },
      biasAssessment: { status: "not_estimable", pbo: null, dsr: null, reason: "The prospective registry is empty; no Sharpe-return matrix exists." },
      decision: "No DSR estimate or strategy approval is available."
    };
  } else {
    report = estimateTrialFamilyDsr(registry, matrix);
  }
  const output = resolve(value("--out", "/tmp/egx-dsr-estimate.json"));
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({ output, status: report.status, dsr: report.estimand?.dsr ?? null, selectedTrialId: report.selection?.selectedTrialId ?? null }, null, 2));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main().catch(error => { console.error(error); process.exitCode = 1; });
