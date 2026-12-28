#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const BASE = "https://api.datacedar.com/v3";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export function chunkSymbols(symbols, size=3) {
  if(!Number.isInteger(size)||size<1) throw new Error("batch size must be a positive integer");
  const out=[]; for(let i=0;i<symbols.length;i+=size) out.push(symbols.slice(i,i+size)); return out;
}
function validateEnvelope(json, requested) {
  if(!json||typeof json!=="object"||!json.data||typeof json.data!=="object"||!json.pagination||!json.meta) throw new Error("invalid DataCedar response envelope");
  if(Array.isArray(json.data)||typeof json.data!=="object") throw new Error("invalid DataCedar batch data payload");
  for(const sid of requested) if(!Array.isArray(json.data[sid])) throw new Error("missing batch series for "+sid);
  if(json.pagination.next_cursor!==null && typeof json.pagination.next_cursor!=="string") throw new Error("invalid pagination cursor");
  return json;
}
export async function fetchDailyBars({symbols,start,end,apiKey,fetchImpl=fetch,wait=sleep,maxRetries=4}) {
  if(!apiKey) throw new Error("DATACEDAR_KEY is required; no anonymous or credential bypass is supported");
  if(process.env.DATACEDAR_TERMS_REVIEWED!=="true"||process.env.DATACEDAR_INTERNAL_RESEARCH_ONLY!=="true") throw new Error("DATACEDAR_TERMS_REVIEWED=true and DATACEDAR_INTERNAL_RESEARCH_ONLY=true are required; this adapter is internal research only, not platform ingestion or redistribution");
  if(!Array.isArray(symbols)||symbols.length===0||symbols.some(s=>typeof s!=="string"||!s.includes(":"))) throw new Error("symbols must be non-empty canonical exchange-qualified ids");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end) throw new Error("start/end must be valid YYYY-MM-DD dates with start <= end");
  const unique=[...new Set(symbols)];
  if(unique.length!==symbols.length) throw new Error("duplicate symbol IDs are not allowed");
  if(unique.length>9) throw new Error("bounded research limit: at most 9 symbols per run; archive-scale collection is prohibited");
  const startMs=Date.parse(start+"T00:00:00Z"), endMs=Date.parse(end+"T00:00:00Z");
  if(!Number.isFinite(startMs)||!Number.isFinite(endMs)||new Date(startMs).toISOString().slice(0,10)!==start||new Date(endMs).toISOString().slice(0,10)!==end) throw new Error("start/end must be real calendar dates");
  if(endMs-startMs>90*24*60*60*1000) throw new Error("bounded research limit: date range must not exceed 90 days");
  const snapshots=[];
  let lastRequestAt=0;
  for(const batch of chunkSymbols(unique,3)){
    let cursor=null, pages=0, rows={}, pageMeta=[], rawPages=[];
    do {
      const params=new URLSearchParams({symbols:batch.join(","),timeframe:"1d",adjustment:"raw",order:"asc",start,end});
      if(cursor) params.set("cursor",cursor);
      const elapsed=Date.now()-lastRequestAt;
      if(lastRequestAt && elapsed<1000) await wait(1000-elapsed);
      let response;
      for(let attempt=0;;attempt++){
        lastRequestAt=Date.now();
        response=await fetchImpl(BASE+"/stocks/bars?"+params.toString(),{headers:{"X-API-Key":apiKey,"Accept":"application/json"}});
        if(response.status!==429||attempt>=maxRetries) break;
        const retryHeader=Number(response.headers?.get?.("Retry-After"));
        const delay=Number.isFinite(retryHeader)&&retryHeader>0?retryHeader*1000:Math.min(1000*2**attempt,15000);
        await wait(delay);
      }
      if(!response.ok) throw new Error("DataCedar HTTP "+response.status+" for "+batch.join(",")+" (request "+(pages+1)+")");
      const rawBody=await response.text();
      let parsed;
      try { parsed=JSON.parse(rawBody); } catch { throw new Error("DataCedar returned invalid JSON for "+batch.join(",")); }
      const json=validateEnvelope(parsed,batch);
      rawPages.push({retrievedAt:new Date().toISOString(),sha256:createHash("sha256").update(rawBody).digest("hex"),body:rawBody});
      for(const sid of batch) rows[sid]=(rows[sid]||[]).concat(json.data[sid]);
      pageMeta.push(json.meta);
      cursor=json.pagination.next_cursor; pages++;
      if(pages>1000) throw new Error("pagination safety limit exceeded");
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
