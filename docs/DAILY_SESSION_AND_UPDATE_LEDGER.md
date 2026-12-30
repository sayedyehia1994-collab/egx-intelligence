# Daily EGX session scheduler and update ledger

## Scope

This phase adds a scheduled, auditable decision run and an artifact-backed per-source outcome ledger.
It does **not** add a market-data provider, commit data back to the repository, or publish a trading session or prices.

## Session calendar

- The scheduler uses the IANA timezone `Africa/Cairo`, so daylight-saving changes are handled by the runtime timezone database.
- Sunday through Thursday are treated as possible EGX trading weekdays; Friday and Saturday are non-session days.
- A weekday is only a candidate outside a reviewed official-calendar coverage window. Inside that window, weekdays are confirmed trading days unless a specifically evidenced closure overrides them.
- The coverage window requires an HTTPS source on an exact EGX-owned hostname (`egx.com.eg`, `www.egx.com.eg`, or `beta.egx.com.eg`), reviewer, review date, and explicit from/through dates. The same host check applies to closure and exceptional-open-day evidence; arbitrary HTTPS sites and lookalike hostnames fail closed. Confirmed closures and exceptional weekend open days are explicit overrides.
- Conflicting, incomplete or undocumented calendar evidence fails closed. The current official-calendar coverage is null because no official calendar has yet been admitted.
- **Calendar confirmation is a prerequisite for source refresh.** An unconfirmed weekday produces `session_unconfirmed` / `skipped_session_unconfirmed` outcomes; a weekend or evidenced closure produces `no_market_session` / `skipped_no_session`. Neither state may be interpreted as a source refresh, price observation, or published trading session.

## Persistent update ledger

- The scheduled GitHub Actions workflow checks two UTC slots (15:00 and 16:00 UTC, Sunday-Thursday) and proceeds only when the runner's IANA `Africa/Cairo` clock reports hour `18`. This selects 15:00 UTC during Cairo summer time and 16:00 UTC during winter time, so the ledger target remains 18:00 Cairo year-round. The non-selected slot is an explicit no-op; manual `workflow_dispatch` bypasses the time gate. GitHub Actions cron is best-effort and may be delayed, so this is a target window rather than a minute-level SLA.
- For every registered source, the runner records `collect`, `store`, `process` and `display` permission decisions independently for audit. A source is not eligible for a platform refresh unless all four uses are explicitly approved with retained evidence; permission to collect or process does not imply permission to display. These checks do not authorize a refresh when the calendar gate is closed.
- Calendar-gated outcomes take precedence: an unconfirmed weekday is `skipped_session_unconfirmed`, and a weekend/confirmed closure is `skipped_no_session`. Only after a confirmed trading session do sources without all required permissions receive `skipped_no_permission`; a permitted source still receives `skipped_no_data` until a reviewed adapter is explicitly configured.
- No adapter is called in this phase. No prices are fetched, no bar rows are written, and no session is published.
- The runner's source count is only the number of registered providers; it is **not** an instrument-universe denominator. Every report and dashboard snapshot therefore sets coverage to `not_assessed`, leaves expected/observed instrument counts null, and marks session completeness `not_established`. A complete session can be claimed only after an authoritative, point-in-time EGX instrument universe and complete instrument-level results are independently evidenced and rights-approved.
- During the workflow run, per-source outcomes append to the runner workspace at `data/market-data/update-runs/YYYY-MM.jsonl`; the latest snapshot is written to the runner workspace at `data/reference/update-status.json`.
- The workflow uploads those workspace files as a GitHub Actions artifact with **30-day retention**. The workflow has `contents: read` only and does not commit, push, or update the repository's tracked dashboard snapshot. The runner workspace is ephemeral; this is not a durable repository ledger.
- A repeated identical run is idempotent within the runner workspace. Distinct GitHub run IDs remain separate audit records. Artifact retention is the only persistence provided in this phase.

## Operational boundary

Scheduled workflows run from the repository default branch, so the schedule becomes operational only after this workflow is included in that default branch. The current workflow uses read-only repository permissions and uploads an audit artifact; it does not write repository contents. It remains deliberately ledger-only until a free provider with written collection, storage and processing rights, adequate EGX coverage and a reviewed adapter exists.
