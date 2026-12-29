import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const data=JSON.parse(await readFile("data/reference/egx-investor-flows-monthly.json","utf8"));
assert.equal(data.schemaVersion,1);
assert.equal(data.asOf,"2026-12-28");
assert.equal(data.status,"partial_source_backed_monthly_sample_not_historical_census");
assert.deepEqual(data.reports.map(x=>x.period),["2026-09","2026-10","2026-11"]);
const close=(a,b,t=0.2)=>Math.abs(a-b)<=t;
for(const r of data.reports){
 assert.ok(r.sourceUrl.startsWith("https://beta.egx.com.eg/api/periodicals/reports/"));
 assert.ok(r.sourcePages.includes(4)&&r.sourcePages.includes(5));
 assert.ok(r.issuedAt&&r.periodStart&&r.periodEnd);
 assert.ok(close(Object.values(r.nationalitySharePct).reduce((a,b)=>a+b,0),100,0.11));
 for(const scope of ["listedStocksExcludingDeals","listedStocksIncludingDeals"]){
  const block=r[scope];
  for(const type of ["institutions","retail"]){
   let sum=0;
   for(const n of ["egyptians","arabs","foreigners"]){
    const x=block[type][n];
    assert.ok(Number.isFinite(x.buy)&&Number.isFinite(x.sell)&&Number.isFinite(x.netBuy));
    assert.ok(close(x.buy-x.sell,x.netBuy),`${r.period} ${scope} ${type} ${n}: buy/sell mismatch`);
    sum+=x.netBuy;
   }
   assert.ok(close(sum,block[type].totalNetBuy),`${r.period} ${scope} ${type}: nationality sum mismatch`);
  }
  assert.ok(close(block.institutions.totalNetBuy+block.retail.totalNetBuy,0),`${r.period} ${scope}: institution/retail net flows should offset`);
 }
 for(const n of ["egyptians","arabs","foreigners"]){
  const derived=r.listedStocksExcludingDeals.institutions[n].netBuy+r.listedStocksExcludingDeals.retail[n].netBuy;
  assert.ok(close(derived,r.derivedNetBuyByNationalityExcludingDealsEgpMillion[n]));
 }
 for(const n of ["arabs","foreigners"]){
  assert.ok(close(r.reportedNarrativeNetBuyExcludingDealsEgpMillion[n],r.derivedNetBuyByNationalityExcludingDealsEgpMillion[n]),`${r.period} ${n}: report narrative/table mismatch`);
 }
}
assert.equal(data.reports[0].derivedNetBuyByNationalityExcludingDealsEgpMillion.foreigners,350.9);
assert.equal(data.reports[1].derivedNetBuyByNationalityExcludingDealsEgpMillion.foreigners,-2289.8);
assert.equal(data.reports[2].derivedNetBuyByNationalityExcludingDealsEgpMillion.foreigners,692.0);
assert.ok(data.definitions.limitations.some(x=>x.includes("daily or weekly")));
console.log("EGX investor-flow monthly source and accounting checks PASS");
