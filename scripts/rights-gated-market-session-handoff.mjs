import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { evaluateMarketDataAdmission } from "./market-data-admission-gate.mjs";
import { validateMarketBatchAdmission } from "./validate-market-batch.mjs";
import { appendMarketSessionArchive } from "./market-session-archive.mjs";
import { normalizeReutersCode } from "./reconcile-ticker-identities.mjs";

const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");

/** Use the orchestrator-confirmed session decision consistently through admission and archive. */
export function resolveMarketSessionDecision(input, admissionContext) {
  return input?.marketSessionDecision ?? admissionContext?.marketSessionDecision ?? null;
}
const REQUIRED_CONTEXT = [
  "reconciliationReport", "snapshot", "rightsReview",
  "temporalIdentityLedger", "identityByteVerification",
  "requestedTickers"
];

/**
 * Require the actual normalized batch to contain exactly the requested universe.
 * Snapshot coverage metadata is supporting evidence, never a substitute for
 * checking the instruments that will be persisted.
 */
export function validateRequestedBatchUniverse(batch, requestedTickers) {
  const errors = [];
  if (!batch || !Array.isArray(batch.instruments) || batch.instruments.length === 0) {
    return { ok: false, errors: ["batch_instruments_must_be_non_empty"] };
  }
  if (!Array.isArray(requestedTickers) || requestedTickers.length === 0) {
    return { ok: false, errors: ["requested_ticker_universe_must_be_non_empty"] };
  }
  const normalizeSet = (values, label) => {
    const normalized = [];
    for (const value of values) {
      const code = normalizeReutersCode(value);
      if (!code) errors.push(label + "_contains_invalid_ticker");
      else normalized.push(code);
    }
    if (new Set(normalized).size !== normalized.length) errors.push(label + "_contains_duplicate_tickers");
    return new Set(normalized);
  };
  const requested = normalizeSet(requestedTickers, "requested_universe");
  const actualValues = batch.instruments.map(item => item?.reutersCode ?? item?.ticker);
  const actual = normalizeSet(actualValues, "batch_universe");
  const missing = [...requested].filter(code => !actual.has(code));
  const unexpected = [...actual].filter(code => !requested.has(code));
  if (missing.length) errors.push("batch_missing_requested_tickers:" + missing.join(","));
  if (unexpected.length) errors.push("batch_contains_unrequested_tickers:" + unexpected.join(","));
  if (actual.size !== requested.size) errors.push("batch_and_requested_universe_size_mismatch");
  return { ok: errors.length === 0, errors, requestedCount: requested.size, actualCount: actual.size };
}

/**
 * Create the only supported source-refresh -> admission -> immutable archive
 * bridge. The adapter supplies observations only; it cannot supply an admission
 * verdict or an archive record ID. All admission decisions are recomputed here
 * from repository-held rights registries, retained identity evidence and the
 * project's production admission gate.
 */
