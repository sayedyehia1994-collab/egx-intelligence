import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { auditTrialReturnMatrix, reportTrialReturnMatrixAvailability } from "./trial-return-matrix-audit.mjs";
import { appendRegistryEvent, sha256 } from "./experiment-trial-registry.mjs";
import { buildTrialFamilyPurgedSplits } from "./purged-combinatorial-validation.mjs";
const h="a".repeat(64),u="c".repeat(64),protocol={development:{startDate:"2019-01-01",endDate:"2020-12-31"},validation:{startDate:"2021-01-01",endDate:"2022-12-31"},holdout:{startDate:"2027-01-01",endDate:"2027-12-31",status:"not_accessed"},longOnly:true,leverage:false,automaticExecution:false,primaryMetric:"net_return",costBpsPerSide:25};
let registry={schemaVersion:1,registryId:"egx-intelligence-prospective-experiment-trials",policy:{activationDate:"2026-12-29",captureMode:"prospective_only",previouslyViewedThrough:"2026-12-27",longOnlyRequired:true,leverageAllowed:false,automaticExecutionAllowed:false,holdoutMustBeUntouched:true},events:[]};
const familyRegistrations=[];for(const [id,n] of [["TRIAL_A",1],["TRIAL_B",2]]){const p={trialId:id,familyId:"FAMILY_A",hypothesis:"Test a falsifiable momentum hypothesis "+n,strategyId:"long_momentum",codeCommit:"b".repeat(40),dataSnapshotSha256:h,universeDefinitionSha256:u,featureSet:["momentum20"],protocol:structuredClone(protocol),protocolHash:sha256(protocol)};familyRegistrations.push(p);registry=appendRegistryEvent(registry,"trial_registered",p,"2026-12-29T10:0"+n+":00.000Z");}for(const [index,p] of familyRegistrations.entries()){const minute=String(index+3).padStart(2,"0");registry=appendRegistryEvent(registry,"result_attached",{trialId:p.trialId,protocolHash:p.protocolHash,artifactSha256:"d".repeat(64),startedAt:"2026-12-29T10:"+minute+":00.000Z",completedAt:"2026-12-29T10:"+minute+":30.000Z",resultStatus:"complete",summary:{netReturn:0.1}},"2026-12-29T10:"+minute+":45.000Z");}
const emptyAvailability=reportTrialReturnMatrixAvailability({...registry,events:[]});assert.equal(emptyAvailability.status,"matrix_not_available_no_prospective_trials");assert.equal(emptyAvailability.matrix.trialCount,0);assert.equal(emptyAvailability.biasAssessment.pbo,null);const malformedEmpty=reportTrialReturnMatrixAvailability({schemaVersion:1,registryId:"wrong",policy:{captureMode:"prospective_only",holdoutMustBeUntouched:true},events:[]});assert.equal(malformedEmpty.status,"invalid_registry");assert.ok(malformedEmpty.errors.length>0);const missingAvailability=reportTrialReturnMatrixAvailability(registry);assert.equal(missingAvailability.status,"matrix_missing_for_registered_trials");assert.equal(missingAvailability.errors.length,1);const matrix={schemaVersion:1,familyId:"FAMILY_A",registryHeadHash:registry.events.at(-1).eventHash,dataSnapshotSha256:h,universeDefinitionSha256:u,returnBasis:"net_of_costs",frequency:"daily",currency:"EGP",observations:Array.from({length:8},(_,i)=>({observationId:"OBS_"+i,signalDate:"2021-01-"+String(i+1).padStart(2,"0"),labelEndDate:"2021-01-"+String(i+2).padStart(2,"0"),returnsByTrial:{TRIAL_A:0.01,TRIAL_B:0.012}}))};
const ready=auditTrialReturnMatrix(registry,matrix);assert.equal(ready.status,"complete_common_sample_matrix_ready_for_split_research");assert.equal(ready.estimableForPbo,false);assert.equal(ready.biasAssessment.pbo,null);assert.equal(ready.matrix.observedReturnCells,16);
const yearZeroMatrix=structuredClone(matrix);yearZeroMatrix.observations[0].signalDate="0000-01-01";assert.ok(auditTrialReturnMatrix(registry,yearZeroMatrix).errors.some(x=>x.includes("invalid dates")));
const familySplits=buildTrialFamilyPurgedSplits(registry,matrix,{nGroups:4,nTestGroups:1,embargoDays:0});
assert.equal(familySplits.status,"trial_family_purged_combinatorial_split_plan_research_only");
assert.deepEqual(familySplits.trialFamily.trialIds,["TRIAL_A","TRIAL_B"]);
assert.equal(familySplits.trialFamily.commonObservationCount,8);
assert.equal(familySplits.configuration.splitCount,4);
assert.ok(familySplits.splits.every(split=>split.trainSampleIds.every(id=>matrix.observations.some(row=>row.observationId===id))&&split.testSampleIds.every(id=>matrix.observations.some(row=>row.observationId===id))));
assert.equal(familySplits.biasAssessment.pbo,null);
const cliTemp=mkdtempSync(join(tmpdir(),"egx-cpcv-valid-family-"));
try {
 const registryPath=join(cliTemp,"registry.json"),matrixPath=join(cliTemp,"matrix.json"),outputPath=join(cliTemp,"cpcv.json");
 writeFileSync(registryPath,JSON.stringify(registry));
 writeFileSync(matrixPath,JSON.stringify(matrix));
 const cli=spawnSync(process.execPath,[resolve("scripts/purged-combinatorial-validation.mjs"),"--registry",registryPath,"--matrix",matrixPath,"--groups","4","--test-groups","1","--embargo-days","0","--out",outputPath],{encoding:"utf8"});
 assert.equal(cli.status,0,cli.stderr||cli.stdout);
 const cliReport=JSON.parse(readFileSync(outputPath,"utf8"));
 assert.equal(cliReport.status,"trial_family_purged_combinatorial_split_plan_research_only");
 assert.equal(cliReport.trialFamily.commonObservationCount,8);
} finally {
 rmSync(cliTemp,{recursive:true,force:true});
}

