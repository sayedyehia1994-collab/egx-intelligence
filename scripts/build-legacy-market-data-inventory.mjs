import { createHash } from "node:crypto";
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, basename, dirname } from "node:path";

const REQUIRED = ["i", "o", "h", "l", "c", "v"];
const finite = value => typeof value === "number" && Number.isFinite(value);
const sha256 = value => createHash("sha256").update(value).digest("hex");
const validIsoDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

export function buildLegacyArchiveInventory(index, fileRecords) {
  const dates = Array.isArray(index?.dates) ? index.dates : [];
  const tickerNames = Array.isArray(index?.tickers)
    ? index.tickers
    : Object.keys(index?.tickers || {});
  const dateErrors = [];
  for (let i = 0; i < dates.length; i++) {
    if (!validIsoDate(dates[i]) || (i > 0 && dates[i] <= dates[i - 1])) {
      dateErrors.push({ index: i, value: dates[i] ?? null, reason: "invalid_or_non_ascending_session_date" });
    }
  }

  const expected = new Set(tickerNames.map(ticker => `${ticker}.json`));
  const actual = new Set(fileRecords.map(file => basename(file.name)));
  const missingFiles = [...expected].filter(name => !actual.has(name)).sort();
  const unindexedFiles = [...actual].filter(name => !expected.has(name)).sort();
  const duplicateTickers = tickerNames.filter((ticker, i) => tickerNames.indexOf(ticker) !== i);
  const tickers = [];
  let totalBytes = 0;
  let totalBars = 0;
  let totalInvalidBars = 0;
  let totalOpenProxyOutsideRangeBars = 0;
  let totalOpenProxyUnavailableBars = 0;
  let totalArrayLengthMismatches = 0;
  let totalMissingIndexSlots = 0;

  for (const file of fileRecords.slice().sort((a, b) => a.name.localeCompare(b.name))) {
    const raw = Buffer.isBuffer(file.raw) ? file.raw : Buffer.from(file.raw);
    const ticker = basename(file.name).replace(/\.json$/i, "");
    let document;
    try {
      document = JSON.parse(raw.toString("utf8"));
    } catch {
      tickers.push({ ticker, file: file.name, bytes: raw.length, sha256: sha256(raw), parseError: true });
      totalBytes += raw.length;
      continue;
    }

    const lengths = Object.fromEntries(REQUIRED.map(key => [key, Array.isArray(document[key]) ? document[key].length : null]));
    const presentLengths = REQUIRED.map(key => lengths[key]).filter(Number.isInteger);
    const arrayLengthMismatch = presentLengths.length !== REQUIRED.length ||
      new Set(presentLengths).size !== 1;
    const rowCount = presentLengths.length ? Math.min(...presentLengths) : 0;
    const issues = [];
    if (arrayLengthMismatch) issues.push("required_array_missing_or_length_mismatch");
    let invalidBars = 0;
    let openProxyOutsideRangeCount = 0;
    let openProxyUnavailableCount = 0;
    let duplicateOrUnorderedIndexes = 0;
    let outOfRangeIndexes = 0;
    let previousIndex = -1;
    const validIndexes = [];
    const invalidSamples = [];

    for (let row = 0; row < rowCount; row++) {
      const idx = document.i[row];
      const open = document.o[row];
      const high = document.h[row];
      const low = document.l[row];
      const close = document.c[row];
      const volume = document.v[row];
      const reasons = [];
      if (!Number.isInteger(idx) || idx < 0 || idx >= dates.length) {
        outOfRangeIndexes++;
        reasons.push("index_out_of_range");
      } else if (idx <= previousIndex) {
        duplicateOrUnorderedIndexes++;
        reasons.push("duplicate_or_unordered_index");
      } else {
        previousIndex = idx;
        validIndexes.push(idx);
      }
      if (![high, low, close, volume].every(finite) || high <= 0 || low <= 0 ||
        close <= 0 || volume < 0 || high < low || close < low || close > high) {
        reasons.push("invalid_ohlcv");
      }
      // Open is a previous-close proxy on historical bars and can be null on exchange bars.
      if (!finite(open) || open <= 0) openProxyUnavailableCount++;
      else if (finite(high) && finite(low) && (open < low || open > high)) openProxyOutsideRangeCount++;
      if (reasons.length) {
        invalidBars++;
        if (invalidSamples.length < 20) invalidSamples.push({
          row, index: idx ?? null,
          date: Number.isInteger(idx) && idx >= 0 && idx < dates.length ? dates[idx] : null,
          open: document.o[row] ?? null, high: high ?? null, low: low ?? null,
          close: close ?? null, volume: volume ?? null, reasons
        });
      }
    }
    if (invalidBars) issues.push("invalid_ohlcv_or_index_rows");
    if (outOfRangeIndexes) issues.push("index_out_of_range");
    if (duplicateOrUnorderedIndexes) issues.push("duplicate_or_unordered_indexes");
    const firstIndex = validIndexes.length ? validIndexes[0] : null;
    const lastIndex = validIndexes.length ? validIndexes.at(-1) : null;
    const gaps = [];
    for (let i = 1; i < validIndexes.length; i++) {
      const previous = validIndexes[i - 1];
      const current = validIndexes[i];
      const missing = current - previous - 1;
      if (missing > 0) gaps.push({
        count: missing,
        fromIndex: previous + 1,
        toIndex: current - 1,
        fromDate: dates[previous + 1] ?? null,
        toDate: dates[current - 1] ?? null
      });
    }
    const missingIndexSlots = gaps.reduce((sum, gap) => sum + gap.count, 0);
    const largestGapWindows = gaps.slice().sort((a, b) => b.count - a.count).slice(0, 10);
    totalMissingIndexSlots += missingIndexSlots;
    const record = {
      ticker, file: file.name, bytes: raw.length, sha256: sha256(raw),
      rowCount, validIndexCount: validIndexes.length,
      firstIndex, firstDate: firstIndex === null ? null : dates[firstIndex],
      lastIndex, lastDate: lastIndex === null ? null : dates[lastIndex],
      indexCoveragePct: dates.length ? Number((validIndexes.length / dates.length * 100).toFixed(2)) : null,
      gapCount: gaps.length, missingIndexSlots,
      maxMissingIndexGap: gaps.length ? Math.max(...gaps.map(gap => gap.count)) : 0,
      largestGapWindows,
      invalidBars, invalidSamples, openProxyOutsideRangeCount, openProxyUnavailableCount,
      arrayLengthMismatch, issues
    };
    tickers.push(record);
    totalBytes += raw.length;
    totalBars += rowCount;
    totalInvalidBars += invalidBars;
    totalOpenProxyOutsideRangeBars += openProxyOutsideRangeCount;
    totalOpenProxyUnavailableBars += openProxyUnavailableCount;
    if (arrayLengthMismatch) totalArrayLengthMismatches++;
  }

  const completeFileSet = missingFiles.length === 0 && unindexedFiles.length === 0 &&
    duplicateTickers.length === 0;
  const parseFailures = tickers.filter(item => item.parseError).length;
  const report = {
    schemaVersion: 1,
    status: "legacy_market_data_inventory_diagnostic_not_migration_approval",
    generatedAt: new Date().toISOString(),
    source: {
      repository: "sayedyehia1994-collab/egx-screener-site",
      ref: "main",
      dataset: "chart-data-index.json + chart-data/*.json",
      indexAsOf: index?.asof ?? null,
      perBarSourceProvenanceEmbedded: false,
      openBasis: "previous_close_proxy_not_observed_open",
      rawVersusAdjustedBasis: "unknown",
      repositoryLicenseDeclared: false,
      dataUsageRightsVerified: false
    },
    index: {
      tickerCount: tickerNames.length,
      sessionCount: dates.length,
      firstSession: dates[0] ?? null,
      lastSession: dates.at(-1) ?? null,
      dateOrderErrors: dateErrors
    },
    totals: {
      filesFound: fileRecords.length,
      expectedFiles: tickerNames.length,
      completeFileSet,
      missingFiles: missingFiles.length,
      unindexedFiles: unindexedFiles.length,
      duplicateTickers: duplicateTickers.length,
      totalFileBytes: totalBytes,
      totalFileMiB: Number((totalBytes / 1048576).toFixed(3)),
      totalBars: totalBars,
      totalMissingIndexSlots,
      invalidBars: totalInvalidBars,
      openProxyOutsideRangeBars: totalOpenProxyOutsideRangeBars,
      openProxyUnavailableBars: totalOpenProxyUnavailableBars,
      arrayLengthMismatches: totalArrayLengthMismatches,
      parseFailures
    },
    migrationDecision: {
      eligible: false,
      reason: "Inventory is not a rights grant. Source lineage, raw/adjusted basis, and data-use permission remain unverified.",
      requiredBeforeCopy: [
        "written confirmation of data-use and redistribution rights",
        "source and measurement provenance for every series",
        "raw-versus-adjusted basis reconciliation",
        "full file-set and SHA-256 comparison after authorized transfer",
        "semantic OHLCV and session-coverage reconciliation"
      ]
    },
    fileSet: { missingFiles, unindexedFiles, duplicateTickers },
    tickers
  };
  return report;
}

async function main() {
  const args = process.argv.slice(2);
  const value = (key, fallback) => {
    const i = args.indexOf(key);
    return i >= 0 ? args[i + 1] : fallback;
  };
  const inputDir = resolve(value("--input-dir", "legacy-data"));
  const out = resolve(value("--out", "/tmp/legacy-market-data-inventory.json"));
  const indexRaw = await readFile(join(inputDir, "chart-data-index.json"));
  const index = JSON.parse(indexRaw.toString("utf8"));
  const directory = join(inputDir, "chart-data");
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.filter(item => item.isFile() && item.name.endsWith(".json"))) {
    const raw = await readFile(join(directory, entry.name));
    files.push({ name: entry.name, raw });
  }
  const report = buildLegacyArchiveInventory(index, files);
  report.index.sha256 = sha256(indexRaw);
  report.index.bytes = indexRaw.length;
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({
    out, status: report.status, index: report.index, totals: report.totals,
    migrationEligible: report.migrationDecision.eligible
  }, null, 2));
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) await main();