export function createRightsGatedMarketSessionArchiveHandoff({
  repositoryRoot = process.cwd(),
  archiveRoot = join(repositoryRoot, "data/market-data/session-archive"),
  parserVersion,
  admissionContext,
  maxAgeDays = 5,
  now = () => new Date()
}) {
  if (typeof repositoryRoot !== "string" || !repositoryRoot.trim()) throw new TypeError("repositoryRoot is required");
  if (typeof archiveRoot !== "string" || !archiveRoot.trim()) throw new TypeError("archiveRoot is required");
  if (typeof parserVersion !== "string" || !parserVersion.trim()) throw new TypeError("parserVersion is required");
  if (typeof now !== "function") throw new TypeError("now must be a clock function");

  return async function admitAndArchive(input) {
    const blocked = (reason, details = []) => ({
      admitted: false,
      status: "blocked",
      reason,
      blockers: details.slice(0, 100)
    });
    if (!input || typeof input !== "object" || !input.batch ||
        !(Buffer.isBuffer(input.rawPayload) || input.rawPayload instanceof Uint8Array || typeof input.rawPayload === "string")) {
      return blocked("normalized_batch_and_exact_raw_payload_required");
    }
    if (!admissionContext || typeof admissionContext !== "object" ||
        REQUIRED_CONTEXT.some(key => !admissionContext[key] || typeof admissionContext[key] !== "object") ||
        !Number.isFinite(admissionContext.maxStalenessDays) || admissionContext.maxStalenessDays < 0) {
      return blocked("complete_independent_admission_context_required");
    }

    const clock = now();
    if (!(clock instanceof Date) || !Number.isFinite(clock.getTime())) {
      return blocked("invalid_admission_execution_clock");
    }
    const bytes = Buffer.isBuffer(input.rawPayload) ? input.rawPayload : Buffer.from(input.rawPayload);
    if (!bytes.length) return blocked("empty_raw_source_payload");

    try {
      // Reload the committed registries for each handoff. Never trust permission
      // objects or an "admitted" boolean supplied by a provider adapter.
      const [permissionRegistry, sourceRegistry] = await Promise.all([
        readFile(resolve(repositoryRoot, "data/reference/source-permissions.json"), "utf8").then(JSON.parse),
        readFile(resolve(repositoryRoot, "data/reference/free-market-data-sources.json"), "utf8").then(JSON.parse)
      ]);

      const batchValidation = await validateMarketBatchAdmission(input.batch, {
        now: clock,
        maxAgeDays,
        identityControls: {
          ledger: admissionContext.temporalIdentityLedger,
          verification: admissionContext.identityByteVerification
        },
        repositoryRoot
      });
      if (!batchValidation.ok) return blocked("normalized_market_batch_validation_failed", batchValidation.errors);

      const universeValidation = validateRequestedBatchUniverse(input.batch, admissionContext.requestedTickers);
      if (!universeValidation.ok) return blocked("normalized_batch_universe_mismatch", universeValidation.errors);

      const sessionDecision = resolveMarketSessionDecision(input, admissionContext);
      if (!sessionDecision || typeof sessionDecision !== "object" || Array.isArray(sessionDecision)) {
        return blocked("confirmed_market_session_decision_required");
      }
      if (input.sourceId !== input.batch.sourceId ||
          input.requestedSession !== input.batch.sessionDate ||
          sessionDecision.sessionDate !== input.requestedSession) {
        return blocked("source_or_session_binding_mismatch");
      }

      const snapshot = {
        ...admissionContext.snapshot,
        sourceId: input.sourceId,
        retrievedAt: input.batch.retrievedAt,
        rawSha256: sha256(bytes),
        byteLength: bytes.length
      };
      const decisionAt = clock.toISOString();
      const admission = evaluateMarketDataAdmission({
        registry: sourceRegistry,
        sourceId: input.sourceId,
        reconciliationReport: admissionContext.reconciliationReport,
        requestedTickers: admissionContext.requestedTickers,
        snapshot,
        rightsReview: admissionContext.rightsReview,
        decisionAt,
        marketSessionDate: input.requestedSession,
        marketSessionDecision: sessionDecision,
        temporalIdentityLedger: admissionContext.temporalIdentityLedger,
        identityByteVerification: admissionContext.identityByteVerification,
        permissionRegistry,
        repositoryRoot,
        mode: "production",
        maxStalenessDays: admissionContext.maxStalenessDays
      });
      if (admission.status !== "ELIGIBLE_FOR_PRODUCTION_REVIEW" ||
          admission.eligibleForProductionReview !== true ||
          admission.productionApprovalGranted !== false) {
        return blocked("market_data_production_admission_gate_blocked", admission.blockers.map(item => item.gate + ":" + item.reason));
      }

      const archived = await appendMarketSessionArchive({
        root: archiveRoot,
        batch: input.batch,
        rawPayload: bytes,
        admission,
        permissionRegistry,
        repositoryRoot,
        marketSessionDecision: sessionDecision,
        parserVersion,
        now: clock
      });
      if (!["admitted", "already_admitted"].includes(archived.status) ||
          typeof archived.recordId !== "string" || !archived.recordId.trim()) {
        return blocked("immutable_archive_did_not_confirm_record");
      }
      return {
        admitted: true,
        status: archived.status,
        recordId: archived.recordId,
        rawSha256: archived.rawSha256,
        normalizedSha256: archived.normalizedSha256
      };
    } catch (error) {
      return blocked("verified_admission_or_archive_failed", [String(error?.message || "UNKNOWN_ERROR").slice(0, 240)]);
    }
  };
}
