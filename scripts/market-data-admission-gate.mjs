#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { realpathSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { createHash } from "node:crypto";
import { normalizeReutersCode } from "./reconcile-ticker-identities.mjs";
import { decide as decideSourcePermission, validateRegistry as validateSourcePermissionRegistry } from "./source-permission-gate.mjs";
import { verifyApprovalEvidenceRegistrySync } from "./audit-source-permission-evidence.mjs";
import { validateTemporalIdentityLedger, resolveInstrumentIdentity } from "./validate-temporal-instrument-identity.mjs";

const HASH = /^[a-f0-9]{64}$/i;
const validCalendarDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
};
const timestamp = value => {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match || !validCalendarDate(match[1])) return false;
  const [, , hour, minute, second, zone, offsetHour = "0", offsetMinute = "0"] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
};
const boundedResearchStatuses = new Set([
  "bounded_internal_research_only_after_terms_review",
  "bounded_research_only_terms_prohibit_bulk_copy"
]);

function verifyRetainedIdentityBytes(repositoryRoot, record) {
  const sourcePath = record?.source_document_path;
  if (typeof sourcePath !== "string" || !sourcePath.trim() || isAbsolute(sourcePath) || sourcePath.includes(String.fromCharCode(92))) {
    return { ok: false, reason: "identity_source_document_path_must_be_repository_relative" };
  }
  const segments = sourcePath.split("/");
  if (segments.some(segment => !segment || segment === "." || segment === "..")) {
    return { ok: false, reason: "identity_source_document_path_contains_unsafe_segments" };
  }
  if (!HASH.test(String(record.sha256 ?? "")) || !Number.isSafeInteger(record.byte_length) || record.byte_length <= 0) {
    return { ok: false, reason: "identity_source_document_hash_or_length_invalid" };
  }
  try {
    const root = realpathSync(repositoryRoot);
    const target = realpathSync(resolve(root, ...segments));
    const rel = relative(root, target);
    if (!rel || rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) {
      return { ok: false, reason: "identity_source_document_path_escapes_repository_root" };
    }
    const bytes = readFileSync(target);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    if (sha256.toLowerCase() !== String(record.sha256).toLowerCase()) {
      return { ok: false, reason: "identity_source_document_sha256_mismatch" };
    }
    if (bytes.length !== record.byte_length) {
      return { ok: false, reason: "identity_source_document_byte_length_mismatch" };
    }
    return { ok: true, sha256, byteLength: bytes.length };
  } catch (error) {
    return { ok: false, reason: "identity_source_document_unavailable_or_unsafe:" + (error.code || "READ_FAILED") };
  }
}

function addGate(gates, id, passed, reason) {
  gates.push({ id, passed, reason });
}

