#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { verifySourceDocument, isApprovedPrimarySourceUrl } from "./verify-source-document.mjs";
const stages=["discovered","source_verified","extracted","instrument_mapped","reviewed","admitted","disputed","rejected"];
const primary=["egx_official","fra_official","mcdr_official","issuer_ir"];
const dateFields=["eventDate","recordDate","exDate","subscriptionOpen","subscriptionClose","allocationDate","capitalRegisteredAt","newSharesListedAt","effectiveDate","completionDate"];
const isDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
const isTimestamp=v=>typeof v==="string"&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v));
export function validateCorporateEvent(event, sourceDocumentBytes = null){
 const errors=[],warnings=[];
 let sourceVerification=null;
 if(!event||typeof event!=="object"||Array.isArray(event))return {ok:false,errors:["event must be an object"],warnings};
 for(const f of ["eventId","eventType","issuerId","sourceId","sourceClass","sourceUrl","publicationAt","retrievedAt","stage"])if(!event[f])errors.push("missing "+f);
 if(!stages.includes(event.stage))errors.push("invalid stage");
 for(const f of ["publicationAt","retrievedAt","announcedAt","reviewedAt"])if(event[f]!==undefined&&event[f]!==null&&!isTimestamp(event[f]))errors.push(f+" must be an ISO timestamp with timezone");
 if(event.sourceUrl){try{const u=new URL(event.sourceUrl);if(u.protocol!=="https:")errors.push("sourceUrl must use HTTPS");}catch{errors.push("sourceUrl must be a valid URL");}}
 for(const f of dateFields)if(event[f]!==undefined&&event[f]!==null&&!isDate(event[f]))errors.push(f+" must be a valid YYYY-MM-DD date");
 if(event.publicationAt&&event.retrievedAt&&Date.parse(event.retrievedAt)<Date.parse(event.publicationAt))errors.push("retrievedAt must not precede publicationAt");
 if(["reviewed","admitted"].includes(event.stage)){
  if(!event.reviewedBy||!isTimestamp(event.reviewedAt))errors.push("reviewed and admitted events require reviewer identity and timezone-aware reviewedAt");
  if(event.reviewedAt&&event.retrievedAt&&Date.parse(event.reviewedAt)<Date.parse(event.retrievedAt))errors.push("reviewedAt must not precede retrievedAt");
  if(event.reviewedAt&&event.publicationAt&&Date.parse(event.reviewedAt)<Date.parse(event.publicationAt))errors.push("reviewedAt must not precede publicationAt");
 }
 const verifiedStages=["source_verified","extracted","instrument_mapped","reviewed","admitted"];
 if(verifiedStages.includes(event.stage)&&!isApprovedPrimarySourceUrl(event.sourceId,event.sourceUrl))errors.push("verified stages require an exact allowlisted HTTPS hostname for sourceId");
 if(event.sourceClass==="news_discovery"&&verifiedStages.includes(event.stage))errors.push("news discovery evidence cannot advance beyond discovered without a separately linked primary-source observation");
 if(event.stage==="admitted"){
  if(!primary.includes(event.sourceId))errors.push("admitted events require primary EGX/FRA/MCDR/issuer evidence");
  if(!/^sha256:[a-f0-9]{64}$/i.test(event.sourceDocumentHash||""))errors.push("admitted events require a SHA-256 sourceDocumentHash");
  if(!sourceDocumentBytes)errors.push("admitted events require original source document bytes for byte-level verification");
  else {
   const verification=verifySourceDocument({
    bytes:sourceDocumentBytes,
    expectedSha256:String(event.sourceDocumentHash||"").replace(/^sha256:/i,""),
    sourceId:event.sourceId,
    sourceUrl:event.sourceUrl,
    publicationAt:event.publicationAt,
    retrievedAt:event.retrievedAt
   });
   for(const error of verification.errors)errors.push("source document verification: "+error);
   if(verification.ok)sourceVerification=verification.evidence;
  }
  if(!/^EGX:[A-Z0-9._-]+$/.test(event.instrumentId||""))errors.push("admitted events require a canonical EGX instrumentId");
  if(!event.reviewedBy||!isTimestamp(event.reviewedAt))errors.push("admitted events require reviewer identity and timezone-aware timestamp");
 }
 if(event.eventType==="capital_increase"){
  if(!event.milestones||typeof event.milestones!=="object"||Array.isArray(event.milestones))errors.push("capital_increase requires milestones object");
  for(const [name,value] of Object.entries(event.milestones||{}))if(value!==null&&value!==undefined&&!isDate(value))errors.push("milestones."+name+" must be YYYY-MM-DD");
  if(event.milestones?.regulatoryApproval&&!event.milestones?.subscriptionOpen)warnings.push("regulatory approval does not prove subscription has opened");
  if(event.milestones?.subscriptionClosed&&!event.milestones?.allocationCompleted)warnings.push("subscription closure does not prove allocation completion");
  if(event.milestones?.allocationCompleted&&!event.milestones?.capitalRegistered)warnings.push("allocation does not prove capital registration");
  if(event.milestones?.capitalRegistered&&!event.milestones?.newSharesListed)warnings.push("capital registration does not prove new shares are listed and tradable");
  const orderedMilestones = ["regulatoryApproval", "subscriptionOpen", "subscriptionClosed", "allocationCompleted", "capitalRegistered", "newSharesListed"]
    .map(name => ({ name, date: event.milestones?.[name] }))
    .filter(item => item.date !== undefined && item.date !== null);
  for (let index = 1; index < orderedMilestones.length; index++) {
    const previous = orderedMilestones[index - 1], current = orderedMilestones[index];
    if (current.date < previous.date) errors.push("milestones." + current.name + " must not precede milestones." + previous.name);
  }
 }
 if(event.sourceClass==="news_discovery"&&event.stage==="admitted")errors.push("news discovery sources cannot directly admit a corporate event");
 if(event.priceAdjustmentEnabled===true){
  errors.push("price adjustment is disabled until event terms, canonical instrument mapping, effective session, and vendor price basis are independently reconciled");
  if(typeof event.adjustmentFactor!=="number"||!Number.isFinite(event.adjustmentFactor)||event.adjustmentFactor<=0)errors.push("price adjustment requires a positive numeric adjustmentFactor");
  if(!/^sha256:[a-f0-9]{64}$/i.test(event.adjustmentEvidenceHash||""))errors.push("price adjustment requires a SHA-256 adjustmentEvidenceHash");
  if(!isDate(event.effectiveDate))errors.push("price adjustment requires a valid effectiveDate");
 }
 return {ok:errors.length===0,errors,warnings,sourceVerification:errors.length===0?sourceVerification:null,summary:{eventId:event.eventId||null,eventType:event.eventType||null,stage:event.stage||null,sourceId:event.sourceId||null}};
}
async function main(){const [file,evidenceFile]=process.argv.slice(2);if(!file){console.error("Usage: node scripts/validate-corporate-event.mjs <event.json> [original-source-document]");process.exitCode=2;return;}const e=JSON.parse(await readFile(file,"utf8"));const bytes=evidenceFile?await readFile(evidenceFile):null;const r=validateCorporateEvent(e,bytes);console.log(JSON.stringify(r,null,2));if(!r.ok)process.exitCode=1;}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1)))main().catch(e=>{console.error(e);process.exitCode=1;});
