# Daily refresh evidence summary

`scripts/daily-refresh-evidence-summary.mjs` joins an existing source-refresh result with optional archive-reader, independent-benchmark and point-in-time-universe diagnostics. The orchestrator attaches the baseline summary to each refresh result; callers may rebuild the summary later with independently verified evidence to enrich the same session.

## Per-source states

- `blocked_rights`: at least one required collect/store/process permission is explicitly denied.
- `unknown_missing_evidence`: a required decision, archive verification or diagnostic is absent or insufficient. Unknown is never converted to zero or a pass.
- `available_diagnostics`: source refresh/field-selection or a separate evidence lane produced a traceable diagnostic. This is not a production-readiness or price-accuracy certification.
- `not_run`: the source has no configured adapter or the diagnostic lane was explicitly not run.

The report keeps refresh outcome, rights state, archive verification, selected-field provenance, benchmark diagnostics and universe coverage separate. A source may have selected-field diagnostics while its archive-reader verification, benchmark comparison or universe coverage remains unknown. Rights blockers in one diagnostic lane do not silently change another lane's permission state.

## Safety boundary

- The summary is read-only and does not fetch prices, call adapters, grant permissions, or change selector eligibility.
- A successful adapter result or an archive record ID is not treated as proof that the archive reader independently verified the stored record. Verification remains `unknown_missing_evidence` until an explicit `archive_verified` result is supplied.
- Benchmark and universe diagnostics remain unknown or blocked until their own rights and evidence gates pass.
- Session completeness remains `not_established`; a registered-source count or a partial set of selected fields is not an instrument-universe denominator.
- The report contains source IDs, permission outcomes, archive IDs, timestamps and diagnostic states, not raw provider payloads.

## Validation

Tests use synthetic in-memory fixtures only. No live provider, market data, credentials, paid service, or source permission is enabled by this module.
