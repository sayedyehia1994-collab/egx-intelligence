import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { buildPurgedCombinatorialSplits } from "./purged-combinatorial-validation.mjs";

const date = index => new Date(Date.UTC(2027,0,1+index)).toISOString().slice(0,10);
const samples=Array.from({length:24},(_,i)=>({
  sampleId:`S${String(i).padStart(2,"0")}`,
  ticker:`T${i%3}`,
  sector:["Banks","Industrials","Consumer"][i%3],
  signalDate:date(i),
  labelEndDate:date(i+2)
}));
const report=buildPurgedCombinatorialSplits(samples,{nGroups:4,nTestGroups:1,embargoDays:2});
assert.equal(report.status,"purged_combinatorial_split_plan_research_only");
assert.equal(report.configuration.splitCount,4);
assert.equal(report.groups.length,4);
assert.equal(report.dataset.uniqueTickers,3,"ticker metadata counts must be case/whitespace normalized");
const sameDateReport=buildPurgedCombinatorialSplits([
  ...samples,
  {sampleId:"S00B",ticker:"T9",signalDate:date(0),labelEndDate:date(1)}
],{nGroups:4,nTestGroups:1,embargoDays:2});
assert.ok(sameDateReport.groups[0].sampleIds.includes("S00"));
assert.ok(sameDateReport.groups[0].sampleIds.includes("S00B"),"same-session observations must remain in one time group");
assert.equal(report.summary.leakageViolations,0);
assert.equal(report.summary.eligibleSplits,4);
assert.equal(report.splits[0].dependenceDiagnostics.testTickerClusters.clusterCount,3);
assert.equal(report.splits[0].dependenceDiagnostics.testSignalDateClusters.clusterCount,6);
assert.equal(report.splits[0].dependenceDiagnostics.testSectorClusters.clusterCount,3);
assert.equal(report.splits[0].dependenceDiagnostics.testTickerClusters.largestClusterShare,Number((1/3).toFixed(6)));
assert.equal(report.biasAssessment.status,"not_estimable");
assert.equal(report.biasAssessment.pbo,null);
assert.equal(report.biasAssessment.dsr,null);
assert.equal(report.splits[0].testGroupIds[0],0);
assert.ok(report.splits[0].purgedSampleIds.includes("S06"),"label intervals crossing the test window must be purged");
assert.ok(report.splits[0].embargoedSampleIds.includes("S08"),"post-test observations inside embargo must be excluded");
assert.ok(report.splits[0].trainSampleIds.includes("S10"),"observations beyond embargo should remain train-eligible");
for(const split of report.splits){
  const train=new Set(split.trainSampleIds),test=new Set(split.testSampleIds);
  assert.equal([...train].some(id=>test.has(id)),false);
  assert.equal(split.leakageFree,true);
}
assert.throws(()=>buildPurgedCombinatorialSplits(samples,{nGroups:1}),/nGroups/);
assert.throws(()=>buildPurgedCombinatorialSplits(samples,{nGroups:4,nTestGroups:4}),/nTestGroups/);
assert.throws(()=>buildPurgedCombinatorialSplits(samples,{nGroups:4,embargoDays:366}),/embargoDays/);
assert.throws(()=>buildPurgedCombinatorialSplits([...samples,samples[0]],{nGroups:4}),/duplicate sampleId/);
assert.throws(()=>buildPurgedCombinatorialSplits([{sampleId:"X",signalDate:"2027-02-30",labelEndDate:"2027-03-01"}],{nGroups:2,nTestGroups:1}),/invalid dates/);
assert.throws(()=>buildPurgedCombinatorialSplits([{sampleId:"year-zero",signalDate:"0000-01-01",labelEndDate:"0000-01-02"}],{nGroups:2,nTestGroups:1}),/invalid dates/);
const yearOnePlan=buildPurgedCombinatorialSplits([
  {sampleId:"year-one-train",signalDate:"0001-01-01",labelEndDate:"0001-01-02"},
  {sampleId:"year-one-test",signalDate:"0001-01-05",labelEndDate:"0001-01-06"}
],{nGroups:2,nTestGroups:1,embargoDays:0});
assert.equal(yearOnePlan.dataset.uniqueSignalDates,2,"Gregorian year 0001 must remain valid in CPCV planning");
assert.equal(yearOnePlan.summary.leakageViolations,0);
assert.throws(()=>buildPurgedCombinatorialSplits([{sampleId:"X",signalDate:"2027-03-02",labelEndDate:"2027-03-01"}],{nGroups:2,nTestGroups:1}),/precedes/);
assert.throws(()=>buildPurgedCombinatorialSplits(samples,{nGroups:4,nTestGroups:2,maxSplits:5}),/exceeds maxSplits/);
assert.throws(()=>buildPurgedCombinatorialSplits(samples,{nGroups:4,nTestGroups:2,maxSplits:0}),/maxSplits/);

const tempDir=mkdtempSync(join(tmpdir(),"egx-cpcv-invalid-registry-"));
try {
  const registryPath=join(tempDir,"registry.json");
  writeFileSync(registryPath,JSON.stringify({
    schemaVersion:1,registryId:"invalid-registry",
    policy:{captureMode:"prospective_only",holdoutMustBeUntouched:true},events:[]
  }));
  const cli=spawnSync(process.execPath,[resolve("scripts/purged-combinatorial-validation.mjs"),"--registry",registryPath],{encoding:"utf8"});
  assert.notEqual(cli.status,0,"CPCV CLI must reject a malformed empty registry");
  assert.match(cli.stderr,/trial-family readiness check failed/);
} finally {
  rmSync(tempDir,{recursive:true,force:true});
}

console.log("Purged combinatorial validation PASS: chronology, label-overlap purging, calendar embargo and split integrity.");
