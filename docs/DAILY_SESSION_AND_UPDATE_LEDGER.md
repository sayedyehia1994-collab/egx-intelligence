# Daily EGX session scheduler and update ledger

## Scope

This phase adds a scheduled, auditable decision run and a per-source outcome ledger exported as a temporary GitHub Actions artifact.
It does **not** add a market-data provider and does not publish a trading session or prices.

## Session calendar

- The scheduler uses the IANA timezone `Africa/Cairo`, so daylight-saving changes are handled by the runtime timezone database.
- Sunday through Thursday are treated as possible EGX trading weekdays; Friday and Saturday are non-session days.
- A weekday is only a candidate outside a reviewed official-calendar coverage window. Inside that window, weekdays are confirmed trading days unless a specifically evidenced closure overrides them.
- The coverage window requires an official HTTPS source, reviewer, review date, and explicit from/through dates. Confirmed closures and exceptional weekend open days are explicit overrides.
- Conflicting, incomplete or undocumented calendar evidence fails closed. The current official-calendar coverage is null because no official calendar has yet been admitted.

## Per-run update ledger and retention boundary

- A scheduled GitHub Actions workflow runs after the expected close window (15:00 UTC; 17:00 Cairo in winter and 18:00 in summer).
- For every registered source, the runner checks `collect`, `store` and `process` permissions independently.
- Before making those decisions, it re-reads every retained approval document and recomputes its SHA-256. A missing file, mismatched digest, unsafe path or symlink escape stops the run before any source is classified as eligible. The source-refresh orchestrator uses the same audit before invoking any adapter.
- Sources without all required permissions receive `skipped_no_permission`; even a source with permission receives `skipped_no_data` until a reviewed adapter is explicitly configured.
- No adapter is called in this phase. No prices are fetched, no bar rows are written, and no session is published.
- During each runner execution, per-source outcomes append to the temporary workspace path `data/market-data/update-runs/YYYY-MM.jsonl`; the latest snapshot is `data/reference/update-status.json`.
- The workflow uploads those files as a GitHub Actions artifact with a 90-day retention period. They are **not committed back to the repository**, and the runner workspace is ephemeral. Therefore this is not a permanent or repository-persistent ledger; history older than the artifact retention window is not guaranteed to remain available.
- A repeated identical run is idempotent within the workspace. Distinct GitHub run IDs remain separate audit records.
- The workflow intentionally has `contents: read` permission and does not push commits or mutate `main`. Durable repository history requires a separately reviewed write-back design and explicit authorization; it is not enabled here.

## Operational boundary

Scheduled workflows run from the repository default branch, so this workflow becomes operational only after the PR is reviewed and merged. The uploaded artifact is an operational audit snapshot with bounded retention, not a permanent source-data store. The workflow remains ledger-only until a free provider with written collection, storage and processing rights, adequate EGX coverage and a reviewed adapter exists.
