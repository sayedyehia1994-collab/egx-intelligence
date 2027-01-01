# Point-in-time market-data admission

## Purpose

A market-data batch is not admissible merely because its parser succeeds, its provider describes it as free, or a separate rights-review record says it may be used. Admission requires independent checks for source permissions, documented terms, source provenance, point-in-time freshness, same-session coverage, canonical instrument identity, bitemporal identity, and retained original-byte verification.

This module is a fail-closed research control. It is not a downloader, does not grant permission, and does not approve production use.

## Independent permission keys

`scripts/market-data-admission-gate.mjs` now calls the independent source permission registry through `scripts/source-permission-gate.mjs`.

Required uses:
- Bounded internal research: `collect`, `store`, and `process`.
- Production review eligibility: `collect`, `store`, `process`, and `display`.

Raw-data redistribution is a separate permission and is not implied by display permission. Any workflow that offers raw downloads must require the separate `redistribute` key.

A missing, malformed, unknown, denied, or prohibited permission key blocks admission. A legacy `rightsReview` object cannot override the independent source registry. The source registry and the terms review are separate gates and both must pass.

## Evidence and point-in-time controls

Each evaluated batch must provide:
- a registered source ID and a versioned terms review;
- source-matched snapshot metadata, timezone-aware retrieval/knowledge/observation timestamps, and a SHA-256 plus byte length for the retained raw response;
- an explicit freshness budget and complete same-session coverage for the requested instruments;
- a directory reconciliation record with exact Reuters-code and checksum-valid Egyptian ISIN matches, plus the retained original EGX directory capture path, SHA-256 and byte length; the admission gate re-reads and re-hashes the raw directory capture itself rather than trusting report metadata;
- a bitemporal identity ledger with effective-session and knowledge-time intervals;
- an independent byte-verification report proving the retained original evidence matches the ledger SHA-256 and source URL, and naming the repository-relative evidence path. The admission gate independently re-reads that file, recalculates its SHA-256 and byte length, and rejects traversal or symlink escapes; a caller-supplied `verified=true` flag is insufficient.

A ticker mapping is valid only when it applies to the requested market session and was known by the historical decision timestamp. A later correction cannot leak into an earlier replay. Metadata resolution alone is not eligibility. The admission gate also requires an explicit `marketSessionDecision` from the reviewed session-calendar workflow: it must be `confirmed_trading`, carry `confirmed: true`, match the requested `marketSessionDate`, and include official EGX HTTPS evidence, a reviewer, and a review date no later than the decision timestamp. A syntactically valid weekday or a caller-supplied session date alone cannot establish that trading occurred; unconfirmed weekdays, holidays, and mismatched session decisions remain blocked. The decision must also carry `sourceDocumentPath`, `sourceSha256`, and `sourceByteLength` for the retained original calendar artifact. The admission gate independently re-opens that repository-relative file, recomputes SHA-256 and byte length, and rejects missing, changed, unsafe, or symlink-escaping evidence. A metadata-only session decision therefore fails closed. This establishes byte integrity and linkage to the decision record; it does not by itself prove the page was complete, authoritative in content, correctly interpreted, or legally reusable.



## Market-session forward-data boundary

The normalized OHLCV batch validator rejects any bar whose Gregorian session date is later than the batch's declared `sessionDate`. A batch cannot label an earlier decision session while carrying later bars, even if each individual OHLCV row is otherwise structurally valid. This is a point-in-time leakage guard; it does not establish that the declared session actually traded, that the batch is complete, or that its source is licensed. A regression fixture explicitly supplies a bar after the declared session and requires the batch to fail.

## Normalized market-batch identity admission

`validateMarketBatch` is a structural/provenance preflight only. It does not establish canonical instrument identity and must not be used as an admission decision. The full `validateMarketBatchAdmission` path additionally requires:

