/* Cross-sectional ticker holdout validation with strict forward chronology. */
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
    const sampleId = String(sample.sampleId ?? "").trim();
    const ticker = String(sample.ticker ?? "").trim().toUpperCase();
    if (!sampleId.trim()) throw new Error(`sample ${index} requires sampleId`);
    if (ids.has(sampleId)) throw new Error(`duplicate sampleId: ${sampleId}`);
    ids.add(sampleId);
    if (!ticker) throw new Error(`sample ${sampleId} requires ticker`);
    if (!validDate(sample.signalDate) || !validDate(sample.labelEndDate)) throw new Error(`sample ${sampleId} has invalid dates`);
    if (sample.labelEndDate < sample.signalDate) throw new Error(`sample ${sampleId} labelEndDate precedes signalDate`);
    const sector = typeof sample.sector === "string" && sample.sector.trim() ? sample.sector.trim() : null;
    return { ...sample, sampleId, ticker, sector };
  }).sort((a,b) => a.signalDate.localeCompare(b.signalDate) || a.ticker.localeCompare(b.ticker) || a.sampleId.localeCompare(b.sampleId));
}

function summarizeClusters(rows, key) {
  const counts = new Map();
  for (const row of rows) {
    const value = key === "signalDate" ? row.signalDate : row.sector;
    if (value === null || value === undefined) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const entries = [...counts].map(([value, count]) => ({ value, count })).sort((a,b) => b.count - a.count || String(a.value).localeCompare(String(b.value)));
  const total = entries.reduce((sum, item) => sum + item.count, 0);
  return {
    clusterCount: entries.length,
    clusteredSampleCount: total,
    unclusteredSampleCount: rows.length - total,
    largestClusterCount: entries[0]?.count ?? 0,
    largestClusterShare: total ? Number(((entries[0]?.count ?? 0) / total).toFixed(6)) : null,
    clusters: entries
  };
}

function normalizeFolds(folds) {
  if (!Array.isArray(folds) || folds.length === 0) throw new Error("folds must be a non-empty array");
  const ids = new Set();
  let previousTestEnd = null;
  return folds.map((fold, index) => {
    if (!fold || typeof fold !== "object") throw new Error(`fold ${index} must be an object`);
    const foldId = String(fold.foldId ?? `ticker_holdout_${String(index + 1).padStart(3,"0")}`);
    if (!foldId.trim() || ids.has(foldId)) throw new Error(`foldId must be non-empty and unique: ${foldId}`);
    ids.add(foldId);
    for (const key of ["trainStartDate","trainEndDate","testStartDate","testEndDate"]) {
      if (!validDate(fold[key])) throw new Error(`fold ${foldId} has invalid ${key}`);
    }
    if (fold.trainStartDate > fold.trainEndDate) throw new Error(`fold ${foldId} train window is reversed`);
    if (fold.trainEndDate >= fold.testStartDate) throw new Error(`fold ${foldId} must train strictly before testStartDate`);
    if (fold.testStartDate > fold.testEndDate) throw new Error(`fold ${foldId} test window is reversed`);
    if (previousTestEnd !== null && fold.testStartDate <= previousTestEnd) throw new Error("test windows must be strictly chronological and non-overlapping");
    previousTestEnd = fold.testEndDate;
    if (!Array.isArray(fold.testTickers) || fold.testTickers.length === 0) throw new Error(`fold ${foldId} requires testTickers`);
    const testTickers = fold.testTickers.map(value => String(value ?? "").trim().toUpperCase());
    if (testTickers.some(value => !value) || new Set(testTickers).size !== testTickers.length) throw new Error(`fold ${foldId} testTickers must be non-empty and unique`);
    return { foldId, trainStartDate:fold.trainStartDate, trainEndDate:fold.trainEndDate,
      testStartDate:fold.testStartDate, testEndDate:fold.testEndDate, testTickers };
  });
}

export function buildTickerHoldoutWalkForwardSplits(samples, { folds, embargoDays = 5, minTrainSamples = 1, minTestSamples = 1 } = {}) {
  if (!Number.isInteger(embargoDays) || embargoDays < 0 || embargoDays > 365) throw new Error("embargoDays must be an integer from 0 to 365");
  for (const [name,value] of [["minTrainSamples",minTrainSamples],["minTestSamples",minTestSamples]]) {
    if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a positive integer`);
  }
  const rows = normalizeSamples(samples);
  const windows = normalizeFolds(folds);
  const knownTickers = new Set(rows.map(row => row.ticker));
  const rowById = new Map(rows.map(row => [row.sampleId, row]));
  const splits = windows.map((fold, foldIndex) => {
    const unknown = fold.testTickers.filter(ticker => !knownTickers.has(ticker));
    if (unknown.length) throw new Error(`fold ${fold.foldId} references unknown test tickers: ${unknown.join(", ")}`);
    const heldOut = new Set(fold.testTickers);
    const test = rows.filter(row => heldOut.has(row.ticker) && row.signalDate >= fold.testStartDate && row.signalDate <= fold.testEndDate);
    const candidates = rows.filter(row => !heldOut.has(row.ticker) && row.signalDate >= fold.trainStartDate && row.signalDate <= fold.trainEndDate);
    const embargoCutoff = addDays(fold.testStartDate, -embargoDays);
    const train = [], purged = [], embargoed = [];
    for (const row of candidates) {
      if (row.labelEndDate >= fold.testStartDate) purged.push(row.sampleId);
      else if (embargoDays > 0 && row.labelEndDate >= embargoCutoff) embargoed.push(row.sampleId);
      else train.push(row.sampleId);
    }
    const trainRows = train.map(id => rowById.get(id));
    const trainTickers = [...new Set(trainRows.map(row => row.ticker))].sort();
    const testTickers = [...new Set(test.map(row => row.ticker))].sort();
    const tickerLeakage = trainTickers.some(ticker => heldOut.has(ticker));
    const leakageFree = !tickerLeakage && train.every(id => {
      const row = rowById.get(id);
      return row.signalDate <= fold.trainEndDate && row.labelEndDate < embargoCutoff && row.signalDate < fold.testStartDate;
    });
    const testLabelEndDate = test.reduce((latest,row) => row.labelEndDate > latest ? row.labelEndDate : latest, test[0]?.labelEndDate ?? null);
    const laterWindows = windows.slice(foldIndex + 1);
    const testLabelOverlapWithLaterFolds = test.filter(row =>
      laterWindows.some(later => row.signalDate <= later.testEndDate && row.labelEndDate >= later.testStartDate)
    ).map(row => row.sampleId);
    return {
      splitId:fold.foldId,
      windows:{trainStartDate:fold.trainStartDate,trainEndDate:fold.trainEndDate,testStartDate:fold.testStartDate,testEndDate:fold.testEndDate,embargoCutoffDateExclusive:embargoCutoff,testLabelEndDate},
      heldOutTickers:[...fold.testTickers].sort(),
      trainTickers,
      testTickers,
      dependenceDiagnostics: {
        signalDateClusters: summarizeClusters(test, "signalDate"),
        sectorClusters: summarizeClusters(test, "sector"),
        interpretation: "Date and sector concentration diagnostics only; they do not estimate independent sample size or correct uncertainty."
      },
      testLabelOverlapWithLaterFolds,
      sampleCounts:{trainCandidates:candidates.length,train:train.length,test:test.length,purged:purged.length,embargoed:embargoed.length},
      trainSampleIds:train,
      testSampleIds:test.map(row=>row.sampleId),
      purgedSampleIds:purged,
      embargoedSampleIds:embargoed,
      tickerLeakage,
      leakageFree,
      eligible:leakageFree && train.length >= minTrainSamples && test.length >= minTestSamples && testTickers.length === heldOut.size
    };
  });
  return {
    schemaVersion:1,
    status:"ticker_holdout_forward_walk_forward_split_plan_research_only",
    protocol:{
      generalization:"Every test ticker is excluded from the complete training set for that fold, not merely from the same date window.",
      chronology:"Training signals are restricted to trainStartDate..trainEndDate, strictly before testStartDate; test signals are restricted to testStartDate..testEndDate.",
      labelPurging:"Training samples whose inclusive label interval reaches testStartDate are purged.",
      embargo:`After purging, training samples whose labelEndDate falls within the ${embargoDays}-calendar-day pre-test embargo are excluded.`,
      dependence:"This evaluates transfer to held-out instruments under a forward time window. Shared market dates, sectors, news and macro conditions still induce cross-sectional dependence; date/sector clustering or block resampling is required for inferential claims.",
      distinction:"This is not ordinary chronological walk-forward validation and is not a substitute for time-only CPCV."
    },
    dataset:{sampleCount:rows.length,uniqueSignalDates:new Set(rows.map(row=>row.signalDate)).size,uniqueTickers:knownTickers.size},
    configuration:{embargoDays,minTrainSamples,minTestSamples,foldCount:splits.length},
    summary:{eligibleFolds:splits.filter(split=>split.eligible).length,ineligibleFolds:splits.filter(split=>!split.eligible).length,leakageViolations:splits.filter(split=>!split.leakageFree).length,tickerLeakageFolds:splits.filter(split=>split.tickerLeakage).length,testSamplesWithLaterFoldLabelOverlap:splits.reduce((sum,split)=>sum+split.testLabelOverlapWithLaterFolds.length,0),totalTrainSamples:splits.reduce((sum,split)=>sum+split.sampleCounts.train,0),totalTestSamples:splits.reduce((sum,split)=>sum+split.sampleCounts.test,0)},
    performanceAssessment:{status:"not_computed",metrics:null,reason:"A split plan does not fit models, generate predictions, calculate returns or estimate performance."},
    decision:"Research-only split plan. No model performance, predictive edge, BUY signal or production eligibility is produced.",
    splits
  };
}
