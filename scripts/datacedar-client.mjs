#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const BASE = "https://api.datacedar.com/v3";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export function chunkSymbols(symbols, size=3) {
  if(!Number.isInteger(size)||size<1) throw new Error("batch size must be a positive integer");
  const out=[]; for(let i=0;i<symbols.length;i+=size) out.push(symbols.slice(i,i+size)); return out;
}
const numeric = value => (typeof value==="number" || (typeof value==="string" && value.trim()!=="")) && Number.isFinite(Number(value));
function validateEnvelope(json, requested) {
  if(!json||typeof json!=="object"||Array.isArray(json)||!json.data||typeof json.data!=="object"||Array.isArray(json.data)||!json.pagination||typeof json.pagination!=="object"||!json.meta||typeof json.meta!=="object"||Array.isArray(json.meta)) throw new Error("invalid DataCedar response envelope");
  for(const sid of requested) if(!Array.isArray(json.data[sid])) throw new Error("missing batch series for "+sid);
  if(json.pagination.next_cursor!==null && typeof json.pagination.next_cursor!=="string") throw new Error("invalid pagination cursor");
  return json;
}
async function readResponseTextBounded(response,limitBytes) {
  const declaredLength=Number(response.headers?.get?.("content-length"));
  if(Number.isFinite(declaredLength)&&declaredLength>limitBytes) throw new Error("DataCedar response exceeds the 5 MiB per-page safety limit");
  if(response.body&&typeof response.body.getReader==="function"){
    const reader=response.body.getReader(),chunks=[];let total=0;
    try {
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        total+=value.byteLength;
        if(total>limitBytes){await reader.cancel();throw new Error("DataCedar response exceeds the 5 MiB per-page safety limit");}
        chunks.push(value);
      }
    } finally { reader.releaseLock?.(); }
    const bytes=new Uint8Array(total);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
    catch{throw new Error("DataCedar response is not valid UTF-8");}
  }
  const raw=await response.text();
  if(typeof raw!=="string"||Buffer.byteLength(raw,"utf8")>limitBytes) throw new Error("DataCedar response exceeds the 5 MiB per-page safety limit");
  return raw;
}
function validateBars(rows,sid,{start,end,timezone,lastTimestamp}) {
  let formatter;
  try { formatter=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}); }
  catch { throw new Error("bar validation: provider metadata must include a valid IANA timezone"); }
  const seen=new Set(); let previous=lastTimestamp;
  for(const row of rows){
    if(!row||typeof row!=="object"||Array.isArray(row)||row.sid!==sid) throw new Error("bar validation: response contains an invalid or mismatched symbol row for "+sid);
    const timestamp=Number(row.ts_ms);
    if(!Number.isSafeInteger(timestamp)||timestamp<=0) throw new Error("bar validation: ts_ms must be a positive millisecond timestamp for "+sid);
    const localDate=Object.fromEntries(formatter.formatToParts(new Date(timestamp)).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
    const sessionDate=localDate.year+"-"+localDate.month+"-"+localDate.day;
    if(sessionDate<start||sessionDate>end) throw new Error("bar validation: timestamp falls outside requested exchange-local date range for "+sid);
    if(seen.has(timestamp)||previous!==null&&timestamp<=previous) throw new Error("bar validation: duplicate or non-chronological timestamp for "+sid);
    seen.add(timestamp); previous=timestamp;
    for(const field of ["open","high","low","close","volume"]) if(!numeric(row[field])) throw new Error("bar validation: "+field+" must be finite numeric data for "+sid);
    const open=Number(row.open),high=Number(row.high),low=Number(row.low),close=Number(row.close),volume=Number(row.volume);
    if(open<=0||high<=0||low<=0||close<=0||volume<0||high<Math.max(open,close,low)||low>Math.min(open,close,high)) throw new Error("bar validation: invalid OHLCV range for "+sid);
    if(row.adjustment!==undefined&&row.adjustment!=="raw") throw new Error("bar validation: non-raw adjustment basis returned for "+sid);
  }
  return rows.length?Number(rows.at(-1).ts_ms):lastTimestamp;
}
export async function fetchDailyBars({symbols,start,end,apiKey,fetchImpl=fetch,wait=sleep,maxRetries=4}) {
  if(!apiKey) throw new Error("DATACEDAR_KEY is required; no anonymous or credential bypass is supported");
  if(process.env.DATACEDAR_TERMS_REVIEWED!=="true"||process.env.DATACEDAR_INTERNAL_RESEARCH_ONLY!=="true") throw new Error("DATACEDAR_TERMS_REVIEWED=true and DATACEDAR_INTERNAL_RESEARCH_ONLY=true are required; this adapter is internal research only, not platform ingestion or redistribution");
  if(!Array.isArray(symbols)||symbols.length===0||symbols.some(s=>typeof s!=="string"||!/^egx:[A-Z0-9._-]+$/i.test(s))) throw new Error("symbols must be non-empty canonical exchange-qualified ids");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end) throw new Error("start/end must be valid YYYY-MM-DD dates with start <= end");
  const unique=[...new Set(symbols)];
  if(unique.length!==symbols.length) throw new Error("duplicate symbol IDs are not allowed");
  if(unique.length>9) throw new Error("bounded research limit: at most 9 symbols per run; archive-scale collection is prohibited");
  const startMs=Date.parse(start+"T00:00:00Z"), endMs=Date.parse(end+"T00:00:00Z");
  if(!Number.isFinite(startMs)||!Number.isFinite(endMs)||new Date(startMs).toISOString().slice(0,10)!==start||new Date(endMs).toISOString().slice(0,10)!==end) throw new Error("start/end must be real calendar dates");
  if(endMs-startMs>90*24*60*60*1000) throw new Error("bounded research limit: date range must not exceed 90 days");
  const snapshots=[];
  let lastRequestAt=0,totalRawBytes=0,totalBars=0;
  for(const batch of chunkSymbols(unique,3)){
    let cursor=null,pages=0,rows={},pageMeta=[],rawPages=[],lastTimestamps=Object.fromEntries(batch.map(sid=>[sid,null]));
    let batchTimezone=null;
    const seenCursors=new Set();
    do {
      const params=new URLSearchParams({symbols:batch.join(","),timeframe:"1d",adjustment:"raw",order:"asc",start,end});
      if(cursor) params.set("cursor",cursor);
      const elapsed=Date.now()-lastRequestAt;
      if(lastRequestAt&&elapsed<1000) await wait(1000-elapsed);
      let response;
      for(let attempt=0;;attempt++){
        lastRequestAt=Date.now();
        response=await fetchImpl(BASE+"/stocks/bars?"+params.toString(),{headers:{"X-API-Key":apiKey,"Accept":"application/json"},redirect:"error",signal:AbortSignal.timeout(30000)});
        if(response.status!==429||attempt>=maxRetries) break;
        const retryHeader=Number(response.headers?.get?.("Retry-After"));
        const delay=Number.isFinite(retryHeader)&&retryHeader>0?retryHeader*1000:Math.min(1000*2**attempt,15000);
        await wait(delay);
      }
      if(!response.ok) throw new Error("DataCedar HTTP "+response.status+" for "+batch.join(",")+" (request "+(pages+1)+")");
      const rawBody=await response.text();
      if(typeof rawBody!=="string"||rawBody.length>5*1024*1024) throw new Error("DataCedar response exceeds the 5 MiB per-page safety limit");
      totalRawBytes+=Buffer.byteLength(rawBody,"utf8");
      if(totalRawBytes>25*1024*1024) throw new Error("DataCedar run exceeds the 25 MiB aggregate raw-response safety limit");
      let parsed;
      try { parsed=JSON.parse(rawBody); } catch { throw new Error("DataCedar returned invalid JSON for "+batch.join(",")); }
      const json=validateEnvelope(parsed,batch);
      if(json.meta.currency!=="EGP") throw new Error("DataCedar metadata currency must be EGP for EGX daily bars");
      if(typeof json.meta.timezone!=="string"||!json.meta.timezone) throw new Error("DataCedar metadata must include an IANA timezone");
      if(batchTimezone!==null&&batchTimezone!==json.meta.timezone) throw new Error("DataCedar timezone metadata changed between pages; refusing mixed session-date interpretation");
      batchTimezone=json.meta.timezone;
      for(const sid of batch){
        lastTimestamps[sid]=validateBars(json.data[sid],sid,{start,end,timezone:json.meta.timezone,lastTimestamp:lastTimestamps[sid]});
        totalBars+=json.data[sid].length;
        if(totalBars>5000) throw new Error("DataCedar run exceeds the 5,000 daily-bar safety limit");
        rows[sid]=(rows[sid]||[]).concat(json.data[sid]);
      }
      rawPages.push({retrievedAt:new Date().toISOString(),sha256:createHash("sha256").update(rawBody).digest("hex"),body:rawBody});
      pageMeta.push(json.meta);
      const next=json.pagination.next_cursor;
      if(next!==null){
        if(!next||seenCursors.has(next)) throw new Error("repeated pagination cursor detected; refusing an infinite or cyclic page sequence");
        seenCursors.add(next);
      }
      cursor=next; pages++;
      if(pages>50) throw new Error("pagination safety limit exceeded (50 pages per batch)");
    } while(cursor);
    snapshots.push({sourceId:"datacedar_free",sourceClass:"third_party_market_data",retrievedAt:new Date().toISOString(),requested:{symbols:batch,start,end,timeframe:"1d",adjustment:"raw"},pageMeta,rawPages,barsBySymbol:rows});
  }
  return {schemaVersion:"1.0.0",source:"datacedar_free",adjustmentBasis:"unadjusted",retrievedAt:new Date().toISOString(),requested:{start,end,symbolCount:unique.length,batchSize:3},batches:snapshots};
}
async function main(){
 const [symbolsFile,start,end,outFile]=process.argv.slice(2);
 if(!symbolsFile||!start||!end||!outFile){console.error("Usage: DATACEDAR_KEY=... DATACEDAR_TERMS_REVIEWED=true DATACEDAR_INTERNAL_RESEARCH_ONLY=true node scripts/datacedar-client.mjs <symbols.json> <YYYY-MM-DD> <YYYY-MM-DD> <output.json>");process.exitCode=2;return;}
 const symbols=JSON.parse(await (await import("node:fs/promises")).readFile(symbolsFile,"utf8"));
 const result=await fetchDailyBars({symbols,start,end,apiKey:process.env.DATACEDAR_KEY});
 await writeFile(outFile,JSON.stringify(result,null,2)+"\n",{flag:"wx"});
 console.log(JSON.stringify({output:outFile,usage:"internal research only; do not redistribute or ingest as platform market feed",batches:result.batches.length,symbols:result.requested.symbolCount,rows:result.batches.reduce((n,b)=>n+Object.values(b.barsBySymbol).reduce((m,a)=>m+a.length,0),0)}));
}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) main().catch(e=>{console.error(e.message);process.exitCode=1;});
