import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const data = JSON.parse(await readFile("data/reference/egx-investor-flows-monthly.json", "utf8"));
assert.equal(data.schemaVersion, 1);
assert.equal(data.asOf, "2026-12-28");
assert.equal(data.status, "partial_source_backed_monthly_sample_not_historical_census");
assert.equal(data.reports.length, 3);
assert.deepEqual(data.reports.map(x => x.period), ["2026-09", "2026-10", "2026-11"]);
const close = (a, b, tolerance = 0.2) => Math.abs(a - b) <= tolerance;
for (const report of data.reports) {
  assert.ok(report.sourceUrl.startsWith("https://beta.egx.com.eg/api/periodicals/reports/"));
  assert.ok(report.sourcePages.includes(4) && report.sourcePages.includes(5));
  assert.ok(report.issuedAt && report.periodStart && report.periodEnd);
  const shares = Object.values(report.nationalitySharePct).reduce((a,b) => a+b, 0);
  assert.ok(close(shares, 100, 0.11), `${report.period}: nationality shares should total 100%`);
  for (const scope of ["listedStocksExcludingDeals", "listedStocksIncludingDeals"]) {
    const block = report[scope];
    for (const type of ["institutions", "retail"]) {
      const segment = block[type];
      let sum = 0;
      for (const nationality of ["egyptians", "arabs", "foreigners"]) {
        const row = segment[nationality];
        assert.ok(Number.isFinite(row.buy) && Number.isFinite(row.sell) && Number.isFinite(row.netBuy));
        assert.ok(close(row.buy - row.sell, row.netBuy), `${report.period} ${scope} ${type} ${nationality}: buy-sell mismatch`);
        sum += row.netBuy;
      }
      assert.ok(close(sum, segment.totalNetBuy), `${report.period} ${scope} ${type}: nationality totals mismatch`);
    }
    assert.ok(close(block.institutions.totalNetBuy + block.retail.totalNetBuy, 0), `${report.period} ${scope}: institution/retail net flow should offset`);
  }
}
assert.equal(data.reports[0].headlineNetBuyExcludingDealsEgpMillion.foreigners, 350.9);
assert.equal(data.reports[1].headlineNetBuyExcludingDealsEgpMillion.foreigners, 21500.1);
assert.equal(data.reports[2].headlineNetBuyExcludingDealsEgpMillion.foreigners, 692.0);
assert.ok(data.definitions.limitations.some(x => x.includes("daily or weekly")));
console.log("EGX investor-flow monthly source and accounting checks PASS");
