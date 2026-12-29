import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const data=JSON.parse(await readFile("data/reference/egx-investor-flows-monthly.json","utf8"));
const close=(a,b,t=0.2)=>Math.abs(a-b)<=t;
let checks=0;
for(const r of data.reports){
 assert.ok(close(Object.values(r.nationalitySharePct).reduce((a,b)=>a+b,0),100,0.11)); checks++;
 for(const scope of ["listedStocksExcludingDeals","listedStocksIncludingDeals"]){
  const block=r[scope];
  for(const type of ["institutions","retail"]){
   let total=0;
   for(const n of ["egyptians","arabs","foreigners"]){const x=block[type][n];assert.ok(close(x.buy-x.sell,x.netBuy));total+=x.netBuy;checks++;}
   assert.ok(close(total,block[type].totalNetBuy));checks++;
  }
  assert.ok(close(block.institutions.totalNetBuy+block.retail.totalNetBuy,0));checks++;
 }
}
const out={
 asOf:data.asOf,status:data.status,reportCount:data.reports.length,
 periods:data.reports.map(x=>x.period),accountingChecksPassed:checks,
 monthlyNetBuyEgpMillionExcludingDeals:data.reports.map(r=>({period:r.period,...r.derivedNetBuyByNationalityExcludingDealsEgpMillion})),
 coverage:"monthly_market_level_only",limitations:data.definitions.limitations,
 policy:"audit_only_no_signal_authority"
};
const oi=process.argv.indexOf("--out");
if(oi>=0)await writeFile(resolve(process.argv[oi+1]),JSON.stringify(out,null,2)+"\n");
console.log(JSON.stringify(out,null,2));
console.log("EGX investor-flow source audit PASS");
