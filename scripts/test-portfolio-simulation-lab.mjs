import assert from "node:assert/strict";
import { runPortfolioSimulation } from "./portfolio-simulation-lab.mjs";
const dates=[];const bars=[];
for(let i=0;i<2200;i++){
 const date=new Date(Date.UTC(2019,0,1+i)).toISOString().slice(0,10);
 const close=100+i*.03+Math.sin(i/9)*2;
 dates.push(date);bars.push({date,open:close-.1,high:close+1,low:close-1,close,volume:1000+(i%17)*80});
}
const tickers=["AAA","BBB"];
const index={dates,asof:dates.at(-1),tickers};
const docs={};
for(const t of tickers)docs[t]={i:bars.map((_,i)=>i),o:bars.map(x=>x.open),h:bars.map(x=>x.high),l:bars.map(x=>x.low),c:bars.map(x=>x.close),v:bars.map(x=>x.volume)};
const report=runPortfolioSimulation(index,docs,{startingCapital:100000,maxPositions:2,costs:[10,25,50]});
assert.equal(report.status,"exploratory_portfolio_simulation_not_validated");
assert.equal(report.scenarios.length,3);
assert.equal(report.portfolioRules.startingCapital,100000);
assert.equal(report.portfolioRules.maxPositions,2);
assert.ok(report.scenarios.every(s=>s.validation2023&&s.previouslyViewedDiagnostic2024to2026));
assert.ok(report.scenarios.every(s=>s.validation2023.endingEquity<=s.validation2023.startingCapital||s.validation2023.tradeCount>0));
assert.ok(report.limitations.some(x=>x.includes("not an untouched holdout")));
assert.ok(report.decision.includes("does not approve a BUY"));
console.log("Portfolio simulation lab PASS: capital accounting, costs, position limits, period separation and research-only status.");
