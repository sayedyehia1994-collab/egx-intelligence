#!/usr/bin/env node
import { readFile } from "node:fs/promises";

/**
 * Fail-closed validation for normalized market-data batches.
 * This does not fetch data or certify a vendor. It validates provenance and shape
 * before a future licensed adapter may publish a batch.
 */
export function validateMarketBatch(batch,{now=new Date(),maxAgeDays=5}={}){
  const errors=[],warnings=[];
  if(!batch||typeof batch!=="object")return {ok:false,errors:["batch must be an object"],warnings,summary:null};
  const required=["sourceId","sourceName","retrievedAt","sessionDate","currency","adjustmentBasis","licenseStatus","instruments"];
  for(const k of required)if(batch[k]===undefined||batch[k]===null||batch[k]==="")errors.push("missing "+k);
  if(batch.licenseStatus!=="approved_for_display")errors.push("licenseStatus must be approved_for_display");
  if(!["split_dividend_adjusted","unadjusted","vendor_adjusted_verified"].includes(batch.adjustmentBasis))errors.push("unsupported adjustmentBasis");
  const retrieved=Date.parse(batch.retrievedAt||"");
  if(!Number.isFinite(retrieved))errors.push("retrievedAt must be a valid ISO timestamp");
  else if(retrieved>now.getTime()+5*60*1000)errors.push("retrievedAt is in the future");
  const session=Date.parse((batch.sessionDate||"")+"T00:00:00Z");
  if(!Number.isFinite(session))errors.push("sessionDate must be YYYY-MM-DD");
  else if((now.getTime()-session)/86400000>maxAgeDays)warnings.push("market session is older than freshness threshold");
  if(!Array.isArray(batch.instruments)||batch.instruments.length===0)errors.push("instruments must be a non-empty array");
  const seen=new Set();let bars=0;
  for(const inst of batch.instruments||[]){
    if(!inst||typeof inst.ticker!=="string"||!inst.ticker.trim()){errors.push("instrument has no ticker");continue;}
    if(seen.has(inst.ticker))errors.push("duplicate ticker "+inst.ticker);seen.add(inst.ticker);
    if(typeof inst.instrumentId!=="string"||!inst.instrumentId.trim())errors.push(inst.ticker+": missing canonical instrumentId");
    if(!Array.isArray(inst.bars)||inst.bars.length===0){errors.push(inst.ticker+": bars must be non-empty");continue;}
    let prev="";
    for(const b of inst.bars){
      bars++;
      if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(b.date||"")){errors.push(inst.ticker+": invalid bar date");continue;}
      if(b.date<=prev)errors.push(inst.ticker+": bars must be strictly chronological and unique");
      prev=b.date;
      const vals=[b.open,b.high,b.low,b.close,b.volume];
      if(!vals.every(x=>typeof x==="number"&&Number.isFinite(x)))errors.push(inst.ticker+" "+b.date+": non-numeric OHLCV");
      else if([b.open,b.high,b.low,b.close].some(x=>x<=0)||b.volume<0||b.high<Math.max(b.open,b.close,b.low)||b.low>Math.min(b.open,b.close,b.high))errors.push(inst.ticker+" "+b.date+": inconsistent OHLCV range");
      if(b.currency&&b.currency!==batch.currency)errors.push(inst.ticker+" "+b.date+": currency mismatch");
    }
  }
  if(batch.sourceId==="egid"&&batch.licenseStatus!=="approved_for_display")errors.push("EGID feed cannot be used before written licensing approval");
  return {ok:errors.length===0,errors,warnings,summary:{sourceId:batch.sourceId||null,sessionDate:batch.sessionDate||null,instruments:seen.size,bars,adjustmentBasis:batch.adjustmentBasis||null,licenseStatus:batch.licenseStatus||null}};
}
async function main(){
 const file=process.argv[2];if(!file){console.error("Usage: node scripts/validate-market-batch.mjs <batch.json>");process.exitCode=2;return;}
 const batch=JSON.parse(await readFile(file,"utf8"));const result=validateMarketBatch(batch);
 console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;
}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1)))main().catch(e=>{console.error(e);process.exitCode=1;});
