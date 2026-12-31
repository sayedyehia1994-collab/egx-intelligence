/**
 * Read-only daily refresh evidence summary.
 *
 * This joins already-produced refresh, archive-reader, benchmark and universe
 * diagnostics. It never fetches data, grants rights, changes selector inputs,
 * or interprets missing evidence as a zero score.
 */
const REQUIRED_USES = ["collect", "store", "process"];
const STATES = new Set([
  "blocked_rights", "unknown_missing_evidence",
  "available_diagnostics", "not_run"
]);

function permissionState(result) {
  const checks = Array.isArray(result?.permissionChecks) ? result.permissionChecks : [];
  if (checks.some(check => check?.allowed === false)) return "blocked_rights";
  if (checks.length !== REQUIRED_USES.length ||
      REQUIRED_USES.some(use => !checks.some(check => check?.use === use && check.allowed === true))) {
    return "unknown_missing_evidence";
  }
  return "available_diagnostics";
}

function selectedFieldsForSource(fieldSelection, sourceId) {
  const fields = [];
  for (const [instrumentKey, group] of Object.entries(fieldSelection?.instruments || {})) {
    for (const [field, selection] of Object.entries(group?.selections || {})) {
      if (selection?.sourceId === sourceId) {
        fields.push({
          instrumentKey,
          field,
          archiveRecordId: selection.archiveRecordId ?? null,
          observedAt: selection.observedAt ?? null,
          conflict: selection.conflict === true
        });
      }
    }
  }
  return fields.sort((a, b) =>
    String(a.instrumentKey).localeCompare(String(b.instrumentKey)) ||
    String(a.field).localeCompare(String(b.field))
  );
}

function benchmarkState(diagnostics, sourceId) {
  if (!diagnostics) return "unknown_missing_evidence";
  const source = diagnostics.sources?.find(item => item.sourceId === sourceId);
  if (!source) return diagnostics.status === "not_run" ? "not_run" : "unknown_missing_evidence";
  return source.status === "measured_diagnostic_only"
    ? "available_diagnostics"
    : "unknown_missing_evidence";
}

function coverageState(diagnostics, sourceId) {
  if (!diagnostics) return "unknown_missing_evidence";
  if (String(diagnostics.status || "").includes("permissions") ||
      String(diagnostics.status || "").includes("not_authoritative")) return "blocked_rights";
  if (diagnostics.status === "not_run") return "not_run";
  const source = diagnostics.sourceCoverage?.find(item => item.sourceId === sourceId);
  return source ? "available_diagnostics" : "unknown_missing_evidence";
}

function archiveState(result, archiveVerificationByRecordId) {
  const recordId = result?.archiveRecordId;
  if (typeof recordId !== "string" || !recordId) return "unknown_missing_evidence";
  const verification = archiveVerificationByRecordId?.[recordId];
  return verification?.status === "archive_verified"
    ? "available_diagnostics"
    : "unknown_missing_evidence";
}

function summarizeState(states) {
  if (states.includes("blocked_rights")) return "blocked_rights";
  if (states.includes("available_diagnostics")) return "available_diagnostics";
  if (states.length && states.every(state => state === "not_run")) return "not_run";
  return "unknown_missing_evidence";
}

function summarizeOverallState(states) {
  if (states.includes("available_diagnostics")) return "available_diagnostics";
  if (states.length && states.every(state => state === "blocked_rights")) return "blocked_rights";
  if (states.length && states.every(state => state === "not_run")) return "not_run";
  return "unknown_missing_evidence";
}

/**
 * Build a consumer-neutral report from a refresh result and optional later
 * diagnostics. Re-run this function with verified archive/benchmark/coverage
 * outputs to enrich the same session without changing the refresh evidence.
 */
export function buildDailyRefreshEvidenceSummary({
  refreshReport,
  benchmarkDiagnostics = null,
  coverageDiagnostics = null,
  archiveVerificationByRecordId = {}
} = {}) {
  if (!refreshReport || typeof refreshReport !== "object" ||
      !Array.isArray(refreshReport.results) ||
      typeof refreshReport.requestedSession !== "string") {
    throw new TypeError("a source refresh report with requestedSession and results is required");
  }
  if (!archiveVerificationByRecordId || typeof archiveVerificationByRecordId !== "object" ||
      Array.isArray(archiveVerificationByRecordId)) {
    throw new TypeError("archiveVerificationByRecordId must be an object keyed by archive record ID");
  }

  const sources = refreshReport.results.map(result => {
    const rights = permissionState(result);
    const archive = archiveState(result, archiveVerificationByRecordId);
    const benchmark = benchmarkState(benchmarkDiagnostics, result.sourceId);
    const coverage = coverageState(coverageDiagnostics, result.sourceId);
    const selectedFields = selectedFieldsForSource(refreshReport.fieldSelection, result.sourceId);
    const sourceStates = [rights, archive, benchmark, coverage];
    const state = rights === "blocked_rights"
      ? "blocked_rights"
      : rights !== "available_diagnostics"
        ? "unknown_missing_evidence"
        : result.status === "not_configured"
          ? "not_run"
          : selectedFields.length || archive === "available_diagnostics" ||
            benchmark === "available_diagnostics" || coverage === "available_diagnostics"
            ? "available_diagnostics"
            : summarizeState(sourceStates);
    return {
      sourceId: result.sourceId ?? null,
      state,
      refreshStatus: result.status ?? "unknown",
      rightsState: rights,
      permissionChecks: (result.permissionChecks || []).map(check => ({
        use: check.use ?? null,
        allowed: check.allowed === true,
        code: check.code ?? null
      })),
      dataAdmitted: result.dataAdmitted === true,
      archiveRecordId: result.archiveRecordId ?? null,
      archiveVerificationState: archive,
      selectedFieldCount: selectedFields.length,
      selectedFields,
      benchmarkState: benchmark,
      coverageState: coverage,
      errorCode: result.errorCode ?? null
    };
  });

  const states = sources.map(source => source.state);
  const status = refreshReport.results.length === 0
    ? "not_run"
    : summarizeOverallState(states);
  const selectedFieldCount = sources.reduce((sum, source) => sum + source.selectedFieldCount, 0);
  return {
    schemaVersion: "1.0.0",
    reportType: "daily_refresh_evidence_summary",
    sessionDate: refreshReport.requestedSession,
    refreshStartedAt: refreshReport.startedAt ?? null,
    refreshCompletedAt: refreshReport.completedAt ?? null,
    status,
    sourceCount: sources.length,
    selectedFieldCount,
    dataAdmissionStatus: refreshReport.dataAdmission?.status ?? "not_evaluated",
    sessionCompleteness: "not_established",
    coverageStatus: coverageDiagnostics?.status ?? "unknown_missing_evidence",
    benchmarkStatus: benchmarkDiagnostics?.status ?? "unknown_missing_evidence",
    sources,
    safeguards: {
      readOnly: true,
      grantsPermissions: false,
      fetchesMarketData: false,
      changesSelectorEligibility: false,
      convertsUnknownToZero: false,
      publishesPrices: false
    }
  };
}

export { STATES as DAILY_REFRESH_EVIDENCE_STATES };
