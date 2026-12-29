# Market Intelligence Ingestion Foundation

**Status:** implementation contract / design gate. This document does not claim that a live feed, scheduled collector, or production event monitor is connected.

## Product requirement

EGX Intelligence must maintain a durable, append-only history of market sessions and material market/company events. The platform must not behave like a page that simply replaces yesterday's snapshot with today's values.

The ingestion system has two independently scheduled lanes:

1. **Session lane:** discover the official EGX trading calendar, determine whether a session occurred, collect that session's market data, validate coverage, and append an immutable session record.
2. **Event lane:** continuously discover and reconcile official disclosures and other approved evidence, preserve each source observation, and maintain the lifecycle of each corporate/market event.

Both lanes feed a shared provenance and audit ledger. Neither lane may silently overwrite raw evidence.

## 1. Session history and catch-up

- The trading calendar is authoritative for deciding whether a date was an EGX session. Weekends and exchange holidays are not missing sessions.
- A collector run must calculate the expected session set after the latest admitted session, not assume that every calendar day is a session.
- On startup or after an outage, run a bounded catch-up over **every expected session** after the latest admitted session through the latest completed session. Do not jump directly to the newest date.
- For each session, retain source payloads exactly as received, retrieval timestamp, source identifier/URL, session date, checksum, schema version, and parser version.
- Normalize into a separate append-only dataset. Keep raw and normalized values linked by stable record IDs.
- Validate instrument coverage, duplicates, OHLCV shape and chronology, currency, units, adjustment basis, source licensing, and canonical identity. Unknown values remain unknown.
- A failed or partial batch is retained as an observation with a failed/partial status; it must not replace the last admitted session.
- Re-runs must be idempotent. The same source payload/session must not create duplicate normalized bars; changed source payloads create a new version with an explicit supersedes relationship.
- Track per-source and per-session coverage, missing instruments, rejected rows, retry count, and last successful admission.

### Session freshness states

Use explicit states such as `not_due`, `awaiting_source`, `partial`, `validated`, `admitted`, `stale`, and `blocked`. The UI must show the latest admitted session date and the latest attempted session date separately. Never label a stale snapshot as live/current.

## 2. Event discovery and permanent event ledger

Discover, at minimum, official EGX disclosures and issuer announcements covering:

- Financial statements, material information, board and general-assembly decisions.
- Cash dividends, stock dividends, splits, capital increases/decreases, rights issues, subscriptions, allocations, and new-share listing.
- Acquisitions, mergers, disposals, tenders, share swaps, major contracts, financing and material litigation.
- Ownership changes, treasury-share transactions, insider/major shareholder disclosures where officially published.
- Trading halts, resumptions, listing/delisting, mandatory delisting, transfer between market segments, and exceptional trading regimes.
- Other exchange notices that materially affect instrument identity, tradability, capital structure, or price interpretation.

Every source observation is immutable and stores: source ID, original URL/reference, publisher, publication timestamp as reported, retrieval timestamp, timezone/precision, raw content or a durable content reference, checksum, parser version, and extraction status.

An event is a separate canonical record linked to one or more source observations and one or more verified instruments. Preserve distinct milestones in multi-stage transactions; do not collapse announcement, approval, subscription, completion, allocation, and listing into one date.

### Event lifecycle

Use explicit states:
`discovered` -> `source_verified` -> `extracted` -> `instrument_mapped` -> `reviewed` -> `admitted`.

Alternative terminal/holding states include `rejected`, `duplicate`, `conflicting_evidence`, `needs_human_review`, and `superseded`.

- Discovery by a third-party source is a lead, not proof.
- Official EGX/issuer evidence is preferred for factual admission. Preserve third-party context separately.
- Conflicting dates/terms must remain visible and block admission where material.
- Never infer a ticker from a similar company name. Require verified identity mapping.
- Preserve first-public timestamp, timezone, effective date, ex-date, record date, subscription open/close, completion date, and first tradable session as separate typed fields. Unknown fields remain null.
- For rights issues and subscriptions, retain the complete lifecycle: announcement, terms, eligibility, rights trading (if applicable), subscription windows, coverage, allocation, refund/result, capital registration, and listing/trading of new shares.
- Do not apply an automatic historical price adjustment merely because an event was recorded. Adjustment requires verified terms, effective/ex-date, instrument identity, vendor price basis, and independent reconciliation.