- a populated bitemporal identity ledger and its retained-original-byte verification report;
- an explicit timezone-aware `identityDecisionAt` on every instrument, no later than the batch retrieval timestamp; future knowledge cannot leak backward, and batch retrieval time/build time are never substituted;
- resolution of the exact Reuters code for the batch's market session and decision-time knowledge boundary;
- an exact match between the displayed ticker and the supplied Reuters code after normalization (including `.CA` aliases), plus an exact match between the caller-supplied `instrumentId` and the resolved canonical instrument ID;
- a successful fresh SHA-256 and byte-length recheck of the retained original evidence, including source URL and repository-relative path.

A missing ledger, empty/unresolved mapping, missing decision timestamp, mismatched instrument ID, stale verification report, changed evidence bytes, or unsafe retained path blocks the entire batch. The CLI therefore requires both an identity-ledger file and a verification-report file; the empty template intentionally cannot admit a real batch. Synthetic CI fixtures exercise successful resolution, mismatched IDs, missing decision time and post-verification tampering. This is an admission control only; it does not activate a provider, grant data rights, or certify price accuracy.

## Issuer-event identity joins

The issuer-event study does not treat a checksum-valid Egyptian ISIN as proof that the security belonged to a ticker on a historical event date. An ISIN found on an event record is retained as a candidate and is compared with the point-in-time mapping; it cannot independently establish a cross-ticker join or suppress a same-ticker confounder.

The study accepts a resolved identity only when all of the following hold:
- the event carries an explicit `identityDecisionAt` timezone-aware timestamp; the event date, announcement date, file build time, and current time are never substituted for that historical knowledge boundary;
- the bitemporal ledger resolves the event ticker for the exact effective session and that decision-time boundary;
- the event's optional checksum-valid ISIN does not conflict with the ledger's official mapping;
- the retained-original-byte verification report contains a successful record for the exact ledger record ID, matching source URL, SHA-256, byte length, and a repository-relative retained path; the issuer-study CLI re-opens and re-hashes the retained file again at build time, so a stale verification report cannot survive later file tampering.

The study CLI reads `data/reference/temporal-instrument-identity-ledger.template.json` by default. A populated verification report can be supplied with `--identity-verification FILE`; an alternate ledger can be supplied with `--identity-ledger FILE`. With the intentionally empty template or no matching verification record, events remain identity-unverified and are quarantined from clean descriptive aggregates. For unresolved identities, same-ticker matching remains a conservative confounder fallback; different ticker symbols are not joined merely because their event records contain the same ISIN string.

This control is a research admission boundary, not a source of historical identity data. The ledger remains empty until official effective-dated evidence and retained source bytes are legitimately available and independently reviewed.
## Current data state

The temporal identity ledger template is intentionally empty. No official effective-dated identity history is fabricated or inferred. The current source permission registry also remains closed; the new tests use synthetic fixtures only. Therefore, no live or historical market batch becomes eligible through this change.

DataCedar's published terms (updated 2026-12-23) permit reasonable bounded query results and derived analytics for internal research, while prohibiting substantial archive mirroring and raw or substantially similar redistribution. Its EGX coverage page lists 261 directory entries but currently reports only 3 of 261 with enough recent daily prices for a full page; the first available date varies by symbol, and minute history is not backfilled. The free Explorer plan is limited to one year of daily history, seven days of minute history, three symbols per request, and one request per second. This is not a full-universe historical source. Despite the bounded internal-use language, the project permission registry remains denied pending explicit project-scope approval and a measurable coverage evaluation; no DataCedar request or processing is currently admitted.

## CI contract

The validation workflow runs:
- market-data admission tests, including a regression proving that an otherwise valid legacy rights-review fixture cannot bypass denied independent permission keys;
- bitemporal identity tests for historical as-known replay, correction boundaries, empty-ledger abstention, and conflicting mappings;
- retained-byte verification tests for source URL, SHA-256, byte length, missing files, and impossible verification chronology.

## Non-goals

- No live provider connection or scheduled price collector.
- No scraping, hidden endpoints, paid data subscription, or credential use.
- No automatic corporate-action adjustment.
- No BUY/SELL signal, short selling, leverage, or order execution.
- No production approval by construction.

## Permission approval byte integrity

