import assert from "node:assert/strict";
import { extractLastUpdated, normalizeCellText, parseHtmlTables } from "./daily-sovereign-debt-refresh.mjs";

const html = `
<html><body>
<p>This page was last updated 28 Dec 2026.</p>
<table><thead><tr><th>Tenor</th><th>W. A. Yield %</th><th>Value (EGP Mio)</th></tr></thead>
<tbody>
<tr><td>3 Months</td><td>24.813</td><td>4,301.825</td></tr>
<tr><td>6 Months</td><td>25.695</td><td>48,501.475</td></tr>
</tbody></table>
<table><tr><th>ISIN</th><th>Maturity</th></tr><tr><td>EGT9980T6R10</td><td>29/06/2027</td></tr></table>
</body></html>`;

const tables = parseHtmlTables(html);
assert.equal(tables.length, 2);
assert.deepEqual(tables[0][0], ["Tenor", "W. A. Yield %", "Value (EGP Mio)"]);
assert.deepEqual(tables[0][1], ["3 Months", "24.813", "4,301.825"]);
assert.deepEqual(tables[1][1], ["EGT9980T6R10", "29/06/2027"]);
assert.match(extractLastUpdated(html), /28 Dec 2026/);
assert.equal(normalizeCellText("A&nbsp;&amp;&nbsp;B<br/>C"), "A & B C");
assert.deepEqual(parseHtmlTables("<html><body>No tables</body></html>"), []);
assert.equal(extractLastUpdated("<p>Nothing updated here</p>"), null);
process.stdout.write("Daily sovereign-debt parser fixtures PASS\n");