export function evaluateMarketDataAdmission({
  registry,
  sourceId,
  reconciliationReport,
  requestedTickers,
  snapshot,
  rightsReview,
  decisionAt,
  marketSessionDate,
  marketSessionDecision,
  temporalIdentityLedger,
  identityByteVerification,
  permissionRegistry,
  repositoryRoot = process.cwd(),
  mode = "production",
  maxStalenessDays = null
}) {
  if (!["research", "production"].includes(mode)) throw new TypeError("mode must be research or production");
  const gates = [], blockers = [];
  const block = (id, reason) => { addGate(gates, id, false, reason); blockers.push({ gate: id, reason }); };
  const pass = (id, reason) => addGate(gates, id, true, reason);

  if (!registry || !Array.isArray(registry.sources)) throw new TypeError("source registry sources[] is required");
  const source = registry.sources.find(item => item.id === sourceId);
  if (!source) {
    block("source_registry", "source_id_not_registered");
    return result();
  }
  pass("source_registry", "source_id_registered");

  // The source permission keys are an independent mandatory gate. A legacy
  // rights-review object must never override a denied or missing source key.
  const requiredPermissionUses = mode === "research"
    ? ["collect", "store", "process"]
    : ["collect", "store", "process", "display"];
  if (!permissionRegistry) {
    block("source_permission_registry", "independent_source_permission_registry_required");
  } else {
    try {
      validateSourcePermissionRegistry(permissionRegistry);
      pass("source_permission_registry", "independent_source_permission_registry_valid");
      const permissionEvidence = verifyApprovalEvidenceRegistrySync(permissionRegistry, { repositoryRoot });
      if (!permissionEvidence.ok) block("source_permission_evidence", "unverified_source_permission_evidence:" + permissionEvidence.errors.join("; "));
      else pass("source_permission_evidence", "retained permission approval bytes and SHA-256 verified");
      for (const use of requiredPermissionUses) {
        const permission = decideSourcePermission(permissionRegistry, sourceId, use);
        if (!permission.allowed) block("source_permission:" + use, "source_permission_" + permission.code.toLowerCase());
        else pass("source_permission:" + use, "source_permission_explicitly_approved");
      }
    } catch (error) {
      block("source_permission_registry", "independent_source_permission_registry_invalid:" + (error.code || "INVALID_REGISTRY"));
    }
  }

  if (!timestamp(decisionAt)) block("decision_timestamp", "decisionAt_must_be_timezone_aware_iso8601");
  else pass("decision_timestamp", "decision_timestamp_valid");

  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    block("snapshot_contract", "snapshot_metadata_required");
  } else {
    if (snapshot.sourceId !== sourceId) block("snapshot_source_match", "snapshot_source_id_mismatch");
    else pass("snapshot_source_match", "snapshot_source_id_matches_registry");
    if (!timestamp(snapshot.retrievedAt)) block("snapshot_retrieval_time", "retrievedAt_must_be_timezone_aware");
    else if (timestamp(decisionAt) && Date.parse(snapshot.retrievedAt) > Date.parse(decisionAt)) block("point_in_time_retrieval", "snapshot_was_retrieved_after_decision_timestamp");
    else pass("point_in_time_retrieval", "snapshot_retrieval_was_known_by_decision_timestamp");
    if (!timestamp(snapshot.knowledgeAt)) block("point_in_time_knowledge", "knowledgeAt_must_be_timezone_aware");
    else if (timestamp(decisionAt) && Date.parse(snapshot.knowledgeAt) > Date.parse(decisionAt)) block("point_in_time_knowledge", "snapshot_knowledge_time_is_after_decision_timestamp");
    else pass("point_in_time_knowledge", "snapshot_knowledge_time_is_not_after_decision_timestamp");
    if (!timestamp(snapshot.observedThrough)) block("observation_cutoff", "observedThrough_must_be_timezone_aware");
    else if (timestamp(decisionAt) && Date.parse(snapshot.observedThrough) > Date.parse(decisionAt)) block("observation_cutoff", "snapshot_contains_observations_after_decision_timestamp");
    else pass("observation_cutoff", "all observations end no later than decision timestamp");
    if (!HASH.test(snapshot.rawSha256 ?? "")) block("raw_provenance_hash", "rawSha256_must_be_a_64_character_sha256");
    else pass("raw_provenance_hash", "raw snapshot hash is present");
    if (!Number.isSafeInteger(snapshot.byteLength) || snapshot.byteLength <= 0) block("raw_provenance_length", "byteLength_must_be_a_positive_safe_integer");
    else pass("raw_provenance_length", "raw snapshot byte length is present");
    if (HASH.test(snapshot.rawSha256 ?? "") && Number.isSafeInteger(snapshot.byteLength) && snapshot.byteLength > 0) {
      const retainedSnapshot = verifyRetainedIdentityBytes(repositoryRoot, {
        source_document_path: snapshot.sourceDocumentPath,
        sha256: snapshot.rawSha256,
        byte_length: snapshot.byteLength
      });
      if (!retainedSnapshot.ok) block("raw_snapshot_bytes", retainedSnapshot.reason.replace("identity_source_document", "raw_snapshot"));
      else pass("raw_snapshot_bytes", "retained original snapshot bytes were re-read and SHA-256/length verified");
    }
    if (maxStalenessDays === null) block("freshness", "explicit_maxStalenessDays_policy_required");
    else {
      if (!Number.isFinite(maxStalenessDays) || maxStalenessDays < 0) throw new TypeError("maxStalenessDays must be a non-negative finite number");
      if (!timestamp(snapshot.observedThrough) || !timestamp(decisionAt)) block("freshness", "freshness_cannot_be_assessed_without_valid_timestamps");
      else if (Date.parse(decisionAt) - Date.parse(snapshot.observedThrough) > maxStalenessDays * 86400000) block("freshness", "snapshot_exceeds_declared_max_staleness");
      else pass("freshness", "snapshot is within the explicitly supplied staleness budget");
    }
    const coverage = snapshot.coverageCheck;
    if (!coverage || typeof coverage !== "object" || Array.isArray(coverage)) block("coverage_completeness", "explicit_coverage_check_required");
    else {
      const requestedCount = Array.isArray(requestedTickers) && requestedTickers.length ? requestedTickers.length : (Array.isArray(reconciliationReport?.records) ? reconciliationReport.records.length : 0);
      if (!timestamp(coverage.checkedAt) || timestamp(decisionAt) && Date.parse(coverage.checkedAt) > Date.parse(decisionAt)) block("coverage_check_time", "coverage_check_must_be_point_in_time_safe");
      else pass("coverage_check_time", "coverage check was available by decision timestamp");
      if (coverage.requestedCount !== requestedCount || coverage.returnedCount !== requestedCount || !Array.isArray(coverage.missingTickers) || coverage.missingTickers.length !== 0) block("coverage_completeness", "requested_and_returned_instrument_coverage_must_match_with_no_missing_tickers");
      else pass("coverage_completeness", "all requested tickers are covered with no missing instruments");
      if (coverage.sameSession !== true || coverage.asOf !== snapshot.observedThrough) block("same_session_coverage", "same_session_coverage_must_be_explicit_and_match_observation_cutoff");
      else pass("same_session_coverage", "coverage is explicitly same-session and matches observation cutoff");
    }
  }

  const required = Array.isArray(registry.production_admission_requires) ? registry.production_admission_requires : [];
  const rights = rightsReview && typeof rightsReview === "object" ? rightsReview : {};
  if (!timestamp(rights.reviewedAt)) block("rights_review_timestamp", "rights_reviewedAt_must_be_timezone_aware");
  else if (timestamp(decisionAt) && Date.parse(rights.reviewedAt) > Date.parse(decisionAt)) block("rights_review_timestamp", "rights_review_was_not_available_at_decision_time");
  else pass("rights_review_timestamp", "rights review timestamp is valid and point-in-time safe");
  if (rights.reviewed !== true || typeof rights.termsVersion !== "string" || !rights.termsVersion.trim()) block("terms_review", "explicit_terms_review_and_version_required");
  else pass("terms_review", "terms review is explicit and versioned");
  if (rights.storageAllowed !== true || source.storage_rights === "not_verified") block("storage_rights", "storage_permission_not_explicitly_verified");
  else if (mode === "research" && !/internal_research_only|internal_bounded_queries_only/i.test(source.storage_rights ?? "")) block("storage_rights_scope", "registry_does_not_allow_internal_research_storage");
  else if (mode === "production" && source.storage_rights !== "authorized") block("storage_rights_scope", "registry_does_not_explicitly_authorize_production_storage");
  else pass("storage_rights", "storage permission explicitly reviewed and consistent with registry");
  if (mode === "research") {
    if (!boundedResearchStatuses.has(source.automation_status)) block("research_scope", "source_registry_does_not_allow_bounded_internal_research_automation");
    else pass("research_scope", "source is explicitly limited to bounded research use");
    if (rights.boundedQueryOnly !== true) block("bounded_query_policy", "bounded_query_only_attestation_required");
    else pass("bounded_query_policy", "bounded query-only handling explicitly attested");
    if (rights.displayAllowed !== false || rights.redistributionAllowed !== false) block("non_redistribution", "research mode must explicitly prohibit display and redistribution");
    else pass("non_redistribution", "display and redistribution remain disabled");
  } else {
    if (source.automation_status !== "production_approved") block("production_source_approval", "source_registry_does_not_mark_source_production_approved");
    else pass("production_source_approval", "source has explicit production approval");
    if (rights.displayAllowed !== true || source.display_rights !== "authorized") block("display_rights", "explicit_display_permission_required_by_both_registry_and_terms_review");
    else pass("display_rights", "display permission explicitly reviewed and consistent with registry");
    if (rights.redistributionAllowed === true) {
      const redistributionPermission = decideSourcePermission(permissionRegistry, sourceId, "redistribute");
      if (!redistributionPermission.allowed) {
        block("source_permission:redistribute", "source_permission_" + redistributionPermission.code.toLowerCase());
        block("redistribution_rights", "independent_redistribution_permission_required_by_source_registry");
      } else {
        pass("source_permission:redistribute", "raw redistribution is explicitly approved by the independent source registry");
        pass("redistribution_rights", "redistribution permission explicitly reviewed and independently approved");
      }
    } else if (rights.redistributionAllowed === false) {
      pass("redistribution_rights", "raw redistribution is explicitly disabled");
    } else {
      block("redistribution_rights", "explicit_redistribution_policy_required");
    }
  }
  if (required.includes("verified_source_identity") && (!Array.isArray(source.domains) || !source.domains.length)) block("source_identity", "registered_source_domains_missing");
  else if (required.includes("verified_source_identity")) pass("source_identity", "registered source identity metadata present");
  if (required.includes("documented_access_method") && (!source.access || typeof source.access !== "string")) block("access_method", "documented_access_method_missing");
  else if (required.includes("documented_access_method")) pass("access_method", "documented access method present");

  if (!reconciliationReport || !Array.isArray(reconciliationReport.records) || !reconciliationReport.source) {
    block("canonical_identity", "verified_reconciliation_report_required");
  } else {
    if (!timestamp(reconciliationReport.source.retrieved_at)) block("identity_capture_time", "official_directory_capture_timestamp_missing_or_invalid");
    else if (timestamp(decisionAt) && Date.parse(reconciliationReport.source.retrieved_at) > Date.parse(decisionAt)) block("identity_capture_point_in_time", "official_directory_capture_postdates_decision");
    else pass("identity_capture_point_in_time", "official directory capture was available by decision time");
    if (!HASH.test(reconciliationReport.source.capture_sha256 ?? "")) block("identity_capture_hash", "official_directory_capture_hash_missing");
    else pass("identity_capture_hash", "official directory capture hash present");
    if (HASH.test(reconciliationReport.source.capture_sha256 ?? "") &&
        Number.isSafeInteger(reconciliationReport.source.capture_byte_length) &&
        reconciliationReport.source.capture_byte_length > 0) {
      const retainedDirectory = verifyRetainedIdentityBytes(repositoryRoot, {
        source_document_path: reconciliationReport.source.source_document_path,
        sha256: reconciliationReport.source.capture_sha256,
        byte_length: reconciliationReport.source.capture_byte_length
      });
      if (!retainedDirectory.ok) block("identity_capture_bytes", retainedDirectory.reason.replace("identity_source_document", "official_directory_capture"));
      else pass("identity_capture_bytes", "retained original EGX directory capture bytes were re-read and SHA-256/length verified");
    } else {
      block("identity_capture_bytes", "official_directory_capture_retained_path_and_positive_byte_length_required");
    }
    const requested = Array.isArray(requestedTickers) && requestedTickers.length
      ? requestedTickers.map(normalizeReutersCode)
      : reconciliationReport.records.map(record => normalizeReutersCode(record.reuters_code));
    if (!requested.length || requested.some(code => !code)) block("requested_instruments", "requested ticker set must be non-empty and valid");
    else {
      const records = new Map(reconciliationReport.records.map(record => [normalizeReutersCode(record.reuters_code), record]));
      const canonical = [];
      for (const code of requested) {
        const record = records.get(code);
        if (!record || record.status !== "verified_exact_reuters_and_isin" || !record.canonical_instrument_id) {
          block("identity:" + code, "instrument_identity_not_verified_exact_reuters_and_valid_isin");
        } else {
          canonical.push(record.canonical_instrument_id);
          pass("identity:" + code, "exact Reuters code and checksum-valid ISIN mapped");
        }
      }
      if (new Set(canonical).size !== canonical.length) block("canonical_uniqueness", "duplicate_canonical_instrument_ids_in_requested_universe");
      else if (canonical.length === requested.length) pass("canonical_uniqueness", "requested canonical instrument IDs are unique");
    }

    // Production review must be anchored to the entire independently reconciled
    // point-in-time EGX universe. A caller-supplied ticker subset may be useful
    // for bounded research, but it must never be labelled full-market coverage.
    if (mode === "production") {
      const assessment = reconciliationReport.coverage_assessment;
      const officialCount = assessment?.official_unique_reuters_codes;
      const reportCodes = reconciliationReport.records.map(record => normalizeReutersCode(record.reuters_code));
      const requestedCodes = Array.isArray(requestedTickers) && requestedTickers.length
        ? requestedTickers.map(normalizeReutersCode)
        : reportCodes;
      const completeCodeSet = reportCodes.length > 0 &&
        reportCodes.every(Boolean) &&
        requestedCodes.length === reportCodes.length &&
        new Set(reportCodes).size === reportCodes.length &&
        new Set(requestedCodes).size === requestedCodes.length &&
        reportCodes.every(code => requestedCodes.includes(code));
      const completeAssessment = assessment?.status === "VERIFIED_FULL_UNIVERSE" &&
        assessment.source_master_is_authoritative_egx_point_in_time_universe === true &&
        assessment.full_universe_coverage_claim_permitted === true &&
        Number.isSafeInteger(officialCount) && officialCount > 0 &&
        assessment.source_master_symbols === reportCodes.length &&
        assessment.exact_reuters_code_matches === officialCount &&
        assessment.checksum_valid_exact_matches_provisional === officialCount &&
        assessment.source_symbols_not_in_official_directory === 0 &&
        assessment.source_symbols_blocked_or_ambiguous === 0 &&
        assessment.official_codes_not_in_source_master === 0 &&
        reportCodes.length === officialCount;
      if (!completeAssessment || !completeCodeSet) {
        block("full_universe_scope", "production_requires_an_authoritative_complete_point_in_time_EGX_universe_and_an_exact_request_for_every_instrument");
      } else {
        pass("full_universe_scope", "requested instruments exactly match the reconciled authoritative point-in-time EGX universe");
      }
    }
  }


  const temporalRequested = Array.isArray(requestedTickers) && requestedTickers.length
    ? requestedTickers.map(normalizeReutersCode)
    : (Array.isArray(reconciliationReport?.records) ? reconciliationReport.records.map(record => normalizeReutersCode(record.reuters_code)) : []);
  if (!temporalIdentityLedger || !Array.isArray(temporalIdentityLedger.records)) {
    block("temporal_identity_ledger", "official_bitemporal_identity_ledger_required");
  } else {
    try {
      validateTemporalIdentityLedger(temporalIdentityLedger);
      pass("temporal_identity_ledger", "bitemporal identity ledger schema and conflict checks passed");
    } catch (error) {
      block("temporal_identity_ledger", "invalid_bitemporal_identity_ledger:" + error.message);
    }
  }
  if (!validCalendarDate(marketSessionDate)) {
    block("market_session_date", "explicit_valid_market_session_date_required");
  } else if (timestamp(decisionAt)) {
    const cairoParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date(decisionAt));
    const cairoValues = Object.fromEntries(cairoParts.map(part => [part.type, part.value]));
    const decisionCairoDate = cairoValues.year + "-" + cairoValues.month + "-" + cairoValues.day;
    if (marketSessionDate > decisionCairoDate) {
      block("market_session_date", "future_market_session_cannot_be_admitted_at_decision_time");
    } else if (timestamp(snapshot?.observedThrough) && snapshot.observedThrough.slice(0, 10) !== marketSessionDate) {
      block("market_session_date", "market_session_date_must_match_snapshot_observation_date");
    } else {
      pass("market_session_date", "explicit completed market session date matches snapshot observation date");
    }
  } else {
    block("market_session_date", "valid_decision_timestamp_required_to_bound_market_session_date");
  }
  // A date-shaped value is not proof that EGX actually held a trading session.
  // Require the fail-closed scheduler's confirmed, evidence-backed decision.
  if (!marketSessionDecision || typeof marketSessionDecision !== "object" || Array.isArray(marketSessionDecision)) {
    block("market_session_decision", "confirmed_exchange_session_decision_required");
  } else if (marketSessionDecision.decision !== "confirmed_trading" || marketSessionDecision.confirmed !== true) {
    block("market_session_decision", "market_session_is_not_confirmed_trading");
  } else if (marketSessionDecision.sessionDate !== marketSessionDate) {
    block("market_session_decision", "confirmed_session_date_does_not_match_requested_market_session");
  } else {
    let calendarEvidenceUrl;
    try { calendarEvidenceUrl = new URL(marketSessionDecision.evidenceUrl); } catch { calendarEvidenceUrl = null; }
    const officialCalendarEvidence = calendarEvidenceUrl &&
      calendarEvidenceUrl.protocol === "https:" &&
      ["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"].includes(calendarEvidenceUrl.hostname) &&
      !calendarEvidenceUrl.username && !calendarEvidenceUrl.password && !calendarEvidenceUrl.port;
    if (!officialCalendarEvidence || typeof marketSessionDecision.reviewer !== "string" ||
        !marketSessionDecision.reviewer.trim() || !validCalendarDate(marketSessionDecision.reviewedAt)) {
      block("market_session_decision_evidence", "confirmed_session_requires_official_egx_evidence_reviewer_and_review_date");
    } else if (timestamp(decisionAt) && marketSessionDecision.reviewedAt > decisionAt.slice(0, 10)) {
      block("market_session_decision_time", "session_calendar_evidence_was_not_reviewed_by_decision_timestamp");
    } else {
      pass("market_session_decision", "confirmed EGX trading-session decision matches the requested session and has point-in-time official evidence metadata");
    }
    // Metadata and an official hostname are not proof of the calendar artifact.
    // Re-open the retained original bytes and independently verify the digest and length.
    const calendarEvidence = verifyRetainedIdentityBytes(repositoryRoot, {
      source_document_path: marketSessionDecision.sourceDocumentPath,
      sha256: marketSessionDecision.sourceSha256,
      byte_length: marketSessionDecision.sourceByteLength
    });
    if (!calendarEvidence.ok) {
      block("market_session_evidence_bytes", calendarEvidence.reason.replace("identity_source_document", "market_session_evidence"));
    } else {
      pass("market_session_evidence_bytes", "retained original EGX calendar evidence bytes were re-read and SHA-256/length verified");
    }
  }
  const byteReport = identityByteVerification && typeof identityByteVerification === "object" ? identityByteVerification : {};
  if (byteReport.schema_version !== "1.0.0" || byteReport.verification_method !== "sha256_of_retained_original_bytes" || byteReport.verified !== true || !timestamp(byteReport.verified_at) || !Array.isArray(byteReport.records)) {
    block("identity_byte_verification", "verified_retained_original_byte_report_required");
  } else if (timestamp(decisionAt) && Date.parse(byteReport.verified_at) > Date.parse(decisionAt)) {
    block("identity_byte_verification_time", "identity_byte_verification_postdates_decision");
  } else {
    pass("identity_byte_verification", "retained original-byte verification report is valid and point-in-time safe");
  }

  if (temporalIdentityLedger && Array.isArray(temporalIdentityLedger.records) &&
      byteReport.schema_version === "1.0.0" && Array.isArray(byteReport.records)) {
    const expectedIds = temporalIdentityLedger.records.map(record => record.record_id);
    const reportedIds = byteReport.records.map(record => record.record_id);
    const uniqueReported = new Set(reportedIds);
    if (byteReport.record_count !== expectedIds.length || byteReport.verified_count !== expectedIds.length ||
        reportedIds.length !== expectedIds.length || uniqueReported.size !== reportedIds.length ||
        expectedIds.some(id => !uniqueReported.has(id))) {
      block("identity_byte_verification_completeness", "byte_verification_report_must_cover_every_ledger_record_exactly_once");
    } else {
      pass("identity_byte_verification_completeness", "every ledger record has exactly one byte-verification result");
    }
  }
  if (temporalRequested.length === 0 || temporalRequested.some(code => !code)) {
    block("temporal_requested_instruments", "non_empty_normalized_ticker_set_required_for_temporal_identity");
  } else if (temporalIdentityLedger && Array.isArray(temporalIdentityLedger.records)) {
    const reconciled = new Map((reconciliationReport?.records ?? []).map(record => [normalizeReutersCode(record.reuters_code), record]));
    const byteRecords = new Map((byteReport.records ?? []).map(record => [record.record_id, record]));
    for (const code of temporalRequested) {
      let resolved;
      try {
        resolved = resolveInstrumentIdentity(temporalIdentityLedger, { reutersCode: code, sessionDate: marketSessionDate, decisionAt });
      } catch (error) {
        block("temporal_identity:" + code, "temporal_identity_resolution_error:" + error.message);
        continue;
      }
      if (resolved.status !== "IDENTITY_RESOLVED_BYTE_VERIFICATION_REQUIRED" || resolved.identityResolved !== true) {
        block("temporal_identity:" + code, resolved.reason ?? resolved.status);
        continue;
      }
      const snapshotIdentity = reconciled.get(code);
      if (!snapshotIdentity || snapshotIdentity.status !== "verified_exact_reuters_and_isin" || snapshotIdentity.canonical_instrument_id !== resolved.canonical_instrument_id) {
        block("temporal_identity_match:" + code, "bitemporal_identity_does_not_match_verified_snapshot_reconciliation");
        continue;
      }
      const verified = byteRecords.get(resolved.identity_record_id);
      if (!verified || verified.verified !== true || verified.source_url !== resolved.evidence.source_url ||
          String(verified.sha256 ?? "").toLowerCase() !== String(resolved.evidence.capture_sha256 ?? "").toLowerCase() ||
          !Number.isSafeInteger(verified.byte_length) || verified.byte_length <= 0 ||
          !timestamp(verified.verified_at) || Date.parse(verified.verified_at) < Date.parse(resolved.evidence.captured_at) || Date.parse(verified.verified_at) > Date.parse(decisionAt)) {
        block("identity_bytes:" + code, "retained_original_bytes_not_verified_against_temporal_identity_evidence");
        continue;
      }
      const retainedBytes = verifyRetainedIdentityBytes(repositoryRoot, verified);
      if (!retainedBytes.ok) {
        block("identity_bytes:" + code, retainedBytes.reason);
        continue;
      }
      pass("temporal_identity:" + code, "effective-time and as-known identity matches snapshot; retained source bytes were independently re-read and SHA-256 verified");
    }
  }

  if (required.includes("provenance_and_replay") && (!snapshot || !HASH.test(snapshot.rawSha256 ?? "") || !Number.isSafeInteger(snapshot.byteLength) || snapshot.byteLength <= 0)) {
    block("provenance_and_replay", "raw_snapshot_provenance_incomplete");
  } else if (required.includes("provenance_and_replay")) pass("provenance_and_replay", "raw snapshot provenance fields present");

  return result();

  function result() {
    const eligible = blockers.length === 0;
    return {
      schemaVersion: "1.0.0",
      evaluatedAt: new Date().toISOString(),
      sourceId,
      mode,
      status: eligible ? (mode === "research" ? "ELIGIBLE_FOR_BOUNDED_INTERNAL_RESEARCH" : "ELIGIBLE_FOR_PRODUCTION_REVIEW") : "BLOCKED",
      eligibleForResearch: eligible && mode === "research",
      eligibleForProduction: false,
      eligibleForProductionReview: eligible && mode === "production",
      productionApprovalGranted: false,
      gates,
      blockers
    };
  }
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try { return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); }
  catch { return false; }
}

