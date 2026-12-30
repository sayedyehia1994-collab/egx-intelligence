import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { auditExperimentRegistry } from "./experiment-trial-registry.mjs";
const HEX64=/^[a-f0-9]{64}$/i;
const validDate=v=>{
 if(typeof v!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(v))return false;
 const [year,month,day]=v.split("-").map(Number);
 if(year<1||month<1||month>12)return false;
 const leap=year%4===0&&(year%100!==0||year%400===0);
 const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 return day>=1&&day<=days[month-1];
};
export function auditTrialReturnMatrix(registry,matrix){
 const errors=[],warnings=[],ra=auditExperimentRegistry(registry);
 if(!ra.integrity.valid)errors.push("prospective registry integrity is invalid");
 if(matrix?.schemaVersion!==1)errors.push("unsupported schemaVersion");
 if(matrix?.returnBasis!=="net_of_costs")errors.push("returnBasis must be net_of_costs");
 if(!["daily","weekly","monthly"].includes(matrix?.frequency))errors.push("frequency must be daily, weekly or monthly");
 if(matrix?.currency!=="EGP")errors.push("currency must be EGP");
 if(!HEX64.test(matrix?.registryHeadHash??"")||matrix.registryHeadHash!==ra.integrity.headHash)errors.push("registryHeadHash is missing or does not match registry");
 if(!HEX64.test(matrix?.dataSnapshotSha256??""))errors.push("dataSnapshotSha256 must be SHA-256");
 if(!HEX64.test(matrix?.universeDefinitionSha256??""))errors.push("universeDefinitionSha256 must be SHA-256");
 const family=(registry?.events??[]).filter(e=>e.eventType==="trial_registered"&&e.payload?.familyId===matrix?.familyId);
 const trialIds=family.map(e=>e.payload.trialId).sort();
 if(!family.length)errors.push("familyId has no prospectively registered trials");
 const dataHashes=new Set(family.map(e=>e.payload.dataSnapshotSha256)),universeHashes=new Set(family.map(e=>e.payload.universeDefinitionSha256));
 if(dataHashes.size>1||universeHashes.size>1)errors.push("registered family has inconsistent data/universe fingerprints");
 if(dataHashes.size===1&&![...dataHashes].includes(matrix?.dataSnapshotSha256))errors.push("matrix data snapshot differs from registered family");
 if(universeHashes.size===1&&![...universeHashes].includes(matrix?.universeDefinitionSha256))errors.push("matrix universe differs from registered family");
 const validationWindows=new Set(family.map(e=>`${e.payload.protocol?.validation?.startDate}/${e.payload.protocol?.validation?.endDate}`));
 const primaryMetrics=new Set(family.map(e=>e.payload.protocol?.primaryMetric));
 const costs=new Set(family.map(e=>e.payload.protocol?.costBpsPerSide));
 if(validationWindows.size>1)errors.push("registered family has inconsistent validation windows");
 if(primaryMetrics.size>1)errors.push("registered family has inconsistent primary metrics");
 if(costs.size>1)errors.push("registered family has inconsistent per-side transaction costs");
 const validationWindow=family[0]?.payload?.protocol?.validation;
 if(validationWindow&&(!validDate(validationWindow.startDate)||!validDate(validationWindow.endDate)||validationWindow.startDate>validationWindow.endDate))errors.push("registered validation window is invalid");
 const results=new Map();
 for(const e of registry?.events??[])if(e.eventType==="result_attached")results.set(e.payload?.trialId,e.payload);
 for(const e of family){const id=e.payload.trialId,r=results.get(id);if(!r)errors.push("registered trial "+id+" has no result");else{if(r.resultStatus!=="complete")errors.push("trial "+id+" did not complete");if(r.protocolHash!==e.payload.protocolHash)errors.push("trial "+id+" result protocol mismatch");}}
 const invalidated=new Set((registry?.events??[]).filter(e=>e.eventType==="trial_invalidated").map(e=>e.payload?.trialId));
 if(invalidated.size)warnings.push("invalidated trials remain in the registered family and must not be silently dropped");
 const rows=Array.isArray(matrix?.observations)?matrix.observations:[];if(!rows.length)errors.push("observations must be a non-empty array");
 const ids=new Set();let previous=null;
 rows.forEach((r,i)=>{
  if(!r||typeof r!=="object"){errors.push("observation "+(i+1)+" is invalid");return;}
  if(typeof r.observationId!=="string"||!r.observationId.trim())errors.push("observation "+(i+1)+" requires observationId");
  else if(ids.has(r.observationId))errors.push("duplicate observationId "+r.observationId);else ids.add(r.observationId);
  if(!validDate(r.signalDate)||!validDate(r.labelEndDate))errors.push("observation "+(i+1)+" has invalid dates");
  else{if(r.labelEndDate<r.signalDate)errors.push("observation "+(i+1)+" labelEndDate precedes signalDate");if(previous&&r.signalDate<previous)errors.push("observations are not chronologically sorted");previous=r.signalDate;
   if(validationWindow&&validDate(validationWindow.startDate)&&validDate(validationWindow.endDate)&&(r.signalDate<validationWindow.startDate||r.labelEndDate>validationWindow.endDate))errors.push("observation "+(i+1)+" falls outside the preregistered validation window; holdout and development rows are prohibited");
  }
  if(!r.returnsByTrial||typeof r.returnsByTrial!=="object"||Array.isArray(r.returnsByTrial)){errors.push("observation "+(i+1)+" requires returnsByTrial");return;}
  const keys=Object.keys(r.returnsByTrial).sort();
  if(keys.join("|")!==trialIds.join("|"))errors.push("observation "+(i+1)+" trial columns do not exactly match registered family");
  for(const id of trialIds)if(!Object.hasOwn(r.returnsByTrial,id)||!Number.isFinite(r.returnsByTrial[id])||r.returnsByTrial[id]<=-1)errors.push("observation "+(i+1)+" has missing or invalid net return for "+id);
 });
 const uniqueDates=new Set(rows.filter(r=>validDate(r?.signalDate)).map(r=>r.signalDate));
 if(uniqueDates.size<6)warnings.push("fewer than six unique signal dates; CPCV partition support may be limited");
 const status=errors.length?"matrix_not_estimable":trialIds.length<2?"matrix_not_estimable_insufficient_trials":"complete_common_sample_matrix_ready_for_split_research";
 return {schemaVersion:1,status,estimableForPbo:false,matrix:{familyId:matrix?.familyId??null,trialCount:trialIds.length,observationCount:rows.length,uniqueSignalDates:uniqueDates.size,expectedReturnCells:rows.length*trialIds.length,observedReturnCells:rows.reduce((n,r)=>n+(r?.returnsByTrial&&typeof r.returnsByTrial==="object"?Object.keys(r.returnsByTrial).length:0),0),returnBasis:matrix?.returnBasis??null,frequency:matrix?.frequency??null,currency:matrix?.currency??null},trialIds,invalidatedTrialIds:[...invalidated].filter(id=>trialIds.includes(id)).sort(),biasAssessment:{status:"not_estimable",pbo:null,dsr:null,reason:"Structural completeness is not a PBO/DSR estimate and does not authorize holdout access."},warnings,errors};
}
export function reportTrialReturnMatrixAvailability(registry,matrix=null){
 const registryAudit=auditExperimentRegistry(registry);
 if(!registryAudit.integrity.valid)return {schemaVersion:1,status:"invalid_registry",estimableForPbo:false,matrix:{familyId:null,trialCount:0,observationCount:0,uniqueSignalDates:0,expectedReturnCells:0,observedReturnCells:0,returnBasis:null,frequency:null,currency:null},trialIds:[],biasAssessment:{status:"not_estimable",pbo:null,dsr:null,reason:"Registry integrity must pass before matrix availability can be reported."},warnings:[],errors:registryAudit.integrity.errors};
 const registered=(registry?.events??[]).filter(e=>e.eventType==="trial_registered");
 if(matrix)return auditTrialReturnMatrix(registry,matrix);
 const status=registered.length?"matrix_missing_for_registered_trials":"matrix_not_available_no_prospective_trials";
 return {schemaVersion:1,status,estimableForPbo:false,matrix:{familyId:null,trialCount:registered.length,observationCount:0,uniqueSignalDates:0,expectedReturnCells:0,observedReturnCells:0,returnBasis:null,frequency:null,currency:null},trialIds:registered.map(e=>e.payload?.trialId).filter(Boolean).sort(),biasAssessment:{status:"not_estimable",pbo:null,dsr:null,reason:registered.length?"Registered trials exist but no common-sample return matrix was supplied.":"No prospective trials are registered; no return matrix is expected yet."},warnings:[],errors:registered.length?["registered trials exist but trial-return matrix file is missing"]:[]};
}
async function main(){const a=process.argv.slice(2),v=(k,d)=>{const i=a.indexOf(k);return i<0?d:a[i+1];};const reg=JSON.parse(await readFile(resolve(v("--registry","data/research/experiment-trial-registry.json")),"utf8"));let mat=null;try{mat=JSON.parse(await readFile(resolve(v("--matrix","data/research/trial-return-matrix.json")),"utf8"));}catch(error){if(error.code!=="ENOENT")throw error;}const report=reportTrialReturnMatrixAvailability(reg,mat),out=resolve(v("--out","/tmp/egx-trial-return-matrix-audit.json"));await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+"\n");console.log(JSON.stringify({out,status:report.status,matrix:report.matrix,errors:report.errors},null,2));if(report.errors.length||(mat&&report.status!=="complete_common_sample_matrix_ready_for_split_research"))process.exitCode=1;}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))main().catch(e=>{console.error(e);process.exitCode=1;});
