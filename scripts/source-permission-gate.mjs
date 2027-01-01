#!/usr/bin/env node
/**
 * Independent per-source permission keys.
 *
 * Every source carries its own key per use (collect, store, process, display,
 * redistribute). The gate is fail-closed: an unknown source, an unknown use, a
 * missing approval or a prohibited use is denied, and a denied source never
 * stops another source from running.
 *
 * This module decides permission only. It does not fetch, store or publish
 * anything, and it never turns a public page into a right to reuse it.
 */
import { readFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const USES = ["collect", "store", "process", "display", "redistribute"];
export const DECISIONS = ["approved", "denied", "prohibited"];
const DEFAULT_REGISTRY = new URL("../data/reference/source-permissions.json", import.meta.url);
const HTTPS = /^https:\/\/[^\s]+$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|([+-])(\d{2}):(\d{2}))?)?$/;

function isValidIsoDate(value) {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, zone, , offsetHourText, offsetMinuteText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > days[month - 1]) return false;
  if (hourText !== undefined) {
    const hour = Number(hourText), minute = Number(minuteText), second = secondText === undefined ? 0 : Number(secondText);
    if (hour > 23 || minute > 59 || second > 59) return false;
  }
  if (zone && zone !== "Z") {
    const offsetHour = Number(offsetHourText), offsetMinute = Number(offsetMinuteText);
    if (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0)) return false;
  }
  return true;
}

export class PermissionError extends Error {
  constructor(code, message, detail = {}) {
    super(message);
    this.name = "PermissionError";
    this.code = code;
    this.detail = detail;
  }
}

function requireString(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw new PermissionError("INVALID_REGISTRY", label + " must be a non-empty string");
  }
  return value;
}

