/* Forward-only walk-forward split planning for dated, forward-labelled research samples. */
const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
};
const addDays = (value, days) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

function normalizeSamples(samples) {
  if (!Array.isArray(samples) || samples.length === 0) throw new Error("samples must be a non-empty array");
  const ids = new Set();
  return samples.map((sample, index) => {
    if (!sample || typeof sample !== "object") throw new Error(`sample ${index} must be an object`);
    const sampleId = String(sample.sampleId ?? "");
    if (!sampleId.trim()) throw new Error(`sample ${index} requires sampleId`);
    if (ids.has(sampleId)) throw new Error(`duplicate sampleId: ${sampleId}`);
    ids.add(sampleId);
    if (!validDate(sample.signalDate) || !validDate(sample.labelEndDate)) throw new Error(`sample ${sampleId} has invalid dates`);
    if (sample.labelEndDate < sample.signalDate) throw new Error(`sample ${sampleId} labelEndDate precedes signalDate`);
    return { ...sample, sampleId };
  }).sort((a, b) => a.signalDate.localeCompare(b.signalDate) ||
    String(a.ticker ?? "").localeCompare(String(b.ticker ?? "")) || a.sampleId.localeCompare(b.sampleId));
}

function normalizeFolds(folds) {
  if (!Array.isArray(folds) || folds.length === 0) throw new Error("folds must be a non-empty array");
  const ids = new Set();
  let previousTestEnd = null;
  return folds.map((fold, index) => {
    if (!fold || typeof fold !== "object") throw new Error(`fold ${index} must be an object`);
    const foldId = String(fold.foldId ?? `wf_${String(index + 1).padStart(3, "0")}`);
    if (!foldId.trim() || ids.has(foldId)) throw new Error(`foldId must be non-empty and unique: ${foldId}`);
    ids.add(foldId);
    for (const key of ["trainStartDate", "trainEndDate", "testStartDate", "testEndDate"]) {
      if (!validDate(fold[key])) throw new Error(`fold ${foldId} has invalid ${key}`);
    }
    if (fold.trainStartDate > fold.trainEndDate) throw new Error(`fold ${foldId} train window is reversed`);
    if (fold.trainEndDate >= fold.testStartDate) throw new Error(`fold ${foldId} must train strictly before testStartDate`);
    if (fold.testStartDate > fold.testEndDate) throw new Error(`fold ${foldId} test window is reversed`);
    if (previousTestEnd !== null && fold.testStartDate <= previousTestEnd) {
      throw new Error("test windows must be strictly chronological and non-overlapping");
    }
    previousTestEnd = fold.testEndDate;
    return { foldId, trainStartDate: fold.trainStartDate, trainEndDate: fold.trainEndDate,
      testStartDate: fold.testStartDate, testEndDate: fold.testEndDate };
  });
}

export function buildForwardOnlyWalkForwardSplits(samples, {
  folds, embargoDays = 5, minTrainSamples = 1, minTestSamples = 1
} = {}) {
  if (!Number.isInteger(embargoDays) || embargoDays < 0 || embargoDays > 365) {
    throw new Error("embargoDays must be an integer from 0 to 365");
  }
  for (const [name, value] of [["minTrainSamples", minTrainSamples], ["minTestSamples", minTestSamples]]) {
    if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a positive integer`);
  }
  const rows = normalizeSamples(samples);
  const windows = normalizeFolds(folds);
  const splits = windows.map(fold => {
    const trainCandidates = rows.filter(row =>
      row.signalDate >= fold.trainStartDate && row.signalDate <= fold.trainEndDate);
    const test = rows.filter(row =>
      row.signalDate >= fold.testStartDate && row.signalDate <= fold.testEndDate);
    const embargoCutoff = addDays(fold.testStartDate, -embargoDays);
    const train = [], purged = [], embargoed = [];
    for (const row of trainCandidates) {
      if (row.labelEndDate >= fold.testStartDate) {
        purged.push(row.sampleId);
      } else if (embargoDays > 0 && row.labelEndDate >= embargoCutoff) {
        embargoed.push(row.sampleId);
      } else {
        train.push(row.sampleId);
      }
    }
    const testLabelEndDate = test.reduce((latest, row) =>
      row.labelEndDate > latest ? row.labelEndDate : latest, test[0]?.labelEndDate ?? null);
    const leakageFree = train.every(id => {
      const row = rows.find(item => item.sampleId === id);
      return row.signalDate <= fold.trainEndDate &&
        row.labelEndDate < embargoCutoff &&
        row.signalDate < fold.testStartDate;
    });
    const sampleCounts = {
      trainCandidates: trainCandidates.length, train: train.length, test: test.length,
      purged: purged.length, embargoed: embargoed.length
    };
    return {
      splitId: fold.foldId,
      windows: { trainStartDate: fold.trainStartDate, trainEndDate: fold.trainEndDate,
        testStartDate: fold.testStartDate, testEndDate: fold.testEndDate,
        embargoCutoffDateExclusive: embargoCutoff, testLabelEndDate },
      sampleCounts,
      trainSampleIds: train, testSampleIds: test.map(row => row.sampleId),
      purgedSampleIds: purged, embargoedSampleIds: embargoed,
      leakageFree,
      eligible: leakageFree && train.length >= minTrainSamples && test.length >= minTestSamples
    };
  });
  return {
    schemaVersion: 1,
    status: "forward_only_walk_forward_split_plan_research_only",
    protocol: {
      chronology: "Every training signal is dated no later than trainEndDate; every test signal is dated on or after testStartDate, and trainEndDate is strictly earlier than testStartDate.",
      labelPurging: "A candidate training sample is purged when its inclusive [signalDate,labelEndDate] outcome interval reaches or crosses testStartDate.",
      embargo: "After purging overlaps, exclude training samples whose labelEndDate is within the configured calendar-day embargo immediately before testStartDate.",
      direction: "Forward-only expanding or rolling windows are caller-defined; no training sample after the test window is admitted.",
      intervalConvention: "Inclusive ISO calendar-date labels; the embargo cutoff is exclusive for train labelEndDate."
    },
    dataset: {
      sampleCount: rows.length,
      uniqueSignalDates: new Set(rows.map(row => row.signalDate)).size,
      uniqueTickers: new Set(rows.map(row => row.ticker).filter(Boolean)).size
    },
    configuration: { embargoDays, minTrainSamples, minTestSamples, foldCount: splits.length },
    summary: {
      eligibleFolds: splits.filter(split => split.eligible).length,
      ineligibleFolds: splits.filter(split => !split.eligible).length,
      leakageViolations: splits.filter(split => !split.leakageFree).length,
      totalTrainSamples: splits.reduce((sum, split) => sum + split.sampleCounts.train, 0),
      totalTestSamples: splits.reduce((sum, split) => sum + split.sampleCounts.test, 0),
      totalPurgedSamples: splits.reduce((sum, split) => sum + split.sampleCounts.purged, 0),
      totalEmbargoedSamples: splits.reduce((sum, split) => sum + split.sampleCounts.embargoed, 0)
    },
    performanceAssessment: {
      status: "not_computed", metrics: null,
      reason: "A split plan does not fit models, generate predictions, calculate returns or estimate performance."
    },
    decision: "Research-only chronological split plan. No model performance, predictive edge, BUY signal or production eligibility is produced.",
    splits
  };
}
