import assert from "node:assert/strict";
import {chunkSymbols,fetchDailyBars} from "./datacedar-client.mjs";
assert.deepEqual(chunkSymbols(["a:x","a:y","a:z","a:q"],3),[["a:x","a:y","a:z"],["a:q"]]);
process.env.DATACEDAR_TERMS_REVIEWED="true";
process.env.DATACEDAR_INTERNAL_RESEARCH_ONLY="true";
const originalNow=Date.now; let fakeTime=1000; Date.now=()=>fakeTime;
const wait=async(ms)=>{fakeTime+=ms;};
const calls=[];
const pages=[
 {data:{"egx:COMI":[{sid:"egx:COMI",ts_ms:"1798452000000",open:1,high:2,low:1,close:2,volume:"10",adjustment:"raw"}]},pagination:{next_cursor:"page-2"},meta:{currency:"EGP",timezone:"Africa/Cairo"}},
 {data:{"egx:COMI":[{sid:"egx:COMI",ts_ms:"1798538400000",open:2,high:3,low:2,close:3,volume:"20",adjustment:"raw"}]},pagination:{next_cursor:null},meta:{currency:"EGP",timezone:"Africa/Cairo"}}
];
const result=await fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"fixture-only",wait,fetchImpl:async(url,opts)=>{calls.push({url,opts});return {ok:true,status:200,text:async()=>JSON.stringify(pages.shift())};}});
assert.equal(calls.length,2);
assert.equal(calls[0].opts.redirect,"error","API-key requests must not follow redirects");
assert.ok(calls[0].opts.signal,"API-key requests must have a bounded timeout signal");
assert.match(calls[0].url,/adjustment=raw/);
assert.match(calls[1].url,/cursor=page-2/);
assert.equal(result.batches[0].barsBySymbol["egx:COMI"].length,2);
assert.equal(result.adjustmentBasis,"unadjusted");
assert.equal(result.batches[0].pageMeta.length,2);
assert.equal(result.batches[0].rawPages.length,2);
assert.match(result.batches[0].rawPages[0].sha256,/^[a-f0-9]{64}$/);
assert.equal(JSON.parse(result.batches[0].rawPages[0].body).meta.currency,"EGP");
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31"}),/DATACEDAR_KEY/);
process.env.DATACEDAR_TERMS_REVIEWED="false";
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"fixture-only"}),/TERMS_REVIEWED/);
process.env.DATACEDAR_TERMS_REVIEWED="true";
process.env.DATACEDAR_INTERNAL_RESEARCH_ONLY="true";
await assert.rejects(()=>fetchDailyBars({symbols:["COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x"}),/exchange-qualified/);
const waits=[],batchCalls=[];
const multi=await fetchDailyBars({symbols:["egx:A","egx:B","egx:C","egx:D"],start:"2026-12-01",end:"2026-12-31",apiKey:"fixture-only",wait:async(ms)=>{waits.push(ms);fakeTime+=ms;},fetchImpl:async(url)=>{batchCalls.push(url);const u=new URL(url);const ids=u.searchParams.get("symbols").split(",");return {ok:true,status:200,text:async()=>JSON.stringify({data:Object.fromEntries(ids.map(sid=>[sid,[]])),pagination:{next_cursor:null},meta:{currency:"EGP",timezone:"Africa/Cairo"}})};}});
assert.equal(multi.batches.length,2);
assert.equal(batchCalls.length,2);
assert.ok(waits.some(ms=>ms>=1000),"rate limit must be enforced between separate batches");
await assert.rejects(()=>fetchDailyBars({symbols:Array.from({length:10},(_,i)=>"egx:S"+i),start:"2026-12-01",end:"2026-12-31",apiKey:"fixture-only"}),/at most 9 symbols/);
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-01-01",end:"2026-12-31",apiKey:"fixture-only"}),/must not exceed 90 days/);
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-02-31",end:"2026-03-01",apiKey:"fixture-only"}),/real calendar dates/);
await fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-01",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify({data:{"egx:COMI":[{sid:"egx:COMI",ts_ms:"1796076000000",open:1,high:2,low:1,close:2,volume:10,adjustment:"raw"}]},pagination:{next_cursor:null},meta:{currency:"EGP",timezone:"Africa/Cairo"}})})});
const invalidCases=[
 {name:"wrong symbol",row:{sid:"egx:OTHER",ts_ms:"1798452000000",open:1,high:2,low:1,close:2,volume:10}},
 {name:"invalid OHLC",row:{sid:"egx:COMI",ts_ms:"1798452000000",open:1,high:1,low:1,close:2,volume:10}},
 {name:"negative volume",row:{sid:"egx:COMI",ts_ms:"1798452000000",open:1,high:2,low:1,close:2,volume:-1}},
 {name:"out of range date",row:{sid:"egx:COMI",ts_ms:"1764547200000",open:1,high:2,low:1,close:2,volume:10}},
 {name:"adjusted row",row:{sid:"egx:COMI",ts_ms:"1798452000000",open:1,high:2,low:1,close:2,volume:10,adjustment:"split_adjusted"}}
];
for(const item of invalidCases){
 await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify({data:{"egx:COMI":[item.row]},pagination:{next_cursor:null},meta:{currency:"EGP",timezone:"Africa/Cairo"}})})}),/bar validation/ ,item.name);
}
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify({data:{"egx:COMI":[]},pagination:{next_cursor:"loop"},meta:{timezone:"Africa/Cairo",currency:"EGP"}})})}),/repeated pagination cursor/);
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify({data:{"egx:COMI":[{sid:"egx:COMI",ts_ms:"1796076000000",open:1,high:2,low:1,close:2,volume:10}]},pagination:{next_cursor:null},meta:{timezone:"Not/A_Timezone",currency:"EGP"}})})}),/valid IANA timezone/);
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify({data:{"egx:COMI":[]},pagination:{next_cursor:null},meta:{timezone:"Africa/Cairo",currency:"USD"}})})}),/currency must be EGP/);

await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify({data:{"egx:COMI":[]},pagination:{next_cursor:null},meta:{timezone:"Africa/Cairo",currency:"USD"}})})}),/currency must be EGP/);

const driftPages=[
 {data:{"egx:COMI":[]},pagination:{next_cursor:"p2"},meta:{currency:"EGP",timezone:"Africa/Cairo"}},
 {data:{"egx:COMI":[]},pagination:{next_cursor:null},meta:{currency:"EGP",timezone:"UTC"}}
];
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify(driftPages.shift())})}),/timezone metadata changed/);
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,text:async()=> "x".repeat(5*1024*1024+1)})}),/5 MiB per-page/);
let streamCancelled=false;
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,headers:{get:()=>null},body:{getReader:()=>({read:async()=>({done:false,value:new Uint8Array(5*1024*1024+1)}),cancel:async()=>{streamCancelled=true;},releaseLock:()=>{}})}})}),/5 MiB per-page/);
assert.equal(streamCancelled,true,"oversized streamed response must be cancelled before buffering the full body");
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x",fetchImpl:async()=>({ok:true,status:200,headers:{get:name=>name==="content-length"?"5242881":null},text:async()=>{throw new Error("body must not be read when Content-Length exceeds the limit");}})}),/5 MiB per-page/);

Date.now=originalNow;
console.log("DataCedar adapter fixture PASS: rights/auth gates, bounded batches, raw OHLCV validation, cursor pagination, metadata, checksums and rate limit.");
