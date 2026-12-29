import { readFile, writeFile } from "node:fs/promises";

const OFFICIAL_HOST = "beta.egx.com.eg";
const OFFICIAL_PATHS = new Set(["/en/listed/stocks", "/ar/listed/stocks"]);

export function normalizeReutersCode(value) {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  if (!code) return null;
  return code.endsWith(".CA") ? code : code + ".CA";
}

export function isValidEgyptianIsin(value) {
  if (typeof value !== "string") return false;
  const isin = value.trim().toUpperCase();
  if (!/^EGS[A-Z0-9]{8}[0-9]$/.test(isin)) return false;
  const expanded = [...isin].map(char => /[A-Z]/.test(char) ? String(char.charCodeAt(0) - 55) : char).join("");
  let sum = 0;
  let doubleDigit = false;
  for (let index = expanded.length - 1; index >= 0; index -= 1) {
    let digit = Number(expanded[index]);
    if (doubleDigit) digit *= 2;
    sum += Math.floor(digit / 10) + (digit % 10);
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

function validCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return false;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day && Number.isFinite(Date.parse(value));
}

function validateOfficialDirectoryCapture(directory) {
  if (!Array.isArray(directory?.securities) || directory.securities.length === 0) throw new Error("official_directory_securities_required");
  let source;
  try { source = new URL(directory.source_url); } catch { throw new Error("official_egx_directory_source_url_required"); }
  if (source.protocol !== "https:" || source.hostname !== OFFICIAL_HOST || !OFFICIAL_PATHS.has(source.pathname)) throw new Error("source_must_be_official_egx_listed_securities_directory");
  if (!validCalendarDate(directory.retrieved_at)) throw new Error("valid_timezone_aware_retrieved_at_required");

  const p = directory.pagination;
  if (!p || !Number.isInteger(p.total_pages) || p.total_pages < 1 ||
      !Number.isInteger(p.rows_per_page) || p.rows_per_page < 1 ||
      !Number.isInteger(p.reported_total) || p.reported_total < 1 ||
      !Array.isArray(p.captured_pages) || !Array.isArray(p.page_row_counts)) throw new Error("complete_directory_pagination_metadata_required");
  const expectedPages = Array.from({ length: p.total_pages }, (_, i) => i + 1);
  if (JSON.stringify(p.captured_pages) !== JSON.stringify(expectedPages)) throw new Error("all_official_directory_pages_must_be_captured_in_order");
  if (p.page_row_counts.length !== p.total_pages ||
      p.page_row_counts.some(n => !Number.isInteger(n) || n < 0 || n > p.rows_per_page) ||
      p.page_row_counts.reduce((sum, n) => sum + n, 0) !== directory.securities.length) throw new Error("directory_page_row_counts_do_not_reconcile");
  if (p.reported_total !== directory.securities.length) throw new Error("directory_reported_total_does_not_match_captured_rows");
  if (directory.securities.some(row => !row || typeof row.reuters_code !== "string" || !row.reuters_code.trim())) throw new Error("every_official_directory_row_requires_reuters_code");
}

export function reconcileTickerMaster(master, directory) {
  if (!Array.isArray(master?.instruments)) throw new Error("ticker master instruments[] is required");
  validateOfficialDirectoryCapture(directory);
  const official = new Map(), duplicateCodes = new Set();
  const isinOwners = new Map(), duplicateIsins = new Set();
  for (const row of directory.securities) {
    const code = normalizeReutersCode(row.reuters_code);
    if (official.has(code)) duplicateCodes.add(code);
    else official.set(code, row);
    if (isValidEgyptianIsin(row.isin)) {
      const isin = row.isin.trim().toUpperCase();
      if (isinOwners.has(isin)) duplicateIsins.add(isin);
      else isinOwners.set(isin, code);
    }
  }
  const sourceSeen = new Set();
  const records = master.instruments.map(item => {
    const sourceCode = normalizeReutersCode(item.source_ticker);
    if (!sourceCode) throw new Error("Invalid source ticker: " + item.source_ticker);
    if (sourceSeen.has(sourceCode)) throw new Error("Duplicate source ticker after normalization: " + sourceCode);
    sourceSeen.add(sourceCode);
    const match = official.get(sourceCode);
    if (!match) return { source_ticker:item.source_ticker,reuters_code:sourceCode,status:"not_in_current_official_directory",security_classification:"unclassified",canonical_instrument_id:null,isin:null,matched_name:null,reason:"No exact Reuters-code match; do not infer by company name." };
    if (duplicateCodes.has(sourceCode)) return { source_ticker:item.source_ticker,reuters_code:sourceCode,status:"ambiguous_duplicate_official_code",security_classification:"unclassified",canonical_instrument_id:null,isin:null,matched_name:null,reason:"Official directory contains duplicate Reuters codes." };
    const isin = typeof match.isin === "string" ? match.isin.trim().toUpperCase() : "";
    if (!isValidEgyptianIsin(isin)) return { source_ticker:item.source_ticker,reuters_code:sourceCode,status:"exact_code_missing_valid_isin",security_classification:"unclassified",canonical_instrument_id:null,isin:isin||null,matched_name:match.company_name??null,reason:"Exact code found but the official EGX ISIN is missing, malformed, or fails its ISO 6166 Luhn check digit." };
    if (duplicateIsins.has(isin)) return { source_ticker:item.source_ticker,reuters_code:sourceCode,status:"ambiguous_duplicate_official_isin",security_classification:"unclassified",canonical_instrument_id:null,isin,matched_name:match.company_name??null,reason:"The official directory assigns the same checksum-valid ISIN to multiple Reuters codes." };
    return { source_ticker:item.source_ticker,reuters_code:sourceCode,status:"verified_exact_reuters_and_isin",security_classification:"unclassified_official_listed_security",canonical_instrument_id:isin,isin,matched_name:match.company_name??null,reason:"Exact Reuters code and checksum-valid, unique EGX ISIN supplied by the official directory; classify security type and verify share-class uniqueness before production use." };
  });
  const officialCodes = new Set(official.keys()), sourceCodes = new Set(records.map(x=>x.reuters_code));
  const unlinkedOfficial = [...officialCodes].filter(code=>!sourceCodes.has(code)).sort();
  const counts = Object.fromEntries([...new Set(records.map(x=>x.status))].sort().map(status=>[status,records.filter(x=>x.status===status).length]));
  return {
    schema_version:"1.2.0",generated_at:new Date().toISOString(),
    source:{url:directory.source_url,retrieved_at:directory.retrieved_at,reported_count:directory.pagination.reported_total,total_pages:directory.pagination.total_pages,captured_pages:directory.pagination.captured_pages,rows_per_page:directory.pagination.rows_per_page,page_row_counts:directory.pagination.page_row_counts},
    source_master_count:records.length,official_unique_reuters_codes:officialCodes.size,counts,unlinked_official_reuters_codes:unlinkedOfficial,
    policy:"Official EGX HTTPS directory and complete pagination metadata are mandatory. Exact Reuters-code matching only; names are informational and never used to assign identity. Egyptian ISINs must pass the ISO 6166 Luhn check digit and be unique in the captured directory. Matched securities remain unclassified until common-share/share-class status is independently verified.",
    records
  };
}

if (process.argv[1]?.endsWith("reconcile-ticker-identities.mjs")) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((all, token, i, arr) => { if (token.startsWith("--")) all.push([token.slice(2), arr[i+1]]); return all; }, []));
  if (!args.master || !args.directory || !args.out) throw new Error("Usage: node scripts/reconcile-ticker-identities.mjs --master FILE --directory FILE --out FILE");
  const [master,directory] = await Promise.all([readFile(args.master,"utf8").then(JSON.parse),readFile(args.directory,"utf8").then(JSON.parse)]);
  const report = reconcileTickerMaster(master,directory);
  await writeFile(args.out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({source_master_count:report.source_master_count,official_unique_reuters_codes:report.official_unique_reuters_codes,counts:report.counts,unlinked_official_count:report.unlinked_official_reuters_codes.length},null,2));
}
