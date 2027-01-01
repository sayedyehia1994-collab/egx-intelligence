import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

export function normalizeReutersCode(value) {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  if (!code) return null;
  return code.endsWith(".CA") ? code : code + ".CA";
}

function isValidGregorianDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

function isValidOffsetTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match || !isValidGregorianDate(match[1])) return false;
  const [, , hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
}

export function isValidEgyptianIsin(value) {
  if (typeof value !== "string") return false;
  const isin = value.trim().toUpperCase();
  if (!/^EGS[A-Z0-9]{8}[0-9]$/.test(isin)) return false;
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

export function hashNormalizedSecurities(securities) {
  if (!Array.isArray(securities)) throw new Error("normalized securities must be an array");
  const canonicalize = value => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]));
    }
    return value;
  };
  return createHash("sha256").update(JSON.stringify(canonicalize(securities))).digest("hex");
}

export function reconcileTickerMaster(master, directory, captureBytes) {
  if (!Array.isArray(master?.instruments)) throw new Error("ticker master instruments[] is required");
  if (!Array.isArray(directory?.securities)) throw new Error("official directory securities[] is required");
  if (!directory.source_url || !directory.retrieved_at) throw new Error("directory source_url and retrieved_at are required");
  let sourceUrl;
  try { sourceUrl = new URL(directory.source_url); } catch { throw new Error("directory source_url must be a valid HTTPS EGX URL"); }
  if (sourceUrl.protocol !== "https:" || !["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"].includes(sourceUrl.hostname)) {
    throw new Error("directory source_url must use an approved official EGX hostname over HTTPS");
  }
  if (!isValidOffsetTimestamp(directory.retrieved_at)) {
    throw new Error("directory retrieved_at must be a valid Gregorian-date, timezone-aware ISO-8601 timestamp with a UTC offset no greater than ±14:00");
  }
  const capture = directory.capture;
  if (!capture || !/^[a-f0-9]{64}$/i.test(capture.sha256 ?? "")) throw new Error("directory capture.sha256 must be a 64-character SHA-256 of retained original capture bytes");
  if (typeof capture.source_document_path !== "string" || !capture.source_document_path.trim()) {
    throw new Error("directory capture.source_document_path must identify the retained original capture bytes");
  }
  if (!Buffer.isBuffer(captureBytes) && !(captureBytes instanceof Uint8Array)) throw new Error("original capture bytes are required to verify directory.capture.sha256");
  if (captureBytes.byteLength <= 0) throw new Error("original capture bytes must not be empty");
  const actualCaptureSha256 = createHash("sha256").update(captureBytes).digest("hex");
  if (actualCaptureSha256.toLowerCase() !== capture.sha256.toLowerCase()) throw new Error("directory capture SHA-256 does not match retained original capture bytes");
  if (typeof capture.normalization_method !== "string" || !capture.normalization_method.trim()) throw new Error("directory capture normalization_method is required");
  if (typeof capture.normalizer_version !== "string" || !capture.normalizer_version.trim()) throw new Error("directory capture normalizer_version is required");
  if (!/^[a-f0-9]{64}$/i.test(capture.normalized_securities_sha256 ?? "")) throw new Error("directory capture normalized_securities_sha256 must be a 64-character SHA-256");
  const actualNormalizedSecuritiesSha256 = hashNormalizedSecurities(directory.securities);
  if (actualNormalizedSecuritiesSha256.toLowerCase() !== capture.normalized_securities_sha256.toLowerCase()) throw new Error("normalized securities SHA-256 does not match captured directory rows");
  if (!Number.isInteger(capture.page_count) || capture.page_count < 1 || !Number.isInteger(capture.pages_captured) || capture.pages_captured !== capture.page_count) {
    throw new Error("directory capture must include every page (pages_captured must equal page_count)");
  }
  if (!Number.isInteger(capture.reported_total) || capture.reported_total < 1 || capture.reported_total !== directory.securities.length) {
    throw new Error("directory capture reported_total must equal the number of captured security rows");
  }
  if (!Array.isArray(capture.pages) || capture.pages.length !== capture.page_count) {
    throw new Error("directory capture must include per-page evidence for every page");
  }
  const pageNumbers = new Set();
  let pageRowTotal = 0;
  for (const page of capture.pages) {
    if (!Number.isInteger(page?.page_number) || page.page_number < 1 || page.page_number > capture.page_count || pageNumbers.has(page.page_number)) {
      throw new Error("directory capture page numbers must be unique and cover the declared range");
    }
    if (!Number.isInteger(page.row_count) || page.row_count < 0) throw new Error("directory capture page row_count must be a non-negative integer");
    pageNumbers.add(page.page_number);
    pageRowTotal += page.row_count;
  }
  if (pageNumbers.size !== capture.page_count || [...Array(capture.page_count)].some((_, index) => !pageNumbers.has(index + 1))) {
    throw new Error("directory capture page numbers must cover every page from 1 through page_count");
  }
  if (pageRowTotal !== directory.securities.length) throw new Error("per-page row counts must sum to the captured security row count");
  const observedPageRows = new Map([...pageNumbers].map(pageNumber => [pageNumber, 0]));
  for (let index = 0; index < directory.securities.length; index++) {
    const row = directory.securities[index];
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`Invalid official directory row at index ${index}`);
    if (typeof row.reuters_code !== "string" || !row.reuters_code.trim()) throw new Error(`Missing Reuters code in official directory row at index ${index}`);
    if (!Number.isInteger(row.page_number) || !pageNumbers.has(row.page_number)) throw new Error(`Invalid page_number in official directory row at index ${index}`);
    observedPageRows.set(row.page_number, observedPageRows.get(row.page_number) + 1);
  }
  for (const page of capture.pages) {
    if (observedPageRows.get(page.page_number) !== page.row_count) throw new Error(`Declared row_count does not match captured rows for page ${page.page_number}`);
  }

  const official = new Map();
  const duplicateCodes = new Set();
  const isinCodes = new Map();
  for (const row of directory.securities) {
    const code = normalizeReutersCode(row.reuters_code);
    if (!code) throw new Error("Official directory contains a row without a valid Reuters code");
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
    if (!sourceCode) throw new Error(`Invalid source ticker: ${item.source_ticker}`);
    if (sourceSeen.has(sourceCode)) throw new Error(`Duplicate source ticker after normalization: ${sourceCode}`);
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
  const exactCodeMatches = records.filter(record => record.status !== "not_in_current_official_directory").length;
  const checksumValidExactMatches = counts.verified_exact_reuters_and_isin ?? 0;
  const coverageAssessment = {
    status: "NOT_PROVEN",
    source_master_is_authoritative_egx_point_in_time_universe: false,
    source_master_symbols: records.length,
    exact_reuters_code_matches: exactCodeMatches,
    checksum_valid_exact_matches_provisional: checksumValidExactMatches,
    source_symbols_not_in_official_directory: counts.not_in_current_official_directory ?? 0,
    source_symbols_blocked_or_ambiguous: records.length - checksumValidExactMatches - (counts.not_in_current_official_directory ?? 0),
    official_unique_reuters_codes: officialCodes.size,
    official_codes_not_in_source_master: unlinkedOfficial.length,
    full_universe_coverage_claim_permitted: false,
    blockers: [
      "The source ticker master is a third-party screener snapshot, not an authoritative point-in-time EGX universe.",
      "A current directory snapshot does not establish effective-dated identity for historical sessions.",
      "Checksum-valid exact code matches remain provisional until share-class and temporal identity checks pass.",
      "Price-bar coverage has not been measured by instrument and EGX session."
    ]
  };
  return {
    schema_version: "1.0.0",
    generated_at: new Date().toISOString(),
    source: { url: directory.source_url, retrieved_at: directory.retrieved_at, capture_sha256: actualCaptureSha256, capture_byte_length: captureBytes.byteLength, source_document_path: capture.source_document_path, normalization_method: capture.normalization_method, normalizer_version: capture.normalizer_version, normalized_securities_sha256: actualNormalizedSecuritiesSha256, page_count: directory.capture.page_count, pages_captured: directory.capture.pages_captured, page_row_counts: [...directory.capture.pages].sort((a, b) => a.page_number - b.page_number).map(page => ({ page_number: page.page_number, row_count: page.row_count })), reported_count: directory.securities.length },
    source_master_count: records.length,
    official_unique_reuters_codes: officialCodes.size,
    counts,
    coverage_assessment: coverageAssessment,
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
  if (!args.master || !args.directory || !args.capture || !args.out) throw new Error("Usage: node scripts/reconcile-ticker-identities.mjs --master FILE --directory FILE --capture ORIGINAL_BYTES --out FILE");
  const [master, directory, captureBytes] = await Promise.all([
    readFile(args.master, "utf8").then(JSON.parse),
    readFile(args.directory, "utf8").then(JSON.parse),
    readFile(args.capture)
  ]);
  const report = reconcileTickerMaster(master, directory, captureBytes);
  await writeFile(args.out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ source_master_count: report.source_master_count, official_unique_reuters_codes: report.official_unique_reuters_codes, counts: report.counts, unlinked_official_count: report.unlinked_official_reuters_codes.length }, null, 2));
}
