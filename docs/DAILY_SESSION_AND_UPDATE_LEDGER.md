# Daily EGX session scheduler and update ledger

## Scope

This phase adds a scheduled, auditable decision run and persistent per-source outcome ledger.
It does **not** add a market-data provider and does not publish a trading session or prices.

## Session calendar

- The scheduler uses the IANA timezone `Africa/Cairo`, so daylight-saving changes are handled by the runtime timezone database.
- Sunday through Thursday are treated as possible EGX trading weekdays; Friday and Saturday are non-session days.
- A weekday is only a candidate. It is not promoted to a confirmed trading session unless a reviewed calendar override with HTTPS primary evidence, reviewer and review date is present.
- Confirmed closures and exceptional open days are explicit overrides. Conflicting or undocumented overrides fail closed.
- The current override registry is intentionally empty because no official exchange holiday calendar has yet been admitted.

## Persistent update ledger

- A scheduled GitHub Actions workflow runs after the expected close window (15:00 UTC; 17:00 Cairo in winter and 18:00 in summer).
- For every registered source, the runner checks `collect`, `store` and `process` permissions independently.
- Sources without all required permissions receive `skipped_no_permission`; even a source with permission receives `skipped_no_data` until a reviewed adapter is explicitly configured.
- No adapter is called in this phase. No prices are fetched, no bar rows are written, and no session is published.
- Per-source outcomes append to `data/market-data/update-runs/YYYY-MM.jsonl`; the latest dashboard snapshot is `data/reference/update-status.json`.
- A repeated identical run is idempotent. Distinct GitHub run IDs remain separate audit records.

## Operational boundary

The workflow needs repository Actions permission to write contents. Scheduled workflows run from the repository default branch, so this workflow becomes operational only after the PR is reviewed and merged. It is deliberately a ledger-only schedule until a free provider with written collection, storage and processing rights, adequate EGX coverage and a reviewed adapter exists.