The independent source-permission registry is not trusted from approval metadata alone. Before returning research or production-review eligibility, the admission gate re-reads each retained permission document and each referenced identity-evidence document from safe repository-relative paths and recalculates SHA-256 and byte length. A missing document, path escape, symlink escape or digest mismatch adds a hard admission blocker. This proves byte integrity only; human review must still establish authenticity and exact legal scope.


## Source refresh is not market-data admission

The independent source-refresh orchestrator now requires an explicit `confirmed_trading` session decision matching the exact requested session before it can invoke any provider adapter. The decision must cite an official EGX HTTPS host, identify a reviewer, have a valid review date no later than both the Cairo-local refresh start date and the actual execution date, and cannot refer to a future Cairo-local session. The orchestrator compares `startedAt` against its execution clock, so a caller cannot move the clock forward to make a future session appear current. Missing, unconfirmed, mismatched, non-EGX, future-session, future-reviewed or caller-fabricated future-start decisions fail before adapter invocation.

A provider adapter result of `succeeded` means only that the adapter reported a successful retrieval operation. The orchestrator emits `dataAdmission.status=not_evaluated` and `dataAdmission.admitted=false`; it does not parse, validate or admit the returned market-data batch. A separate full admission decision must still pass the independent source-rights, provenance, point-in-time, same-session coverage, canonical bitemporal identity and retained-byte gates documented above. Neither a successful adapter nor a successful refresh status is permission to use the returned prices for research or trading.

## Production full-universe scope gate — 2027-01-01

Production admission review now requires more than a complete response for a caller-selected ticker list. The reconciliation report must explicitly attest that its source master is the authoritative point-in-time EGX universe, mark full-universe coverage as permitted, reconcile every official unique Reuters code without missing or ambiguous rows, and report counts consistent with the full record set. The requested production ticker set must exactly equal that reconciled set; a caller cannot submit a subset and label it full-market coverage.

Bounded internal research remains able to evaluate a requested subset under its separately constrained rights scope. This new gate does not grant any source permission or production approval, does not make an existing third-party ticker master authoritative, and does not independently authenticate a caller-supplied coverage attestation. The underlying official directory capture, retained bytes, source rights and all existing point-in-time identity controls remain mandatory.

Regression coverage includes (1) blocking production when the report has no verified full-universe assessment and (2) blocking a one-symbol request even when a synthetic report claims a two-symbol complete universe. No provider calls, permissions, deployment or merge were introduced.

## Retained raw market snapshot byte recheck — 2027-01-01

The market-data admission gate now requires `snapshot.sourceDocumentPath` to identify the retained original raw response using a repository-relative path. It independently re-opens the file under the configured repository root and recalculates both SHA-256 and byte length against `snapshot.rawSha256` and `snapshot.byteLength`. Missing files, invalid or escaping paths, symlink escapes, changed bytes, and length mismatches block admission. A caller-supplied hash and byte count without the retained file are insufficient.

Regression coverage includes a missing retained snapshot and mutation of the retained bytes after the metadata was prepared. The same mutation is also checked against the temporal identity evidence path. These checks establish that the referenced bytes currently match the supplied digest; they do not establish that the bytes genuinely came from the named provider, that the provider's content is accurate or complete, or that collection and storage are legally permitted.

**Admission-time directory-capture byte verification — 2027-01-01:** the current `market-data-admission-gate.mjs` requires `reconciliationReport.source.source_document_path`, `capture_sha256`, and a positive `capture_byte_length`, then independently re-opens the repository-relative retained file and recomputes SHA-256 and byte length. Missing files, unsafe/traversal paths, symlink escapes, changed bytes, and length mismatches block `identity_capture_bytes`. This closes the previously documented metadata-only linkage gap at the admission gate. Dedicated regression cases separately verify that the official-directory capture is backed by its own retained bytes and that a missing or mismatched capture is rejected. This verifies byte linkage only; it still does not authenticate the original publisher, prove page completeness or correct interpretation, or grant automated collection/storage/processing/display rights. Production full-universe claims remain blocked by the independent universe, source-rights, identity and other admission gates.
