import assert from "node:assert/strict";
import { runMultiFactorRobustness, matches } from "./multi-factor-robustness-lab.mjs";
const bars=[];
for(let i=0;i<2600;i++){
 const date=new Date(Date.UTC(2019,0,1+i)).toISOString().slice(0,10);
 const trend=i*.018,cycle=Math.sin(i/8)*1.8+Math.sin(i/29)*.8;
 const close=100+trend+cycle,volume=1000+((i*43)%1300)+(i%11)*80;
 bars.push({date,open:close-.1,high:close+1+(i%3)*.1,low:close-1,close,volume});
}
const dates=bars.map(x=>x.date),index={dates,asof:dates.at(-1),tickers:["T"]};
const doc={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const report=runMultiFactorRobustness(index,{T:doc},{minValidationN:1});
assert.equal(report.status,"exploratory_multi_factor_robustness_not_validated");
assert.equal(report.candidates.length,5);
assert.equal(report.protocol.developmentYears,"2019-2022");
assert.equal(report.protocol.validationYear,2023);
assert.equal(report.protocol.previouslyViewedDiagnosticYears,"2024-2026");
assert.ok(report.candidates.every(x=>x.cutoffs&&x.validation.selected&&x.validation.regime));
assert.ok(report.candidates.every(x=>x.validation.nonOverlappingEverySixthSignal.n<=x.validation.selected.n));
assert.ok(report.candidates.every(x=>x.previouslyViewedPeriodDiagnostic.byYear));
assert.ok(report.qualityGated.audit.observations>0);
assert.equal(report.qualityGated.audit.eligible+report.qualityGated.audit.excluded,report.qualityGated.audit.observations);
assert.ok(report.qualityGated.candidates.every(x=>x.cutoffs&&x.validation.selected&&x.previouslyViewedPeriodDiagnostic.byYear));
assert.equal(report.qualityGated.thresholds.core20MaxCalendarSpanDays,45);
assert.ok(report.limitations.some(x=>x.includes("not an untouched holdout")));
assert.equal(report.decision,"No candidate is approved as a BUY signal or production forecast.");
assert.equal(matches({features:{momentum20:5,volumeAcceleration5v20:2}},{factors:["momentum20","volumeAcceleration5v20"]},{momentum20:{q60:null},volumeAcceleration5v20:{q60:null}}),false);
console.log("Multi-factor robustness lab PASS: development-only cutoffs, validation ranking, non-overlap and regime/year diagnostics.");
