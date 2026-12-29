#!/usr/bin/env node
import { readFile } from "node:fs/promises";

function key(row){ return row.instrumentId + "|" + row.date; }
function tickerDateKey(row){ return row.ticker + "|" + row.date; }
function validate(snapshot,label){
  const errors=[];
  if(!snapshot||typeof snapshot!=="object"||Array.isArray(snapshot)) return [label+": snapshot must be an object"];
  for(const field of ["sourceId","snapshotDate","adjustmentBasis","bars"]) if(snapshot[field]===undefined) errors.push(label+": missing "+field);
  if(typeof snapshot.sourceId!=="string"||!snapshot.sourceId.trim()) errors.push(label+": sourceId must be a non-empty string");
  if(snapshot.adjustmentBasis!=="unadjusted") errors.push(label+": comparison requires unadjusted/raw prices; adjusted series must be compared separately");
  const validSnapshotDate=typeof snapshot.snapshotDate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(snapshot.snapshotDate)&&Number.isFinite(Date.parse(snapshot.snapshotDate+"T00:00:00Z"))&&new Date(snapshot.snapshotDate+"T00:00:00Z").toISOString().slice(0,10)===snapshot.snapshotDate;
  if(snapshot.snapshotDate!==undefined&&!validSnapshotDate) errors.push(label+": snapshotDate must be a valid YYYY-MM-DD calendar date");
  if(!Array.isArray(snapshot.bars)||snapshot.bars.length===0) errors.push(label+": bars must be a non-empty array");
  if(!Array.isArray(snapshot.bars)) return errors;
  const seen=new Set(),seenTickerDate=new Set();
  for(const [index,row] of snapshot.bars.entries()){
    if(!row||typeof row!=="object"||Array.isArray(row)){errors.push(label+": bar #"+index+" must be an object");continue;}
    if(typeof row.instrumentId!=="string"||!row.instrumentId.trim()||typeof row.ticker!=="string"||!row.ticker.trim()||typeof row.date!=="string"||! /^\d{4}-\d{2}-\d{2}$/.test(row.date)||!Number.isFinite(Date.parse((row.date||"")+"T00:00:00Z"))||new Date((row.date||"")+"T00:00:00Z").toISOString().slice(0,10)!==row.date){errors.push(label+": invalid instrument identity or date at bar #"+index);continue;}
    if(validSnapshotDate&&row.date!==snapshot.snapshotDate) errors.push(label+": bar date "+row.date+" does not match snapshotDate "+snapshot.snapshotDate);
    const k=key(row),tk=tickerDateKey(row);
    if(seen.has(k)) errors.push(label+": duplicate instrument/date "+k); seen.add(k);
    if(seenTickerDate.has(tk)) errors.push(label+": duplicate ticker/date "+tk+" (possible conflicting instrument IDs)"); seenTickerDate.add(tk);
    for(const field of ["open","high","low","close","volume"]) if(typeof row[field]!=="number"||!Number.isFinite(row[field])) errors.push(label+": non-numeric "+field+" for "+k);
    if(["open","high","low","close","volume"].every(f=>typeof row[f]==="number"&&Number.isFinite(row[f]))){
      if(row.open<=0||row.high<=0||row.low<=0||row.close<=0||row.volume<0||row.high<Math.max(row.open,row.close,row.low)||row.low>Math.min(row.open,row.close,row.high)) errors.push(label+": invalid OHLCV range for "+k);
    }
  }
  return errors;
}
export function compareSnapshots(a,b,{absoluteTolerance=0.0001,relativeTolerance=0.0001}={}){
  if(typeof absoluteTolerance!=="number"||!Number.isFinite(absoluteTolerance)||absoluteTolerance<0||
     typeof relativeTolerance!=="number"||!Number.isFinite(relativeTolerance)||relativeTolerance<0){
    return {ok:false,errors:["comparison tolerances must be finite non-negative numbers"],summary:null,discrepancies:[]};
  }
  const errors=[...validate(a,"A"),...validate(b,"B")];
  if(a&&b&&a.sourceId===b.sourceId) errors.push("snapshots must come from different sources");
  if(a&&b&&a.snapshotDate!==b.snapshotDate) errors.push("snapshots must cover the same market snapshot date");
  if(errors.length) return {ok:false,errors,summary:null,discrepancies:[]};
  const mapA=new Map(a.bars.map(x=>[key(x),x])), mapB=new Map(b.bars.map(x=>[key(x),x]));
  const byTickerA=new Map(a.bars.map(x=>[tickerDateKey(x),x])),byTickerB=new Map(b.bars.map(x=>[tickerDateKey(x),x]));
  const discrepancies=[]; let matched=0;
  const keys=new Set([...mapA.keys(),...mapB.keys()]);
  for(const k of keys){
    const x=mapA.get(k),y=mapB.get(k);
    if(!x||!y){discrepancies.push({key:k,type:x?"missing_in_B":"missing_in_A"});continue;}
    matched++;
    if(x.ticker!==y.ticker) discrepancies.push({key:k,type:"ticker_identity_mismatch",tickerA:x.ticker,tickerB:y.ticker});
    for(const field of ["open","high","low","close","volume"]){
      const av=x[field],bv=y[field],delta=Math.abs(av-bv),rel=delta/Math.max(Math.abs(av),Math.abs(bv),1e-12);
      if(delta>absoluteTolerance&&rel>relativeTolerance) discrepancies.push({key:k,field,a:av,b:bv,absoluteDifference:delta,relativeDifference:rel});
    }
  }
  for(const [tk,x] of byTickerA){
    const y=byTickerB.get(tk);
    if(y&&x.instrumentId!==y.instrumentId) discrepancies.push({key:tk,type:"instrument_id_mismatch",instrumentIdA:x.instrumentId,instrumentIdB:y.instrumentId,ticker:x.ticker});
  }
  const symbolsA=new Set(a.bars.map(x=>x.instrumentId)),symbolsB=new Set(b.bars.map(x=>x.instrumentId));
  return {ok:true,errors:[],summary:{sourceA:a.sourceId,sourceB:b.sourceId,snapshotDate:a.snapshotDate,barsA:a.bars.length,barsB:b.bars.length,matchedBars:matched,coverageA:symbolsA.size,coverageB:symbolsB.size,commonInstruments:[...symbolsA].filter(x=>symbolsB.has(x)).length,missingBars:discrepancies.filter(x=>x.type==="missing_in_A"||x.type==="missing_in_B").length,identityMismatches:discrepancies.filter(x=>x.type==="ticker_identity_mismatch"||x.type==="instrument_id_mismatch").length,fieldDiscrepancies:discrepancies.filter(x=>x.field).length,absoluteTolerance,relativeTolerance},discrepancies};
}
async function main(){
 const [fileA,fileB]=process.argv.slice(2);
 if(!fileA||!fileB){console.error("Usage: node scripts/compare-market-source-snapshots.mjs <source-a.json> <source-b.json>");process.exitCode=2;return;}
 const [a,b]=await Promise.all([readFile(fileA,"utf8"),readFile(fileB,"utf8")]).then(v=>v.map(JSON.parse));
 const result=compareSnapshots(a,b); console.log(JSON.stringify(result,null,2)); if(!result.ok)process.exitCode=1;
}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) main().catch(e=>{console.error(e);process.exitCode=1;});