assert.throws(()=>buildTrialFamilyPurgedSplits({...registry,events:[]},matrix,{nGroups:4,nTestGroups:1}),/complete, registry-bound common-sample matrix/);
assert.throws(()=>buildTrialFamilyPurgedSplits(registry,{...matrix,observations:matrix.observations.map(row=>({...row,returnsByTrial:{TRIAL_A:row.returnsByTrial.TRIAL_A}}))},{nGroups:4,nTestGroups:1}),/complete, registry-bound common-sample matrix/);
const singleTrialRegistry=structuredClone(registry);singleTrialRegistry.events=[structuredClone(registry.events[0]),structuredClone(registry.events[2])];let singlePreviousHash="GENESIS";for(let i=0;i<singleTrialRegistry.events.length;i++){const event=singleTrialRegistry.events[i];event.sequence=i+1;event.previousHash=singlePreviousHash;event.eventHash=sha256({sequence:event.sequence,eventType:event.eventType,occurredAt:event.occurredAt,payload:event.payload,previousHash:event.previousHash});singlePreviousHash=event.eventHash;}const singleTrialMatrix=structuredClone(matrix);singleTrialMatrix.registryHeadHash=singleTrialRegistry.events.at(-1).eventHash;for(const row of singleTrialMatrix.observations)row.returnsByTrial={TRIAL_A:row.returnsByTrial.TRIAL_A};const singleTrial=auditTrialReturnMatrix(singleTrialRegistry,singleTrialMatrix);assert.equal(singleTrial.errors.length,0);assert.equal(singleTrial.status,"matrix_not_estimable_insufficient_trials");
const missing=structuredClone(matrix);delete missing.observations[0].returnsByTrial.TRIAL_B;assert.ok(auditTrialReturnMatrix(registry,missing).errors.some(x=>x.includes("missing or invalid")));
const stale={...matrix,registryHeadHash:"e".repeat(64)};assert.ok(auditTrialReturnMatrix(registry,stale).errors.some(x=>x.includes("registryHeadHash")));
const incomplete=structuredClone(registry);incomplete.events.pop();incomplete.events.at(-1).eventHash="f".repeat(64);assert.ok(auditTrialReturnMatrix(incomplete,matrix).errors.length);
assert.ok(auditTrialReturnMatrix(registry,{...matrix,familyId:"UNKNOWN"}).errors.some(x=>x.includes("no prospectively registered")));
const holdoutRows=structuredClone(matrix);holdoutRows.observations[0].signalDate="2027-01-01";holdoutRows.observations[0].labelEndDate="2027-01-02";assert.ok(auditTrialReturnMatrix(registry,holdoutRows).errors.some(x=>x.includes("outside the preregistered validation window")));
const validationMismatch=structuredClone(registry);validationMismatch.events[1].payload.protocol=structuredClone(validationMismatch.events[1].payload.protocol);validationMismatch.events[1].payload.protocol.validation.endDate="2022-11-30";validationMismatch.events[1].payload.protocolHash=sha256(validationMismatch.events[1].payload.protocol);for(let i=1;i<validationMismatch.events.length;i++){const e=validationMismatch.events[i];e.previousHash=validationMismatch.events[i-1].eventHash;const unsigned={sequence:e.sequence,eventType:e.eventType,occurredAt:e.occurredAt,payload:e.payload,previousHash:e.previousHash};e.eventHash=sha256(unsigned);}assert.ok(auditTrialReturnMatrix(validationMismatch,matrix).errors.some(x=>x.includes("inconsistent validation windows")));
const costMismatch=structuredClone(registry);costMismatch.events[1].payload.protocol=structuredClone(costMismatch.events[1].payload.protocol);costMismatch.events[1].payload.protocol.costBpsPerSide=50;costMismatch.events[1].payload.protocolHash=sha256(costMismatch.events[1].payload.protocol);for(let i=1;i<costMismatch.events.length;i++){const e=costMismatch.events[i];e.previousHash=costMismatch.events[i-1].eventHash;const unsigned={sequence:e.sequence,eventType:e.eventType,occurredAt:e.occurredAt,payload:e.payload,previousHash:e.previousHash};e.eventHash=sha256(unsigned);}assert.ok(auditTrialReturnMatrix(costMismatch,matrix).errors.some(x=>x.includes("inconsistent per-side transaction costs")));

console.log("Trial return matrix audit PASS: registry binding, family coverage, common observations and fail-closed behavior.");
