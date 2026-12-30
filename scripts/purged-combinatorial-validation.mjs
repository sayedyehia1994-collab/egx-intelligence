import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { reportTrialReturnMatrixAvailability } from "./trial-return-matrix-audit.mjs";

const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
};
const addDays = (value, days) => {
  const d = new Date(`${value}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const combinations = (values, choose) => {
  const out = [];
  const visit = (start, picked) => {
    if (picked.length === choose) { out.push([...picked]); return; }
    for (let i = start; i <= values.length - (choose - picked.length); i++) {
      picked.push(values[i]); visit(i + 1, picked); picked.pop();
    }
  };
  visit(0, []);
  return out;
};
const chooseCount = (n,k,cap) => {
  let count=1;
  for(let i=1;i<=Math.min(k,n-k);i++){
    count=count*(n-i+1)/i;
    if(count>cap)return cap+1;
  }
  return Math.round(count);
};
const overlaps = (aStart, aEnd, bStart, bEnd) => aStart <= bEnd && aEnd >= bStart;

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
  }).sort((a,b) => a.signalDate.localeCompare(b.signalDate) ||
    String(a.ticker ?? "").localeCompare(String(b.ticker ?? "")) ||
    a.sampleId.localeCompare(b.sampleId));
}

function summarizeClusters(rows, key) {
  const counts = new Map();
  for (const row of rows) {
    const raw = key === "signalDate" ? row.signalDate : row[key];
    const value = typeof raw === "string" && raw.trim()
      ? (key === "ticker" ? raw.trim().toUpperCase() : raw.trim())
      : null;
    if (value === null) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const clusters = [...counts].map(([value,count])=>({value,count}))
    .sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value));
  const clusteredSampleCount=clusters.reduce((sum,item)=>sum+item.count,0);
  return {
    clusterCount:clusters.length,
    clusteredSampleCount,
    unclusteredSampleCount:rows.length-clusteredSampleCount,
    largestClusterCount:clusters[0]?.count??0,
    largestClusterShare:clusteredSampleCount?Number(((clusters[0]?.count??0)/clusteredSampleCount).toFixed(6)):null,
    clusters
  };
}

function makeGroups(samples, nGroups) {
  const dates = [...new Set(samples.map(x => x.signalDate))].sort();
  if (nGroups > dates.length) throw new Error("nGroups cannot exceed the number of unique signal dates");
  const groupByDate = new Map(dates.map((date,index) => [date, Math.min(nGroups - 1, Math.floor(index * nGroups / dates.length))]));
  const groups = Array.from({length:nGroups},(_,i)=>({groupId:i,signalDates:[],sampleIds:[]}));
  for (const sample of samples) {
    const groupId = groupByDate.get(sample.signalDate);
    const group = groups[groupId];
    if (!group.signalDates.includes(sample.signalDate)) group.signalDates.push(sample.signalDate);
    group.sampleIds.push(sample.sampleId);
  }
  return groups;
}

function testWindows(testGroups, sampleById) {
  const windows = testGroups.map(group => {
    const rows = group.sampleIds.map(id => sampleById.get(id));
    return {
      groupId:group.groupId,
      startDate:rows.reduce((v,x)=>x.signalDate<v?x.signalDate:v,rows[0].signalDate),
      endDate:rows.reduce((v,x)=>x.labelEndDate>v?x.labelEndDate:v,rows[0].labelEndDate)
    };
  }).sort((a,b)=>a.startDate.localeCompare(b.startDate));
  const merged = [];
  for (const window of windows) {
    const last = merged.at(-1);
    if (last && window.startDate <= last.endDate) {
      if (window.endDate > last.endDate) last.endDate = window.endDate;
      last.groupIds.push(window.groupId);
    } else merged.push({startDate:window.startDate,endDate:window.endDate,groupIds:[window.groupId]});
  }
  return merged;
}

export function buildPurgedCombinatorialSplits(samples, {
  nGroups=6, nTestGroups=2, embargoDays=5, maxSplits=2000
}={}) {
  if (!Number.isInteger(nGroups) || nGroups < 2 || nGroups > 1000) throw new Error("nGroups must be an integer from 2 to 1000");
  if (!Number.isInteger(nTestGroups) || nTestGroups < 1 || nTestGroups >= nGroups) throw new Error("nTestGroups must be an integer between 1 and nGroups-1");
  if (!Number.isInteger(embargoDays) || embargoDays < 0 || embargoDays > 365) throw new Error("embargoDays must be an integer from 0 to 365");
  if (!Number.isInteger(maxSplits) || maxSplits < 1) throw new Error("maxSplits must be a positive integer");
  const rows = normalizeSamples(samples);
  const groups = makeGroups(rows,nGroups);
  const plannedSplitCount = chooseCount(nGroups,nTestGroups,maxSplits);
  if (plannedSplitCount > maxSplits) throw new Error(`planned split count exceeds maxSplits ${maxSplits}`);
  const testCombinations = combinations(groups,nTestGroups);
  const sampleById = new Map(rows.map(x=>[x.sampleId,x]));
  const splits = testCombinations.map((selected,ordinal) => {
    const testGroupIds = selected.map(x=>x.groupId);
    const testIds = new Set(selected.flatMap(x=>x.sampleIds));
    const windows = testWindows(selected,sampleById);
    const purged=[],embargoed=[],train=[];
    for (const sample of rows) {
      if (testIds.has(sample.sampleId)) continue;
      const overlapsTest = windows.some(w=>overlaps(sample.signalDate,sample.labelEndDate,w.startDate,w.endDate));
      if (overlapsTest) { purged.push(sample.sampleId); continue; }
      const inEmbargo = windows.some(w=>sample.signalDate>w.endDate && sample.signalDate<=addDays(w.endDate,embargoDays));
      if (inEmbargo) { embargoed.push(sample.sampleId); continue; }
      train.push(sample.sampleId);
    }
    const trainRows=train.map(id=>sampleById.get(id));
    const testRows=[...testIds].map(id=>sampleById.get(id));
    const dependenceDiagnostics={
      trainTickerClusters:summarizeClusters(trainRows,"ticker"),
      testTickerClusters:summarizeClusters(testRows,"ticker"),
      testSignalDateClusters:summarizeClusters(testRows,"signalDate"),
      testSectorClusters:summarizeClusters(testRows,"sector"),
      interpretation:"Ticker, signal-date and optional sector concentration diagnostics only; these do not correct statistical uncertainty or establish independent samples."
    };
    const leakageFree = train.every(id => {
      const sample=sampleById.get(id);
      return !windows.some(w=>overlaps(sample.signalDate,sample.labelEndDate,w.startDate,w.endDate) ||
        (sample.signalDate>w.endDate && sample.signalDate<=addDays(w.endDate,embargoDays)));
    });
    return {
      splitId:`cpcv_${String(ordinal+1).padStart(4,"0")}`,
      testGroupIds, testWindows:windows, dependenceDiagnostics,
      sampleCounts:{total:rows.length,train:train.length,test:testIds.size,purged:purged.length,embargoed:embargoed.length},
      trainSampleIds:train,testSampleIds:[...testIds].sort(),purgedSampleIds:purged,embargoedSampleIds:embargoed,
      leakageFree,eligible:leakageFree&&train.length>0&&testIds.size>0
    };
  });
  return {
    schemaVersion:1,
    status:"purged_combinatorial_split_plan_research_only",
    protocol:{
      grouping:"Contiguous chronological groups by unique signalDate; all same-date samples stay in the same group.",
      dependence:"Per-split ticker, signal-date and optional sector concentration are reported as diagnostics only; they do not correct uncertainty or establish cross-sectional independence.",
      testSelection:`All combinations of ${nTestGroups} test groups from ${nGroups} groups.`,
      purge:"Remove any training sample whose [signalDate,labelEndDate] interval overlaps a selected test window [min test signalDate,max test labelEndDate].",
      embargo:`After each merged test window, exclude training samples with signalDate in the next ${embargoDays} calendar days.`,
      intervalConvention:"Inclusive calendar-date intervals.",
      pbo:"Not computed; this artifact only defines leakage-controlled splits and does not contain a complete trial-return matrix."
    },
    dataset:{sampleCount:rows.length,uniqueSignalDates:new Set(rows.map(x=>x.signalDate)).size,uniqueTickers:new Set(rows.map(x=>typeof x.ticker==="string"?x.ticker.trim().toUpperCase():null).filter(Boolean)).size},
    configuration:{nGroups,nTestGroups,embargoDays,splitCount:splits.length,maxSplits},
    groups,
    summary:{
      eligibleSplits:splits.filter(x=>x.eligible).length,
      leakageViolations:splits.filter(x=>!x.leakageFree).length,
      minTrainSamples:Math.min(...splits.map(x=>x.sampleCounts.train)),
      maxPurgedSamples:Math.max(...splits.map(x=>x.sampleCounts.purged)),
      maxEmbargoedSamples:Math.max(...splits.map(x=>x.sampleCounts.embargoed))
    },
    biasAssessment:{
      status:"not_estimable",
      pbo:null,
      dsr:null,
      reason:"A split plan alone is not a trial-return matrix and cannot estimate selection bias or risk-adjusted performance."
    },
    splits,
    decision:"No PBO/DSR estimate, BUY signal or production eligibility is produced by this split plan."
  };
}

export function buildTrialFamilyPurgedSplits(registry, matrix, options = {}) {
  const readiness = reportTrialReturnMatrixAvailability(registry, matrix);
  if (readiness.status !== "complete_common_sample_matrix_ready_for_split_research" || readiness.errors.length) {
    throw new Error("trial-family CPCV requires a complete, registry-bound common-sample matrix: " + [...readiness.errors, readiness.status].join("; "));
  }
  const samples = matrix.observations.map(row => ({
    sampleId: row.observationId,
    signalDate: row.signalDate,
    labelEndDate: row.labelEndDate
  }));
  const splitPlan = buildPurgedCombinatorialSplits(samples, options);
  return {
    ...splitPlan,
    status: "trial_family_purged_combinatorial_split_plan_research_only",
    trialFamily: {
      familyId: matrix.familyId,
      trialIds: [...readiness.trialIds],
      registryHeadHash: matrix.registryHeadHash,
      dataSnapshotSha256: matrix.dataSnapshotSha256,
      universeDefinitionSha256: matrix.universeDefinitionSha256,
      returnBasis: matrix.returnBasis,
      frequency: matrix.frequency,
      currency: matrix.currency,
      commonObservationCount: matrix.observations.length,
      returnMatrixBinding: "Each split's trainSampleIds/testSampleIds map exactly to matrix observations[].observationId; returnsByTrial columns remain aligned to trialIds."
    },
    biasAssessment: {
      status: "not_estimable",
      pbo: null,
      dsr: null,
      reason: "Purged splits are bound to a prospective trial family, but no split-wise performance matrix or CSCV/PBO estimator has been computed."
    },
    decision: "Research-only split plan. No PBO/DSR estimate, holdout access, BUY signal or production eligibility is authorized."
  };
}

async function main() {
  const args=process.argv.slice(2),value=(key,fallback)=>{const i=args.indexOf(key);return i>=0?args[i+1]:fallback;};
  const output=resolve(value("--out","/tmp/egx-trial-family-cpcv.json"));
  const registryPath=value("--registry",null),matrixPath=value("--matrix",null);
  let report;
  if (registryPath) {
    const registry=JSON.parse(await readFile(resolve(registryPath),"utf8"));
    let matrix=null;
    if (matrixPath) {
      try { matrix=JSON.parse(await readFile(resolve(matrixPath),"utf8")); }
      catch(error) { if (error.code!=="ENOENT") throw error; }
    }
    const registryReadiness=reportTrialReturnMatrixAvailability(registry,matrix);
    if (registryReadiness.errors.length) throw new Error("trial-family readiness check failed: "+registryReadiness.errors.join("; "));
    if (!Array.isArray(registry.events) || registry.events.length===0) {
      if (matrix) throw new Error("a return matrix cannot be consumed when no prospective trials are registered");
      report={schemaVersion:1,status:"no_prospective_trial_family_available",trialFamily:null,configuration:null,splits:[],biasAssessment:{status:"not_estimable",pbo:null,dsr:null,reason:"The prospective trial registry is empty; no trial-family CPCV splits are expected."},decision:"No trial-family CPCV plan, PBO/DSR estimate, holdout access or strategy approval is available."};
    } else {
      if (!matrix) throw new Error("registered prospective trials require a complete return matrix before CPCV");
      report=buildTrialFamilyPurgedSplits(registry,matrix,{nGroups:Number(value("--groups",6)),nTestGroups:Number(value("--test-groups",2)),embargoDays:Number(value("--embargo-days",5)),maxSplits:Number(value("--max-splits",2000))});
    }
  } else {
    const input=resolve(value("--input","data/research/validation-samples.json"));
    const source=JSON.parse(await readFile(input,"utf8"));
    report=buildPurgedCombinatorialSplits(source.samples ?? source,{nGroups:Number(value("--groups",6)),nTestGroups:Number(value("--test-groups",2)),embargoDays:Number(value("--embargo-days",5)),maxSplits:Number(value("--max-splits",2000))});
  }
  await mkdir(dirname(output),{recursive:true});
  await writeFile(output,JSON.stringify(report,null,2)+"\n",{flag:"wx"});
  console.log(JSON.stringify({output,status:report.status,trialFamily:report.trialFamily??null,configuration:report.configuration??null,splitCount:report.splits?.length??0,biasAssessment:report.biasAssessment},null,2));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))main().catch(error=>{console.error(error);process.exitCode=1;});