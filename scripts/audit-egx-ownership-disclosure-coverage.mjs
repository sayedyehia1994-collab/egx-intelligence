import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const source = JSON.parse(await readFile("data/reference/egx-ownership-disclosure-coverage.json", "utf8"));
assert.equal(source.schemaVersion, 1);
const issuerSources = source.sources.filter((item) => item.scope.startsWith("issuer_level"));
const aggregateSources = source.sources.filter((item) => item.scope === "market_aggregate");
const output = {
  asOf: source.asOf,
  status: source.status,
  sourceCount: source.sources.length,
  issuerLevelDisclosureSources: issuerSources.length,
  marketAggregateSources: aggregateSources.length,
  sourcesWithVerifiedHistoricalMachineReadableSeries: source.sources.filter((item) => item.historicalMachineReadableSeriesVerified === true).length,
  requiredTests: source.requiredTests.length,
  unavailableDataClasses: source.unavailable.length,
  policy: "source_availability_audit_only_no_owner_ledger_or_signal_inference"
};
const outIndex = process.argv.indexOf("--out");
if (outIndex >= 0) await writeFile(resolve(process.argv[outIndex + 1]), JSON.stringify(output, null, 2) + "\n");
console.log(JSON.stringify(output, null, 2));