function isHttpsEvidenceUrl(value) {
  if (!HTTPS.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function validateApproval(source) {
  const approval = source.approval;
  if (!approval || typeof approval !== "object") {
    throw new PermissionError("APPROVED_WITHOUT_EVIDENCE", "source " + source.id + " has an approved use but no approval record", { sourceId: source.id });
  }
  const requireEvidence = (value, label) => {
    if (typeof value !== "string" || !value.trim()) {
      throw new PermissionError("APPROVED_WITHOUT_EVIDENCE", label + " must be a non-empty string for an approved use");
    }
    return value;
  };
  requireEvidence(approval.reviewer, "approval.reviewer for " + source.id);
  requireEvidence(approval.scope, "approval.scope for " + source.id);
  requireEvidence(approval.reviewedAt, "approval.reviewedAt for " + source.id);
  if (!isValidIsoDate(approval.reviewedAt)) {
    throw new PermissionError("APPROVED_WITHOUT_EVIDENCE", "approval.reviewedAt for " + source.id + " is not an ISO-8601 date");
  }
  requireEvidence(approval.evidenceUrl, "approval.evidenceUrl for " + source.id);
  if (!isHttpsEvidenceUrl(approval.evidenceUrl)) {
    throw new PermissionError("APPROVED_WITHOUT_EVIDENCE", "approval.evidenceUrl for " + source.id + " must be an https URL");
  }
  if (!Array.isArray(approval.uses) || approval.uses.length === 0) {
    throw new PermissionError("APPROVED_WITHOUT_EVIDENCE", "approval.uses for " + source.id + " must list the approved uses");
  }
  for (const use of approval.uses) {
    if (!USES.includes(use)) {
      throw new PermissionError("INVALID_REGISTRY", "approval.uses for " + source.id + " names an unknown use: " + use);
    }
    if (source.uses[use] !== "approved") {
      throw new PermissionError("INVALID_REGISTRY", "approval.uses for " + source.id + " claims " + use + " but the key does not say approved");
    }
  }
  for (const use of USES) {
    if (source.uses[use] === "approved" && !approval.uses.includes(use)) {
      throw new PermissionError("APPROVED_WITHOUT_EVIDENCE", "approval.uses for " + source.id + " does not cover the approved use " + use);
    }
  }
}

export function validateRegistry(registry) {
  if (!registry || typeof registry !== "object") {
    throw new PermissionError("INVALID_REGISTRY", "registry must be an object");
  }
  if (registry.schemaVersion !== "1.0.0") {
    throw new PermissionError("INVALID_REGISTRY", "unsupported schemaVersion: " + registry.schemaVersion);
  }
  if (!Array.isArray(registry.uses) || registry.uses.join(",") !== USES.join(",")) {
    throw new PermissionError("INVALID_REGISTRY", "uses must be exactly: " + USES.join(", "));
  }
  if (registry.defaultDecision !== "denied") {
    throw new PermissionError("INVALID_REGISTRY", "defaultDecision must be denied");
  }
  if (!Array.isArray(registry.sources) || registry.sources.length === 0) {
    throw new PermissionError("INVALID_REGISTRY", "registry must list sources");
  }
  const seen = new Set();
  for (const source of registry.sources) {
    requireString(source && source.id, "source.id");
    requireString(source.name, "source.name for " + source.id);
    requireString(source.class, "source.class for " + source.id);
    if (seen.has(source.id)) {
      throw new PermissionError("INVALID_REGISTRY", "duplicate source id: " + source.id);
    }
    seen.add(source.id);
    if (!source.uses || typeof source.uses !== "object") {
      throw new PermissionError("INVALID_REGISTRY", "source " + source.id + " must carry a uses object");
    }
    const keys = Object.keys(source.uses).sort();
    if (keys.join(",") !== [...USES].sort().join(",")) {
      throw new PermissionError("INVALID_REGISTRY", "source " + source.id + " must state a decision for every use exactly once");
    }
    for (const use of USES) {
      const decision = source.uses[use];
      if (!DECISIONS.includes(decision)) {
        throw new PermissionError("INVALID_REGISTRY", "source " + source.id + " has an unknown decision for " + use + ": " + decision);
      }
    }
    if (USES.some(use => source.uses[use] === "approved")) {
      validateApproval(source);
    }
    if (source.approval && Array.isArray(source.approval.uses)) {
      for (const use of source.approval.uses) {
        if (source.uses[use] === "prohibited") {
          throw new PermissionError("PROHIBITED_NEVER_ALLOWED", "source " + source.id + " records an approval for the prohibited use " + use);
        }
      }
    }
  }
  return registry;
}

export async function loadRegistry(path = DEFAULT_REGISTRY) {
  const raw = await readFile(path, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new PermissionError("INVALID_REGISTRY", "registry is not valid JSON: " + error.message);
  }
  return validateRegistry(parsed);
}

export function findSource(registry, sourceId) {
  return (registry.sources || []).find(source => source.id === sourceId) || null;
}

/** Decide one source and one use. Fail-closed on anything unrecognised. */
export function decide(registry, sourceId, use) {
  if (!USES.includes(use)) {
    return { sourceId, use, allowed: false, decision: "denied", code: "UNKNOWN_USE", reason: "unknown use: " + use };
  }
  const source = findSource(registry, sourceId);
  if (!source) {
    return { sourceId, use, allowed: false, decision: "denied", code: "UNKNOWN_SOURCE", reason: "source is not registered: " + sourceId };
  }
  const decision = source.uses[use];
  if (decision === "approved") {
    try {
      validateApproval(source);
    } catch (error) {
      return { sourceId, use, allowed: false, decision: "denied", code: error.code, reason: error.message };
    }
    return { sourceId, use, allowed: true, decision, code: "APPROVED", reason: source.reason || "approved with recorded evidence" };
  }
  if (decision === "prohibited") {
    return { sourceId, use, allowed: false, decision, code: "PROHIBITED", reason: source.reason || "prohibited by the source's published terms" };
  }
  return { sourceId, use, allowed: false, decision: "denied", code: "DENIED", reason: source.reason || "no approval on file" };
}

export function assertAllowed(registry, sourceId, use) {
  const result = decide(registry, sourceId, use);
  if (!result.allowed) {
    throw new PermissionError(result.code, "source " + sourceId + " may not " + use + ": " + result.reason, result);
  }
  return result;
}

/**
 * Evaluate every source for one use without short-circuiting: a blocked source
 * is reported, and every other source keeps its own independent answer.
 */
export function evaluateAll(registry, use) {
  const results = (registry.sources || []).map(source => decide(registry, source.id, use));
  const allowed = results.filter(result => result.allowed).map(result => result.sourceId);
  const blocked = results.filter(result => !result.allowed);
  return {
    use,
    total: results.length,
    allowedCount: allowed.length,
    blockedCount: blocked.length,
    allowed,
    blocked: blocked.map(result => ({ sourceId: result.sourceId, decision: result.decision, code: result.code })),
    results
  };
}

export function summarise(registry) {
  const byUse = {};
  for (const use of USES) {
    const report = evaluateAll(registry, use);
    byUse[use] = { allowed: report.allowedCount, blocked: report.blockedCount };
  }
  return { sources: registry.sources.length, byUse };
}

async function main(argv) {
  const args = new Map();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args.set(key, next);
      i += 1;
    } else {
      args.set(key, "true");
    }
  }
  const registryPath = args.get("registry");
  const registry = await loadRegistry(registryPath ? registryPath : DEFAULT_REGISTRY);
  const { verifyApprovalEvidenceRegistry } = await import("./audit-source-permission-evidence.mjs");
  const evidenceAudit = await verifyApprovalEvidenceRegistry(registry, { repositoryRoot: process.cwd() });
  if (!evidenceAudit.ok) {
    process.stderr.write(JSON.stringify({ status: "error", code: "UNVERIFIED_PERMISSION_EVIDENCE", errors: evidenceAudit.errors }) + "\\n");
    return 1;
  }

  if (args.has("report")) {
    const report = { summary: summarise(registry), byUse: {} };
    for (const use of USES) report.byUse[use] = evaluateAll(registry, use);
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    return 0;
  }

  const sourceId = args.get("source");
  const use = args.get("use");
  if (!sourceId || !use) {
    process.stderr.write("usage: source-permission-gate.mjs --source <id> --use <" + USES.join("|") + "> [--registry <path>] | --report\n");
    return 2;
  }
  const result = decide(registry, sourceId, use);
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  return result.allowed ? 0 : 3;
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

if (isMainModule()) {
  main(process.argv.slice(2)).then(code => {
    process.exitCode = code;
  }).catch(error => {
    process.stderr.write(JSON.stringify({ status: "error", code: error.code || "ERROR", message: error.message }) + "\n");
    process.exitCode = 1;
  });
}


/**
 * Audience-aware decisions.
 *
 * decide() stays exactly as it is: the public verdict never changes. These
 * helpers add the private audience used by the locked single-user deployment.
 *
 * Rules:
 *  - a "prohibited" verdict is never overridden, in any audience;
 *  - a private override is honoured only when gateVerified === true;
 *  - an override must be "approved" in the overrides file to allow a use;
 *  - anything unknown still fails closed.
 */
export function decideWithAudience(registry, sourceId, use, options = {}) {
  const audience = options.audience || "public";
  const gateVerified = options.gateVerified === true;
  const overrides = options.overrides || null;
  const base = decide(registry, sourceId, use);

  if (audience !== "private_single_user" || gateVerified !== true) return base;
  if (base.decision === "prohibited") return base;
  if (base.allowed) return base;
  if (!overrides || !Array.isArray(overrides.overrides)) return base;

  const entry = overrides.overrides.find(item => item.sourceId === sourceId && item.audience === "private_single_user");
  if (!entry || !entry.uses || entry.uses[use] !== "approved") return base;

  return {
    sourceId,
    use,
    allowed: true,
    decision: "approved",
    code: "APPROVED_PRIVATE_AUDIENCE",
    reason: entry.basis || "approved for a single authenticated user",
    conditions: entry.conditions || [],
    audience: "private_single_user"
  };
}

export function assertAllowedWithAudience(registry, sourceId, use, options = {}) {
  const result = decideWithAudience(registry, sourceId, use, options);
  if (!result.allowed) {
    throw new PermissionError(result.code, "source " + sourceId + " may not " + use + ": " + result.reason, result);
  }
  return result;
}
