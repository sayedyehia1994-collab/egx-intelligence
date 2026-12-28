import { readFile, writeFile } from "node:fs/promises";

const input = "data/reference/egx-microstructure-source-audit.json";
const outArg = process.argv.indexOf("--out");
const out = outArg >= 0 ? process.argv[outArg + 1] : null;
const audit = JSON.parse(await readFile(input, "utf8"));
const requiredFindings = ["top_of_book", "aggregate_market", "full_order_book", "institutional_level2"];
for (const key of requiredFindings) {
  if (!audit.findings[key]) throw new Error(`Missing microstructure finding: ${key}`);
}
if (audit.findings.top_of_book.status !== "public_delayed_snapshot_documented") throw new Error("Top-of-book public snapshot status changed");
if (audit.findings.aggregate_market.status !== "public_exchange_market_totals") throw new Error("EGX aggregate market totals status changed");
if (audit.findings.full_order_book.status !== "not_available_free_publicly_verified") throw new Error("Full order-book free-access gate must remain closed");
if (audit.findings.institutional_level2.status !== "commercial_vendor_catalog_only") throw new Error("Commercial Level 2 must not be represented as free");
const result = {
  schema_version: 1,
  asOf: audit.as_of,
  status: audit.status,
  sourceCount: audit.sources.length,
  topOfBookFields: audit.findings.top_of_book.fields,
  aggregateMarketFields: audit.findings.aggregate_market.fields,
  fullOrderBookFreeAccessVerified: audit.findings.full_order_book.public_free_level2_access_verified,
  historicalDepthVerified: audit.findings.top_of_book.historical_depth_verified,
  redistributionRightsVerified: audit.findings.top_of_book.redistribution_rights_verified,
  policy: audit.policy,
  engineControls: audit.engine_controls
};
if (out) await writeFile(out, JSON.stringify(result, null, 2) + "\n");
else process.stdout.write(JSON.stringify(result, null, 2) + "\n");
