import assert from "node:assert/strict";
import {chunkSymbols,fetchDailyBars} from "./datacedar-client.mjs";
assert.deepEqual(chunkSymbols(["a:x","a:y","a:z","a:q"],3),[["a:x","a:y","a:z"],["a:q"]]);
process.env.DATACEDAR_TERMS_APPROVED="true";
const calls=[];
const pages=[
 {data:{"egx:COMI":[{sid:"egx:COMI",ts_ms:"1798452000000",open:1,high:2,low:1,close:2,volume:"10",adjustment:"raw"}]},pagination:{next_cursor:"page-2"},meta:{currency:"EGP",timezone:"Africa/Cairo"}},
 {data:{"egx:COMI":[{sid:"egx:COMI",ts_ms:"1798538400000",open:2,high:3,low:2,close:3,volume:"20",adjustment:"raw"}]},pagination:{next_cursor:null},meta:{currency:"EGP",timezone:"Africa/Cairo"}}
];
const result=await fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"fixture-only",wait:async()=>{},fetchImpl:async(url,opts)=>{calls.push({url,opts});return {ok:true,status:200,json:async()=>pages.shift()};}});
assert.equal(calls.length,2);
assert.match(calls[0].url,/adjustment=raw/);
assert.match(calls[1].url,/cursor=page-2/);
assert.equal(result.batches[0].barsBySymbol["egx:COMI"].length,2);
assert.equal(result.adjustmentBasis,"unadjusted");
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31"}),/DATACEDAR_KEY/);
process.env.DATACEDAR_TERMS_APPROVED="false";
await assert.rejects(()=>fetchDailyBars({symbols:["egx:COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"fixture-only"}),/TERMS_APPROVED/);
process.env.DATACEDAR_TERMS_APPROVED="true";
await assert.rejects(()=>fetchDailyBars({symbols:["COMI"],start:"2026-12-01",end:"2026-12-31",apiKey:"x"}),/exchange-qualified/);
console.log("DataCedar adapter fixture PASS: auth required, 3-symbol batching, raw daily bars, cursor pagination and fixture isolation.");
