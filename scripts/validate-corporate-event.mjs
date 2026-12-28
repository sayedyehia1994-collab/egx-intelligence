#!/usr/bin/env node
import { readFile } from "node:fs/promises";
const stages=["discovered","source_verified","extracted","instrument_mapped","reviewed","admitted","disputed","rejected"];
const primary=["egx_official","fra_official","mcdr_official","issuer_ir"];
const dateFields=["announcedAt","retrievedAt","eventDate","recordDate","exDate","subscriptionOpen","subscriptionClose","allocationDate","capitalRegisteredAt","newSharesListedAt","effectiveDate","completionDate"];
export function validateCorporateEvent(event){
 const errors=[],warnings=[];
 if(!event||typeof event!=="object")return {ok:false,errors:["event must be an object"],warnings};
 for(const f of ["eventId","eventType","issuerId","sourceId","sourceClass","sourceUrl","publicationAt","retrievedAt","stage"])if(!event[f])errors.push("missing "+f);
 if(!stages.includes(event.stage))errors.push("invalid stage");
 for(const f of ["publicationAt","retrievedAt"])if(event[f]&&!Number.isFinite(Date.parse(event[f])))errors.push(f+" must be an ISO timestamp");
 for(const f of dateFields.slice(2))if(event[f]!==undefined&&event[f]!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(event[f]))errors.push(f+" must be YYYY-MM-DD");
 if(event.publicationAt&&event.retrievedAt&&Date.parse(event.retrievedAt)<Date.parse(event.publicationAt))warnings.push("retrievedAt precedes publicationAt; verify source clock/timezone");
 if(event.stage==="admitted"){
  if(!primary.includes(event.sourceId))errors.push("admitted events require primary EGX/FRA/MCDR/issuer evidence");
  if(!event.sourceDocumentHash)errors.push("admitted events require sourceDocumentHash");
  if(!event.instrumentId)errors.push("admitted events require canonical instrumentId");
  if(!event.reviewedBy||!event.reviewedAt)errors.push("admitted events require reviewer identity and timestamp");
 }
 if(event.eventType==="capital_increase"){
  if(!event.milestones||typeof event.milestones!=="object")errors.push("capital_increase requires milestones object");
  if(event.milestones?.regulatoryApproval&&!event.milestones?.subscriptionOpen)warnings.push("regulatory approval does not prove subscription has opened");
  if(event.milestones?.subscriptionClosed&&!event.milestones?.allocationCompleted)warnings.push("subscription closure does not prove allocation completion");
  if(event.milestones?.allocationCompleted&&!event.milestones?.capitalRegistered)warnings.push("allocation does not prove capital registration");
  if(event.milestones?.capitalRegistered&&!event.milestones?.newSharesListed)warnings.push("capital registration does not prove new shares are listed and tradable");
 }
 if(event.sourceClass==="news_discovery"&&event.stage==="admitted")errors.push("news discovery sources cannot directly admit a corporate event");
 if(event.priceAdjustmentEnabled===true&&(!event.adjustmentFactor||!event.adjustmentEvidenceHash||!event.effectiveDate))errors.push("price adjustment requires factor, evidence hash and effective date");
 return {ok:errors.length===0,errors,warnings,summary:{eventId:event.eventId||null,eventType:event.eventType||null,stage:event.stage||null,sourceId:event.sourceId||null}};
}
async function main(){const file=process.argv[2];if(!file){console.error("Usage: node scripts/validate-corporate-event.mjs <event.json>");process.exitCode=2;return;}const e=JSON.parse(await readFile(file,"utf8"));const r=validateCorporateEvent(e);console.log(JSON.stringify(r,null,2));if(!r.ok)process.exitCode=1;}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1)))main().catch(e=>{console.error(e);process.exitCode=1;});
