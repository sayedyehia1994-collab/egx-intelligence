import assert from "node:assert/strict";
import { candidateSignals, filterHardRegimeSignals, runCandidateLab } from "./strategy-candidate-lab.mjs";
const bars=[];
for(let i=0;i<260;i++){const close=100+i*0.12+Math.sin(i/4)*0.7;bars.push({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),open:close-0.1,high:close+0.7,low:close-0.7,close,volume:1000+(i%7)*10});}
const filterBars=Array.from({length:600},(_,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10)}));
const filterResult=filterHardRegimeSignals(filterBars,[{ticker:"TEST",index:206},{ticker:"TEST",index:450}],2,
 [{from:filterBars[205].date,to:filterBars[205].date}]);
assert.deepEqual(filterResult.kept.map(x=>x.index),[450]);
assert.deepEqual(filterResult.excluded.map(x=>x.index),[206],
 "a hard-regime event inside the 200-bar feature lookback must exclude the candidate");
const incompleteFilter=filterHardRegimeSignals(filterBars,[{ticker:"TEST",index:598}],2,[]);
assert.equal(incompleteFilter.kept.length,0);
assert.deepEqual(incompleteFilter.incomplete.map(x=>x.index),[598],
 "candidate paths without a complete requested outcome horizon must not enter strategy metrics");
const found=candidateSignals(bars,"TEST");
assert.deepEqual(Object.keys(found),["trend_pullback","volume_breakout","trend_reclaim"]);
for(const signals of Object.values(found))assert.ok(signals.every(x=>x.ticker==="TEST"&&x.index>=200&&x.index<bars.length-1));
const dates=bars.map(x=>x.date),index={dates,asof:dates.at(-1),tickers:["TEST"]};
const doc={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const report=runCandidateLab(index,{TEST:doc},{exclusions:{events:[{id:"TEST-special-regime",ticker:"TEST",from:bars[220].date,to:bars[220].date,classification:"special_trading_mechanism_review"}]}});
assert.equal(report.hardRegimeExclusionAudit.eventsLoaded,1);
assert.ok(report.hardRegimeExclusionAudit.excludedSignalsByHorizon);
assert.ok(report.hardRegimeExclusionAudit.incompleteOutcomeSignalsByHorizon);
assert.equal(report.status,"exploratory_candidates_not_validated");
assert.equal(Object.keys(report.strategies).length,3);
for(const rows of Object.values(report.strategies)){assert.equal(rows.length,8);assert.ok(rows.every(x=>x.stopPct===2&&[2,3,4,5].includes(x.horizon)));assert.ok(rows.every(x=>x.periods&&"development_2019_2023" in x.periods&&"holdout_2024_2026" in x.periods));assert.ok(rows.every(x=>x.periodInterpretation.includes("previously viewed diagnostic")));}
assert.equal(report.dataset.tickerCoverage.tickersWithBars,1);
assert.equal(report.dataset.tickerCoverage.barCountMax,260);
assert.equal(report.dataset.tickerCoverage.historyDepth.atLeast250,1);
assert.equal(report.dataset.tickerCoverage.historyDepth.atLeast500,0);
assert.equal(report.dataset.tickerCoverage.historyDepth.exactlyOneBar,0);
assert.equal(report.dataset.tickerCoverage.annualBarCoverage["2020"],260);
assert.equal(report.dataset.tickerCoverage.lowCoverageTickers.length,0);
console.log("Strategy candidate lab PASS: no-lookahead candidates, execution rules, and per-ticker/year coverage diagnostics.");
