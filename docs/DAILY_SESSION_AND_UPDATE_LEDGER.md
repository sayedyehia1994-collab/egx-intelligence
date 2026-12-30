# Daily EGX session scheduler and update ledger

## Scope

This phase adds a scheduled, auditable decision run and persistent per-source outcome ledger.
It does **not** add a market-data provider and does not publish a trading session or prices.

## Session calendar

- The scheduler uses the IANA timezone `Africa/Cairo`, so daylight-saving changes are handled by the runtime timezone database.
- Sunday through Thursday are treated as possible EGX trading weekdays; Friday and Saturday are non-session days.
- A weekday is only a candidate outside a reviewed official-calendar coverage window. Inside that window, weekdays are confirmed trading days unless a specifically evidenced closure overrides them.
- The coverage window requires HTTPS evidence hosted on the official EGX domain (`egx.com.eg` or a subdomain), a reviewer, review date, and explicit from/through dates. Confirmed closures and exceptional weekend open days must also cite official EGX-domain evidence.
- Conflicting, incomplete or undocumented calendar evidence fails closed. The current official-calendar coverage is null because no official calendar has yet been admitted.

## Persistent update ledger

- A scheduled GitHub Actions workflow runs after the expected close window (15:00 UTC; 17:00 Cairo in winter and 18:00 in summer).
- For every registered source, the runner checks `collect`, `store` and `process` permissions independently.
- Before making those decisions, it re-reads every retained approval document and recomputes its SHA-256. A missing file, mismatched digest, unsafe path or symlink escape stops the run before any source is classified as eligible. This same byte-level audit is enforced by the Pages publication builder and the standalone permission-gate CLI.
- Sources without all required permissions receive `skipped_no_permission`; even a source with permission receives `skipped_no_data` until a reviewed adapter is explicitly configured.
- No adapter is called in this phase. No prices are fetched, no bar rows are written, and no session is published.
- Per-source outcomes append to `data/market-data/update-runs/YYYY-MM.jsonl`; the latest dashboard snapshot is `data/reference/update-status.json`.
- A repeated identical run is idempotent. Distinct GitHub run IDs remain separate audit records.

## Operational boundary

The workflow needs repository Actions permission to write contents. Scheduled workflows run from the repository default branch, so this workflow becomes operational only after the PR is reviewed and merged. It is deliberately a ledger-only schedule until a free provider with written collection, storage and processing rights, adequate EGX coverage and a reviewed adapter exists.
