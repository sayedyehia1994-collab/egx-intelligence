#!/usr/bin/env node
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { verifyApprovalEvidenceRegistrySync } from "./audit-source-permission-evidence.mjs";

const ROOT = process.cwd();
const REQUIRED_INGESTION_USES = ["collect", "store", "process", "display"];
const REDISTRIBUTION_USE = "redistribute";

export function auditDailyPriceReadiness({
  sourceRegistry,
  permissionRegistry,
  calendar,
  tickerMaster,
  temporalIdentityLedger,
  identityVerification,
  dailyPriceFiles = [],
  permissionEvidenceValid = false,
  assessedAt = new Date().toISOString()
}) {
  const permissionSources = new Map((permissionRegistry?.sources || []).map(source => [source.id, source]));
  const marketSources = new Map((sourceRegistry?.sources || []).map(source => [source.id, source]));
  const eligibleSources = [];
  const redistributionEligibleSources = [];
  const sourceAudit = [];

  for (const source of permissionRegistry?.sources || []) {
    const marketSource = marketSources.get(source.id);
    const uses = Object.fromEntries([...REQUIRED_INGESTION_USES, REDISTRIBUTION_USE].map(use => [use, source.uses?.[use] || "denied"]));
    const missing = REQUIRED_INGESTION_USES.filter(use => uses[use] !== "approved");
    const redistributionAllowed = uses[REDISTRIBUTION_USE] === "approved";
    const productionMetadataReady = marketSource?.automation_status === "production_approved" &&
      marketSource?.storage_rights === "authorized" &&
      marketSource?.display_rights === "authorized";
    const evidenceReady = permissionEvidenceValid && Boolean(source.approval);
    const eligible = missing.length === 0 && productionMetadataReady && evidenceReady;
    if (eligible) eligibleSources.push(source.id);
    if (eligible && redistributionAllowed) redistributionEligibleSources.push(source.id);
    sourceAudit.push({
      sourceId: source.id,
      eligible,
      uses,
      missingUses: missing,
      redistributionAllowed,
      redistributionBlocked: !redistributionAllowed,
      productionMetadataReady,
      retainedApprovalEvidenceVerified: evidenceReady
    });
  }

  const instruments = Array.isArray(tickerMaster?.instruments) ? tickerMaster.instruments : [];
  const verifiedInstruments = instruments.filter(item =>
    item.identity_status === "verified_exact_reuters_and_isin" &&
    typeof item.canonical_instrument_id === "string" &&
    item.canonical_instrument_id.trim()
  );
  const identityRecords = Array.isArray(temporalIdentityLedger?.records) ? temporalIdentityLedger.records : [];
  const identityVerificationReady = identityVerification?.verified === true &&
    identityVerification?.verification_method === "sha256_of_retained_original_bytes" &&
    identityVerification?.record_count === identityRecords.length &&
    identityVerification?.verified_count === identityRecords.length &&
    identityRecords.length > 0;
  const identityCoverageReady = instruments.length > 0 &&
    verifiedInstruments.length === instruments.length &&
    identityRecords.length >= instruments.length &&
    identityVerificationReady;
  const officialCalendarReady = Boolean(calendar?.officialCalendar?.from &&
    calendar?.officialCalendar?.through && calendar?.officialCalendar?.evidenceUrl &&
    calendar?.officialCalendar?.reviewer && calendar?.officialCalendar?.reviewedAt);

  const blockers = [];
  if (!eligibleSources.length) blockers.push({
    code: "NO_PRODUCTION_SOURCE_WITH_INGESTION_AND_DISPLAY_RIGHTS",
    message: "No registered source has verified collection, storage, processing and in-platform display rights for daily analysis."
  });
  if (!officialCalendarReady) blockers.push({
    code: "OFFICIAL_SESSION_CALENDAR_NOT_ADMITTED",
    message: "The reviewed official EGX calendar is missing; a weekday alone cannot confirm a trading session."
  });
  if (!identityCoverageReady) blockers.push({
    code: "INSTRUMENT_IDENTITY_COVERAGE_INCOMPLETE",
    message: "The current ticker list is not fully reconciled to canonical EGX/ISIN identities with retained-byte evidence."
  });
  if (!dailyPriceFiles.length) blockers.push({
    code: "NO_VALIDATED_DAILY_PRICE_BATCH",
    message: "No daily price batch has been admitted to the platform's market-data store."
  });

  const ingestionReady = eligibleSources.length > 0 && officialCalendarReady && identityCoverageReady;
  const sessionPricesAvailable = ingestionReady && dailyPriceFiles.length > 0;
  return {
    schemaVersion: "1.0.0",
    assessedAt,
    status: sessionPricesAvailable ? "prices_available" : ingestionReady ? "awaiting_daily_batch" : "blocked",
    ingestionReady,
    sessionPricesAvailable,
    sessionDate: null,
    sourceId: null,
    eligibleSourceCount: eligibleSources.length,
    eligibleSources,
    requiredUses: REQUIRED_INGESTION_USES,
    redistributionUse: REDISTRIBUTION_USE,
    redistributionEligibleSources,
    rawRedistributionEnabled: false,
    sourceAudit,
    instrumentCoverage: {
      sourceTickerCount: instruments.length,
      verifiedCanonicalCount: verifiedInstruments.length,
      temporalIdentityRecordCount: identityRecords.length,
      identityVerificationReady,
      complete: identityCoverageReady
    },
    officialCalendarReady,
    admittedDailyPriceFileCount: dailyPriceFiles.length,
    blockers,
    note: "This report is a readiness audit, not a market-data update. No prices or trading session are inferred from missing files, successful tests, or public-page visibility."
  };
}

async function readJson(path, fallback = null) {
  try { return JSON.parse(await readFile(resolve(ROOT, path), "utf8")); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw error; }
}

async function main() {
  const [sourceRegistry, permissionRegistry, calendar, tickerMaster, temporalIdentityLedger, identityVerification] = await Promise.all([
    readJson("data/reference/free-market-data-sources.json"),
    readJson("data/reference/source-permissions.json"),
    readJson("data/reference/market-calendar-overrides.json"),
    readJson("data/reference/ticker-master.json"),
    (await readJson("data/reference/temporal-instrument-identity-ledger.json")) || (await readJson("data/reference/temporal-instrument-identity-ledger.template.json")),
    readJson("data/reference/temporal-identity-byte-verification.json")
  ]);
  const evidence = verifyApprovalEvidenceRegistrySync(permissionRegistry, { repositoryRoot: ROOT });
  const dailyPriceFiles = await readdir(resolve(ROOT, "data/market-data/daily")).catch(error => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const report = auditDailyPriceReadiness({
    sourceRegistry, permissionRegistry, calendar, tickerMaster, temporalIdentityLedger,
    identityVerification, dailyPriceFiles: dailyPriceFiles.filter(name => name.endsWith(".json")),
    permissionEvidenceValid: evidence.ok
  });
  const output = JSON.stringify(report, null, 2) + "\n";
  const outArg = process.argv.indexOf("--out");
  if (outArg >= 0 && process.argv[outArg + 1]) {
    const { writeFile, mkdir } = await import("node:fs/promises");
    const out = resolve(ROOT, process.argv[outArg + 1]);
    const { dirname } = await import("node:path");
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, output);
  }
  process.stdout.write(output);
  if (!report.ingestionReady) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().catch(error => { process.stderr.write(error.stack + "\n"); process.exitCode = 1; });
}
