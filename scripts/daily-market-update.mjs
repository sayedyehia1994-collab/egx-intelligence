#!/usr/bin/env node
/**
 * Scheduled audit runner. It records every source decision, but never fabricates
 * prices or sessions. A source without all required rights is skipped before an
 * adapter can run. No market-data adapter is intentionally wired in this phase.
 */
import { readFile, mkdir, appendFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { decideMarketSession } from "./market-session-scheduler.mjs";
import { validateRegistry, decide } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistrySync } from "./audit-source-permission-evidence.mjs";

const PERMISSIONS_PATH = new URL("../data/reference/source-permissions.json", import.meta.url);
const CALENDAR_PATH = new URL("../data/reference/market-calendar-overrides.json", import.meta.url);
const STATUS_PATH = new URL("../data/reference/update-status.json", import.meta.url);
const LEDGER_DIR = new URL("../data/market-data/update-runs/", import.meta.url);
const REQUIRED_USES = ["collect", "store", "process"];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--date") args.date = argv[++i];
    else if (argv[i] === "--write") args.write = true;
    else throw new TypeError("unknown argument: " + argv[i]);
  }
  return args;
}

function safeId(value) {
  return String(value).replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function buildDailyMarketUpdate({ now = new Date(), date = null, permissions, calendar = {}, runId = "manual-local-run", repositoryRoot = process.cwd() }) {
  validateRegistry(permissions);
  const permissionEvidence = verifyApprovalEvidenceRegistrySync(permissions, { repositoryRoot });
  if (!permissionEvidence.ok) throw new Error("source_permission_evidence_invalid: " + permissionEvidence.errors.join("; "));
  const calendarDecision = decideMarketSession({ now, date, calendar });
  const startedAt = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const asOf = calendarDecision.sessionDate;
  const sessionGateStatus = calendarDecision.decision === "weekend_no_session" || calendarDecision.decision === "confirmed_holiday"
    ? "skipped_no_session"
    : calendarDecision.confirmed !== true
      ? "skipped_session_unconfirmed"
      : null;
  const sourceRuns = permissions.sources.map(source => {
    const checks = REQUIRED_USES.map(use => decide(permissions, source.id, use));
    const denied = checks.filter(check => !check.allowed);
    const status = sessionGateStatus || (denied.length ? "skipped_no_permission" : "skipped_no_data");
    const failureReason = sessionGateStatus === "skipped_no_session"
      ? "The selected Cairo date is confirmed to have no EGX trading session; no source refresh was attempted."
      : sessionGateStatus === "skipped_session_unconfirmed"
        ? "The selected weekday is only a candidate; official EGX calendar evidence has not confirmed a trading session, so no source refresh was attempted."
        : denied.length
          ? "Required permissions are not approved: " + denied.map(item => item.use + "=" + item.decision).join(", ")
          : "Permissions are present but no reviewed provider adapter is configured; no market data was fetched.";
    return {
      schemaVersion: "1.0.0", sourceId: source.id, asOf, retrievedAt: startedAt,
      runId: safeId(runId + "-" + source.id), status, startedAt, finishedAt: startedAt,
      session: null,
      rowsWritten: null,
      failureReason,
      permissionChecks: checks.map(item => ({ use: item.use, decision: item.decision, code: item.code }))
    };
  });
  const blockedCount = sourceRuns.filter(item => item.status === "skipped_no_permission").length;
  const skippedNoSessionCount = sourceRuns.filter(item => item.status === "skipped_no_session").length;
  const skippedSessionUnconfirmedCount = sourceRuns.filter(item => item.status === "skipped_session_unconfirmed").length;
  const noAdapterCount = sourceRuns.filter(item => item.status === "skipped_no_data").length;
  const noSession = sessionGateStatus === "skipped_no_session";
  const unconfirmedSession = sessionGateStatus === "skipped_session_unconfirmed";
  const status = noSession
    ? "no_market_session"
    : unconfirmedSession
      ? "session_unconfirmed"
      : blockedCount === sourceRuns.length ? "blocked_no_source_permissions" : "no_provider_adapter_configured";
  // Source registry counts are not an EGX instrument-universe denominator.
  // Never infer full-market coverage or a complete session from source outcomes.
  const coverageAssessment = {
    status: "not_assessed",
    complete: false,
    universe: "not_defined",
    expectedInstrumentCount: null,
    observedInstrumentCount: null,
    reason: "No authoritative, rights-approved point-in-time EGX instrument universe and no complete instrument-level source results are available."
  };
  return {
    schemaVersion: "1.0.0", status, asOf, recordedAt: startedAt,
    calendar: calendarDecision,
    coverageAssessment,
    sessionCompleteness: "not_established",
    sourceCount: sourceRuns.length,
    skippedNoPermissionCount: blockedCount,
    skippedNoSessionCount,
    skippedSessionUnconfirmedCount,
    noAdapterCount,
    pricesFetched: false, sessionPublished: false,
    sources: sourceRuns,
    note: "Scheduler and audit ledger only. No prices were fetched and no trading session was published."
  };
}

function validGregorianDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

function validatePersistableUpdateReport(report) {
  if (!report || typeof report !== "object" || Array.isArray(report) ||
      report.schemaVersion !== "1.0.0" || !validGregorianDate(report.asOf) ||
      typeof report.recordedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(report.recordedAt) ||
      !Number.isFinite(Date.parse(report.recordedAt)) || !Array.isArray(report.sources) ||
      report.pricesFetched !== false || report.sessionPublished !== false) {
    throw new TypeError("daily update report is not a valid non-price audit report");
  }
  const allowedStatuses = new Set(["skipped_no_session", "skipped_session_unconfirmed", "skipped_no_permission", "skipped_no_data"]);
  const seen = new Set();
  for (const item of report.sources) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        typeof item.sourceId !== "string" || !/^[a-zA-Z0-9._-]{1,128}$/.test(item.sourceId) ||
        typeof item.runId !== "string" || !/^[a-zA-Z0-9._-]{1,256}$/.test(item.runId) ||
        seen.has(item.runId) || item.asOf !== report.asOf ||
        !allowedStatuses.has(item.status) || item.session !== null || item.rowsWritten !== null ||
        item.schemaVersion !== "1.0.0" || item.retrievedAt !== report.recordedAt ||
        item.startedAt !== report.recordedAt || item.finishedAt !== report.recordedAt ||
        typeof item.failureReason !== "string" || !Array.isArray(item.permissionChecks)) {
      throw new TypeError("daily update source outcome violates the audit-only persistence contract");
    }
    seen.add(item.runId);
    for (const check of item.permissionChecks) {
      if (!check || typeof check !== "object" ||
          !["collect", "store", "process"].includes(check.use) ||
          typeof check.decision !== "string" || typeof check.code !== "string") {
        throw new TypeError("daily update permission check is malformed");
      }
    }
  }
  if (report.coverageAssessment?.complete !== false ||
      report.coverageAssessment?.status !== "not_assessed" ||
      report.sessionCompleteness !== "not_established") {
    throw new TypeError("daily update report cannot claim market coverage or session completeness");
  }
}

