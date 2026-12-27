import assert from "node:assert/strict";
import { runFactorInteractionStudy } from "./factor-interaction-lab.mjs";
const bars=[];
for(let i=0;i<2200;i++){
 const date=new Date(Date.UTC(2019,0,1+i)).toISOString().slice(0,10);
 const c=100+i*.025+Math.sin(i/7)*2+Math.sin(i/31);
 const volume=1000+((i*37)%700)+(i%9)*100;
 bars.push({date,open:c-.1,high:c+1,low:c-1,close:c,volume});
}
const dates=bars.map(x=>x.date);
const index={dates,asof:dates.at(-1),tickers:["T"]};
const doc={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const report=runFactorInteractionStudy(index,{T:doc},{minCellN:1});
assert.equal(report.status,"exploratory_factor_interaction_diagnostics_not_validated");
assert.equal(report.pairs.length,5);
assert.equal(report.protocol.developmentYears,"2019-2022");
assert.equal(report.protocol.validationYear,2023);
assert.equal(report.protocol.previouslyViewedDiagnosticYears,"2024-2026");
assert.ok(report.pairs.every(p=>p.trainingCutoffs&&p.validation.cells.length===25&&p.previouslyViewedHoldoutDiagnostic.cells.length===25));
assert.ok(report.qualityGated.audit.observations>0);
assert.equal(report.qualityGated.audit.eligible+report.qualityGated.audit.excluded,report.qualityGated.audit.observations);
assert.ok(report.qualityGated.pairs.every(p=>p.trainingCutoffs&&p.validation.cells.length===25));
assert.equal(report.qualityGated.thresholds.core20MaxCalendarSpanDays,45);
assert.ok(report.validationResearchRanking.every((x,i)=>x.rank===i+1));
assert.ok(report.limitations.some(x=>x.includes("not an untouched holdout")));
console.log("Factor interaction lab PASS: frozen development cutoffs, validation-only ranking, and explicitly non-independent diagnostic period.");
