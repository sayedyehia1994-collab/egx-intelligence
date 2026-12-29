import { readFile, writeFile } from "node:fs/promises";

export function normalizeReutersCode(value) {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  if (!code) return null;
  return code.endsWith(".CA") ? code : \`${code}.CA\`;
}

export function isValidEgyptianIsin(value) {
  if (typeof value !== "string") return false;
  const isin = value.trim().toUpperCase();
  if (!/^EGS[A-Z0-9]{9}$/.test(isin)) return false;
  const expanded = [...isin].map(char => /[A-Z]/.test(char) ? String(char.charCodeAt(0) - 55) : char).join("");
  const digits = [...expanded].map(Number);
  let sum = 0;
  const parity = digits.length % 2;
  for (let index = 0; index < digits.length; index++) {
    let digit = digits[index];
    if (index % 2 === parity) digit *= 2;
    sum += Math.floor(digit / 10) + (digit % 10);
  }
  return sum % 10 === 0;
}

export function reconcileTickerMaster(master, directory) {
  if (!Array.isArray(master?.instruments)) throw new Error("ticker master instruments[] is required");
  if (!Array.isArray(directory?.securities)) throw new Error("official directory securities[] is required");
  if (!directory.source_url || !directory.retrieved_at) throw new Error("directory source_url and retrieved_at are required");

  const official = new Map();
  const duplicateCodes = new Set();
  const isinCodes = new Map();
  for (const row of directory.securities) {
    const code = normalizeReutersCode(row.reuters_code);
    if (!code) continue;
    if (official.has(code)) duplicateCodes.add(code);
    else official.set(code, row);
    const isin = typeof row.isin === "string" ? row.isin.trim().toUpperCase() : "";
    if (isin) {
      if (!isinCodes.has(isin)) isinCodes.set(isin, new Set());
      isinCodes.get(isin).add(code);
    }
  }
  const duplicateIsins = new Set([...isinCodes].filter(([, codes]) => codes.size > 1).map(([isin]) => isin));

  const sourceSeen = new Set();
  const records = master.instruments.map(item => {
    const sourceCode = normalizeReutersCode(item.source_ticker);
    if (!sourceCode) throw new Error(\`Invalid source ticker: \${item.source_ticker}\`);
    if (sourceSeen.has(sourceCode)) throw new Error(\`Duplicate source ticker after normalization: \${sourceCode}\`);
    sourceSeen.add(sourceCode);
    const match = official.get(sourceCode);
    if (!match) return { source_ticker: item.source_ticker, reuters_code: sourceCode, status: "not_in_current_official_directory", canonical_instrument_id: null, isin: null, matched_name: null, reason: "No exact Reuters-code match; do not infer by company name." };
    if (duplicateCodes.has(sourceCode)) return { source_ticker: item.source_ticker, reuters_code: sourceCode, status: "ambiguous_duplicate_official_code", canonical_instrument_id: null, isin: null, matched_name: null, reason: "Official directory contains duplicate Reuters codes." };
    const isin = typeof match.isin === "string" ? match.isin.trim().toUpperCase() : "";
    if (!isValidEgyptianIsin(isin)) return { source_ticker: item.source_ticker, reuters_code: sourceCode, status: "exact_code_missing_valid_isin", canonical_instrument_id: null, isin: isin || null, matched_name: match.company_name ?? null, reason: "Exact code found but the EGX ISIN is absent, malformed or fails the ISO 6166 checksum." };
    if (duplicateIsins.has(isin)) return { source_ticker: item.source_ticker, reuters_code: sourceCode, status: "ambiguous_duplicate_isin", canonical_instrument_id: null, isin, matched_name: match.company_name ?? null, reason: "The same ISIN is assigned to multiple official Reuters codes; share-class identity is ambiguous." };
    return { source_ticker: item.source_ticker, reuters_code: sourceCode, status: "verified_exact_reuters_and_isin", canonical_instrument_id: isin, isin, matched_name: match.company_name ?? null, reason: "Exact Reuters code and checksum-valid EGX ISIN supplied by the official directory; verify share-class uniqueness and historical effective dates before production use." };
  });

  const officialCodes = new Set([...official.keys()]);
  const sourceCodes = new Set(records.map(x => x.reuters_code));
  const unlinkedOfficial = [...officialCodes].filter(code => !sourceCodes.has(code)).sort();
  const counts = Object.fromEntries([...new Set(records.map(x => x.status))].sort().map(status => [status, records.filter(x => x.status === status).length]));
  return {
    schema_version: "1.0.0",
    generated_at: new Date().toISOString(),
    source: { url: directory.source_url, retrieved_at: directory.retrieved_at, reported_count: directory.securities.length },
    source_master_count: records.length,
    official_unique_reuters_codes: officialCodes.size,
    counts,
    unlinked_official_reuters_codes: unlinkedOfficial,
    policy: "Exact Reuters-code matching only. Names are informational and never used to assign identity. ISIN syntax and ISO 6166 checksum are validated; cross-code duplicate ISINs remain blocked. A valid ISIN is provisional until share-class and historical identity checks are complete.",
    records
  };
}

if (process.argv[1]?.endsWith("reconcile-ticker-identities.mjs")) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((all, token, i, arr) => {
    if (token.startsWith("--")) all.push([token.slice(2), arr[i + 1]]);
    return all;
  }, []));
  if (!args.master || !args.directory || !args.out) throw new Error("Usage: node scripts/reconcile-ticker-identities.mjs --master FILE --directory FILE --out FILE");
  const [master, directory] = await Promise.all([
    readFile(args.master, "utf8").then(JSON.parse),
    readFile(args.directory, "utf8").then(JSON.parse)
  ]);
  const report = reconcileTickerMaster(master, directory);
  await writeFile(args.out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ source_master_count: report.source_master_count, official_unique_reuters_codes: report.official_unique_reuters_codes, counts: report.counts, unlinked_official_count: report.unlinked_official_reuters_codes.length }, null, 2));
}