function toPersistedSourceOutcome(source) {
  return {
    schemaVersion: source.schemaVersion, sourceId: source.sourceId, asOf: source.asOf,
    retrievedAt: source.retrievedAt, runId: source.runId, status: source.status,
    startedAt: source.startedAt, finishedAt: source.finishedAt, session: null,
    rowsWritten: null, failureReason: source.failureReason,
    permissionChecks: source.permissionChecks.map(({ use, decision, code }) => ({ use, decision, code }))
  };
}

export async function persistDailyMarketUpdate(report, { ledgerDir = LEDGER_DIR, statusPath = STATUS_PATH } = {}) {
  validatePersistableUpdateReport(report);
  const month = report.asOf.slice(0, 7);
  const ledgerPath = new URL(month + ".jsonl", ledgerDir);
  await mkdir(ledgerDir, { recursive: true });
  const existing = await readFile(ledgerPath, "utf8").catch(error => error.code === "ENOENT" ? "" : Promise.reject(error));
  const parsed = existing.split("\n").filter(Boolean).map(line => JSON.parse(line));
  const existingByRunId = new Map();
  for (const item of parsed) {
    if (!item || typeof item.runId !== "string" || !item.runId) {
      throw new Error("existing_daily_ledger_contains_invalid_run_id");
    }
    if (existingByRunId.has(item.runId)) {
      throw new Error("existing_daily_ledger_contains_duplicate_run_id: " + item.runId);
    }
    existingByRunId.set(item.runId, item);
  }
  const rowsToAppend = [];
  for (const source of report.sources) {
    const expected = toPersistedSourceOutcome(source);
    const existingOutcome = existingByRunId.get(source.runId);
    if (existingOutcome) {
      if (JSON.stringify(existingOutcome) !== JSON.stringify(expected)) {
        throw new Error("daily_ledger_run_id_conflict: " + source.runId);
      }
      continue;
    }
    rowsToAppend.push(JSON.stringify(expected));
  }
  if (rowsToAppend.length) await appendFile(ledgerPath, rowsToAppend.join("\n") + "\n", "utf8");
  const statusFilePath = statusPath instanceof URL ? fileURLToPath(statusPath) : statusPath;
  await mkdir(dirname(statusFilePath), { recursive: true });
  const snapshot = {
    schemaVersion: "1.0.0", status: report.status, asOf: report.asOf,
    recordedAt: report.recordedAt, calendar: report.calendar,
    coverageAssessment: report.coverageAssessment,
    sessionCompleteness: report.sessionCompleteness,
    sourceCount: report.sourceCount, skippedNoPermissionCount: report.skippedNoPermissionCount,
    skippedNoSessionCount: report.skippedNoSessionCount,
    skippedSessionUnconfirmedCount: report.skippedSessionUnconfirmedCount,
    noAdapterCount: report.noAdapterCount, pricesFetched: false, sessionPublished: false,
    sources: report.sources.map(({ sourceId, status, failureReason }) => ({ sourceId, status, failureReason })),
    ledger: "data/market-data/update-runs/" + month + ".jsonl",
    note: report.note
  };
  await writeFile(statusFilePath, JSON.stringify(snapshot, null, 2) + "\n", "utf8");
  return { ledgerPath: String(ledgerPath), snapshot };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const permissions = JSON.parse(await readFile(PERMISSIONS_PATH, "utf8"));
  const calendar = JSON.parse(await readFile(CALENDAR_PATH, "utf8"));
  const report = await buildDailyMarketUpdate({
    now: new Date(), date: args.date, permissions,
    calendar, runId: process.env.GITHUB_RUN_ID || "manual-" + Date.now()
  });
  if (args.write) {
    const persisted = await persistDailyMarketUpdate(report);
    process.stdout.write(JSON.stringify({ ...report, persistence: persisted }, null, 2) + "\n");
  } else {
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => { process.stderr.write(error.stack + "\n"); process.exitCode = 1; });
}
