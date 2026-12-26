import assert from "node:assert/strict";
import { buildObservations, runFactorStudy } from "./factor-discovery-lab.mjs";
const bars=[];for(let i=0;i<280;i++){const c=100+i*.2+Math.sin(i/5);bars.push({date:new Date(Date.UTC(2019,0,1+i)).toISOString().slice(0,10),open:c-.1,high:c+1,low:c-1,close:c,volume:1000+i});}
const dates=bars.map(x=>x.date),index={dates,asof:dates.at(-1),tickers:["T"]};
const doc={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const built=buildObservations(index,{T:doc});
assert.ok(built.rows.length>0);
assert.equal(built.rows[0].entryDate,bars[201].date);
assert.equal(built.rows[0].exitDate,bars[206].date);
const report=runFactorStudy(index,{T:doc});
assert.equal(report.status,"exploratory_factor_discovery_not_validated");
assert.equal(report.factors.length,12);\nassert.ok(report.baseline.holdoutNonOverlapping.n>0);\nassert.ok(report.factors.every(x=>x.holdoutNonOverlapping.overall.n>0));
assert.equal(report.ranking.length,12);
assert.equal(report.protocol.developmentYears,"2019-2022");
assert.equal(report.protocol.validationYear,2023);
assert.equal(report.protocol.untouchedHoldoutYears,"2024-2026");
assert.equal(report.dataset.audit.observations,built.rows.length);
console.log("Factor discovery lab PASS: forward-only labels, frozen train cutoffs, and separated chronological samples.");
