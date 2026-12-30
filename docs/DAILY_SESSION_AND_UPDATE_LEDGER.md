# Daily EGX session scheduler and update ledger

## Scope

This phase adds a scheduled, auditable decision run and persistent per-source outcome ledger.
It does **not** add a market-data provider and does not publish a trading session or prices.

## Session calendar

- The scheduler uses the IANA timezone `Africa/Cairo`, so daylight-saving changes are handled by the runtime timezone database.
- Sunday through Thursday are treated as possible EGX trading weekdays; Friday and Saturday are non-session days.
- A weekday is only a candidate outside a reviewed official-calendar coverage window. Inside that window, weekdays are confirmed trading days unless a specifically evidenced closure overrides them.
- The coverage window requires an HTTPS source on an exact EGX-owned hostname (`egx.com.eg`, `www.egx.com.eg`, or `beta.egx.com.eg`), reviewer, review date, and explicit from/through dates. The same host check applies to closure and exceptional-open-day evidence; arbitrary HTTPS sites and lookalike hostnames fail closed. Confirmed closures and exceptional weekend open days are explicit overrides.
- Conflicting, incomplete or undocumented calendar evidence fails closed. The current official-calendar coverage is null because no official calendar has yet been admitted.

## Persistent update ledger

- A scheduled GitHub Actions workflow runs after the expected close window (15:00 UTC; 17:00 Cairo in winter and 18:00 in summer).
- For every registered source, the runner checks `collect`, `store` and `process` permissions independently.
- Sources without all required permissions receive `skipped_no_permission`; even a source with permission receives `skipped_no_data` until a reviewed adapter is explicitly configured.
- No adapter is called in this phase. No prices are fetched, no bar rows are written, and no session is published.
- The runner's source count is only the number of registered providers; it is **not** an instrument-universe denominator. Every report and dashboard snapshot therefore sets coverage to `not_assessed`, leaves expected/observed instrument counts null, and marks session completeness `not_established`. A complete session can be claimed only after an authoritative, point-in-time EGX instrument universe and complete instrument-level results are independently evidenced and rights-approved.
- Per-source outcomes append to `data/market-data/update-runs/YYYY-MM.jsonl`; the latest dashboard snapshot is `data/reference/update-status.json`.
- A repeated identical run is idempotent. Distinct GitHub run IDs remain separate audit records.

## Operational boundary

The workflow needs repository Actions permission to write contents. Scheduled workflows run from the repository default branch, so this workflow becomes operational only after the PR is reviewed and merged. It is deliberately a ledger-only schedule until a free provider with written collection, storage and processing rights, adequate EGX coverage and a reviewed adapter exists.
