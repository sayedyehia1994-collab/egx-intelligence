import assert from "node:assert/strict";
import { candidateSignals, runCandidateLab } from "./strategy-candidate-lab.mjs";
import { filterSignalsByHardListingStatus } from "./listing-status-exclusions.mjs";
const bars=[];
for(let i=0;i<260;i++){const close=100+i*0.12+Math.sin(i/4)*0.7;bars.push({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),open:close-0.1,high:close+0.7,low:close-0.7,close,volume:1000+(i%7)*10});}
const found=candidateSignals(bars,"TEST");
assert.deepEqual(Object.keys(found),["trend_pullback","volume_breakout","trend_reclaim"]);
for(const signals of Object.values(found))assert.ok(signals.every(x=>x.ticker==="TEST"&&x.index>=200&&x.index<bars.length-1));
const dates=bars.map(x=>x.date),index={dates,asof:dates.at(-1),tickers:["TEST"]};
const doc={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const delisting={events:[{id:"TEST-final-delisting",ticker:"TEST",from:bars[240].date,to:bars.at(-1).date,classification:"reported_final_delisting"}]};
const filtered=filterSignalsByHardListingStatus(bars,[{ticker:"TEST",index:220},{ticker:"TEST",index:245}],"TEST",delisting.events,{lookbackBars:200,maxForwardBars:6});
assert.equal(filtered.kept.length,1);
assert.equal(filtered.excluded.length,1);
const report=runCandidateLab(index,{TEST:doc},{exclusions:delisting});
assert.equal(report.status,"exploratory_candidates_not_validated");
assert.deepEqual(report.periodPolicy,{development:"2019-2023",previouslyViewedDiagnostic:"2024-2026",untouchedHoldoutAvailable:false});
assert.ok(report.limitations.some(item=>item.includes("not an untouched holdout")));
assert.equal(report.listingStatusAudit.hardEventsLoaded,1);
assert.equal(Object.keys(report.strategies).length,3);
for(const rows of Object.values(report.strategies)){assert.equal(rows.length,8);assert.ok(rows.every(x=>x.stopPct===2&&[2,3,4,5].includes(x.horizon)));assert.ok(rows.every(x=>x.periods&&"development_2019_2023" in x.periods&&"previously_viewed_diagnostic_2024_2026" in x.periods));}
assert.equal(report.dataset.tickerCoverage.tickersWithBars,1);
assert.equal(report.dataset.tickerCoverage.barCountMax,260);
assert.equal(report.dataset.tickerCoverage.historyDepth.atLeast250,1);
assert.equal(report.dataset.tickerCoverage.historyDepth.atLeast500,0);
assert.equal(report.dataset.tickerCoverage.historyDepth.exactlyOneBar,0);
assert.equal(report.dataset.tickerCoverage.annualBarCoverage["2020"],260);
assert.equal(report.dataset.tickerCoverage.lowCoverageTickers.length,0);
console.log("Strategy candidate lab PASS: no-lookahead candidates, execution rules, and per-ticker/year coverage diagnostics.");
