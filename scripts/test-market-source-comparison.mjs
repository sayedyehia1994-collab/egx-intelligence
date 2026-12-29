import assert from "node:assert/strict";
import {compareSnapshots} from "./compare-market-source-snapshots.mjs";
const a={sourceId:"A",snapshotDate:"2026-12-28",adjustmentBasis:"unadjusted",bars:[
 {instrumentId:"EGX:COMI",ticker:"COMI",date:"2026-12-28",open:10,high:12,low:9,close:11,volume:100},
 {instrumentId:"EGX:ETEL",ticker:"ETEL",date:"2026-12-28",open:20,high:22,low:19,close:21,volume:200}
]};
const b={sourceId:"B",snapshotDate:"2026-12-28",adjustmentBasis:"unadjusted",bars:[
 {instrumentId:"EGX:COMI",ticker:"COMI",date:"2026-12-28",open:10,high:12,low:9,close:11,volume:100},
 {instrumentId:"EGX:TMGH",ticker:"TMGH",date:"2026-12-28",open:5,high:6,low:4,close:5.5,volume:300}
]};
const r=compareSnapshots(a,b);
assert.equal(r.ok,true);
assert.equal(r.summary.matchedBars,1);
assert.equal(r.summary.missingBars,2);
assert.equal(r.summary.commonInstruments,1);
assert.equal(compareSnapshots(a,{...b,sourceId:"A"}).ok,false);
assert.equal(compareSnapshots(a,{...b,snapshotDate:"2026-12-27"}).ok,false);
assert.equal(compareSnapshots(a,{...b,bars:[{...b.bars[0],date:"2026-12-27"},b.bars[1]]}).ok,false);
assert.equal(compareSnapshots({...a,snapshotDate:"2026-02-30"},b).ok,false);
assert.equal(compareSnapshots(a,{...b,adjustmentBasis:"split_adjusted"}).ok,false);
assert.equal(compareSnapshots(a,{...b,bars:[...b.bars,b.bars[0]]}).ok,false);
const mismatch={...b,bars:[{...b.bars[0],close:11.5},b.bars[1]]};
assert.equal(compareSnapshots(a,mismatch).discrepancies.some(x=>x.field==="close"),true);
const tickerMismatch={...b,bars:[{...b.bars[0],ticker:"COMI-OLD"},b.bars[1]]};
const identityResult=compareSnapshots(a,tickerMismatch);
assert.equal(identityResult.summary.identityMismatches,1);
assert.equal(identityResult.discrepancies.some(x=>x.type==="ticker_identity_mismatch"),true);
assert.equal(compareSnapshots(a,{...b,bars:null}).ok,false,"non-array bars should be rejected without throwing");
assert.equal(compareSnapshots(a,{...b,bars:{}}).ok,false,"object-valued bars should be rejected without throwing");
assert.equal(compareSnapshots(a,{...b,bars:[null]}).ok,false,"null bar rows should be rejected without throwing");
assert.equal(compareSnapshots(a,{...b,bars:["not-a-row"]}).ok,false,"primitive bar rows should be rejected without throwing");
assert.equal(compareSnapshots(null,b).ok,false,"null snapshots should be rejected without throwing");
assert.equal(compareSnapshots(a,b,{absoluteTolerance:-1}).ok,false,"negative tolerances should be rejected");
assert.equal(compareSnapshots(a,b,{relativeTolerance:NaN}).ok,false,"non-finite tolerances should be rejected");
console.log("Market source comparison PASS: malformed snapshots/rows, tolerances, source/date separation, raw-only comparisons, ticker identity, coverage, duplicates and OHLCV deltas.");