## 3. Source registry and adapters

Each source must have a versioned registry entry with:
- source ID, owner/publisher, canonical endpoint and access method;
- primary/secondary/discovery classification;
- supported record types and coverage limitations;
- authentication and rate-limit requirements;
- retrieval schedule and retry policy;
- terms/licensing and permitted internal/display/redistribution uses;
- parser version, health state, last success, and known failure modes.

Implement adapters behind stable contracts. Do not claim EGID, ICE, or any other provider is connected until credentials, sample retrieval, terms, coverage, and end-to-end validation are proven. The official EGX disclosure center and official issuer pages are primary event-source candidates; accessibility and repeatable capture must be tested rather than assumed.

## 4. Scheduling, retries, and monitoring

- Run session collection after the official session close and source publication window, with bounded retries and a later reconciliation pass.
- Run disclosure discovery several times during the trading day and after close; also run a daily reconciliation pass to catch delayed or edited notices.
- Use a separate backfill job for historical gaps. Backfill must not masquerade as a current-session update.
- Every run records start/end time, source, requested date range, counts, outcome, error details, and artifact references.
- Alert on missed expected sessions, stale feeds, coverage drops, parser/schema changes, repeated failures, conflicting event evidence, and unreviewed material events.
- Provide manual replay for a date range or source without changing prior raw observations.
- Scheduled workflows need explicit permissions, concurrency controls, secret handling, and a dry-run mode. No secrets or paid credentials are committed to the repository.

## 5. Downstream contracts and safety gates

- Raw observations, normalized records, canonical events, and derived analytics live in separate layers.
- Every derived value links to the exact source/session/event versions used.
- Research engines consume only admitted, point-in-time data. A stale or incomplete required input closes the relevant freshness gate.
- An event may annotate an instrument page before it is eligible for modeling; visibility does not imply model admission.
- No automatic BUY signal, order execution, short-selling, leverage, or automatic price adjustment is authorized by this ingestion foundation.
- Preserve the user's long-only constraint. Short-sale observations may be retained for market-structure research only, never as a suggested strategy.

## 6. Backfill acceptance for the current snapshot

The current imported snapshot is dated **2026-12-24**. Before claiming the platform is current:

1. Reconcile the official EGX calendar from the snapshot date through the latest completed session.
2. Enumerate expected sessions; explicitly classify weekends and exchange holidays.
3. Retrieve and validate every expected session in chronological order. The dates 2026-12-27 and 2026-12-28 must be checked as individual sessions; 2026-12-25 is a Friday and must not be assumed to be a session.
4. Run the same catch-up for official disclosures and material event notices over the gap, preserving original publication times and retrieval times.
5. Publish a reconciliation report listing each expected session/event-source window as admitted, partial, unavailable, or blocked, with evidence.
6. Only after the above checks may the freshness status advance. Never fill a missing session or event with inferred values.

## 7. Definition of done

This foundation is not complete when a workflow file merely exists. Acceptance requires:

- Reproducible calendar-aware catch-up across multiple missed sessions.
- Immutable raw capture with checksum and provenance.
- Idempotent re-runs and explicit version/supersedes behavior.
- Complete source and session coverage accounting.
- Event deduplication, multi-source reconciliation, verified ticker mapping, and lifecycle milestones.
- Tests for holidays/weekends, delayed publication, duplicate/edited notices, conflicting evidence, partial batches, retries, timezone/DST, missing instruments, and source outages.
- A visible operational status showing last admitted session, last successful event scan, outstanding gaps, and blocked reasons.
- CI evidence and an artifact containing the backfill/reconciliation report.

## Current implementation boundary

As of this specification, the repository has an immutable imported snapshot through 2026-12-24, source registries and research event ledgers, but the README states that no independent automatic refresh process exists. This document defines the required ingestion contract; it does not assert a connected live market-data provider, a scheduled collector, or complete event coverage.