if (isMainModule()) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((all, token, i, arr) => {
    if (token.startsWith("--")) all.push([token.slice(2), arr[i + 1]]);
    return all;
  }, []));
  if (!args.registry || !args.reconciliation || !args.snapshot || !args.rights || !args.temporalLedger || !args.identityByteVerification || !args.permissionRegistry || !args.sessionDate || !args.out || !args.source || !args.decisionAt || !args.mode || args.maxStalenessDays === undefined) {
    throw new Error("Usage: node scripts/market-data-admission-gate.mjs --registry FILE --reconciliation FILE --snapshot FILE --rights FILE --temporalLedger FILE --identityByteVerification FILE --permissionRegistry FILE --sessionDate YYYY-MM-DD --source ID --decisionAt ISO --mode research|production --maxStalenessDays NUMBER --out FILE");
  }
  const [registry, reconciliationReport, snapshot, rightsReview, temporalIdentityLedger, identityByteVerification, permissionRegistry] = await Promise.all([
    readFile(args.registry, "utf8").then(JSON.parse),
    readFile(args.reconciliation, "utf8").then(JSON.parse),
    readFile(args.snapshot, "utf8").then(JSON.parse),
    readFile(args.rights, "utf8").then(JSON.parse),
    readFile(args.temporalLedger, "utf8").then(JSON.parse),
    readFile(args.identityByteVerification, "utf8").then(JSON.parse),
    readFile(args.permissionRegistry, "utf8").then(JSON.parse)
  ]);
  const requestedTickers = args.tickers ? args.tickers.split(",").map(value => value.trim()).filter(Boolean) : undefined;
  const report = evaluateMarketDataAdmission({ registry, sourceId: args.source, reconciliationReport, requestedTickers, snapshot, rightsReview, decisionAt: args.decisionAt, marketSessionDate: args.sessionDate, temporalIdentityLedger, identityByteVerification, permissionRegistry, mode: args.mode, maxStalenessDays: Number(args.maxStalenessDays) });
  await writeFile(args.out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ status: report.status, blockers: report.blockers.length, eligibleForResearch: report.eligibleForResearch, eligibleForProduction: report.eligibleForProduction }, null, 2));
  if (report.status === "BLOCKED") process.exitCode = 1;
}
