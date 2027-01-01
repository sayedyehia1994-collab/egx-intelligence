# GitHub EGX project reuse assessment

**Assessment date:** 2027-01-01  
**Target:** EGX Intelligence  
**Scope:** Reusable engineering patterns only. This assessment does not admit any third-party market-data source, grant data rights, copy third-party code, connect providers, or change production behavior.

## Executive decision

Use the inspected repositories as architecture references, not as market-data feeds. EGX Intelligence already has stricter source-rights, evidence, instrument-identity, session-coverage and immutable-admission controls than the inspected projects document. The useful contribution is to compare their operational patterns against the existing design and identify only non-duplicative improvements.

No third-party source is approved by this document. No live prices, credentials, API calls, scraping, provider adapter, deployment, or publication are introduced.

## Repositories inspected

### 1. `labib2002/investor-egx`
Repository: https://github.com/labib2002/investor-egx

Inspected README, `investor_egx/pipeline.py`, `investor_egx/sources/source_matrix.py`, and `sql/schema_sqlite.sql`.

Useful engineering patterns:
- Separate pipeline phases for instrument discovery, daily prices, intraday, fundamentals and technicals.
- A run ledger with phase, start/end time, status and details.
- Composite keys and re-runnable upserts to make repeated ingestion idempotent.
- Separate source adapters and a central orchestrator.

Do not adopt:
- Yahoo/yfinance and TradingView collectors as approved EGX archive inputs.
- Investing.com/investiny fallback: the README itself marks the source dead (HTTP 403).
- The claimed intraday route: the README explicitly says Yahoo returns roughly one bar per day for EGX even for intraday intervals.
- Silent exception swallowing and empty-result success semantics. The README acknowledges no tests and that failed sources can look like empty markets.
- The mutable daily-price table as a replacement for EGX Intelligence's immutable, evidence-backed archive.

Transfer decision: preserve the *phase/run-audit/idempotency concepts* only. In this project, idempotency must never overwrite an admitted historical observation or erase correction lineage; it must operate within the existing immutable candidate/admission workflow.

### 2. `ahmed-essawy/egx-mcp`
Repository: https://github.com/ahmed-essawy/egx-mcp

Inspected README plus indexed `specs/001-egx-mcp-server/research.md`, `spec.md`, `tasks.md`, and the end-of-day job contract tests.

Useful engineering patterns:
- Distinct intraday snapshot and post-session EOD jobs.
- Explicit job state, stale-data labels, source-switch and job-failure notices.
- Backfill validation before import, bounded multi-day backfill, and a visible loading state.
- Source discrepancy records rather than silently choosing one quote.
- Corporate-action lifecycle states, queued adjustments, explicit ratio review, reversible application, and tests for concurrency/backfill interleaving.
- Contract tests for holidays, empty snapshots, missing OHLC fields, source fallback failure, and duplicate EOD execution.

Critical limitation:
- The README explicitly states that permission from EGX or EGID to share the data has not been obtained. Its source table describes unofficial/delayed inputs. The repository is therefore not an approved source or a precedent for data ingestion rights.

Transfer decision: reuse the *operational state-machine and test-case ideas* as design references only. Do not connect to its service, copy its data, or adopt its provider configuration. Map the patterns onto EGX Intelligence's existing session ledger, source-permission registry, immutable archive and corporate-event evidence gates rather than creating a parallel data authority.

### 3. `MoohamedElsayed/EGX-Insight-Platform`
Repository: https://github.com/MoohamedElsayed/EGX-Insight-Platform

Inspected README and its documented system architecture.

Useful engineering patterns:
- Separation of extraction, transformation, loading and presentation.
- Scheduled post-market workflow as a distinct operational concern.
- Database-backed analytics instead of recomputing all indicators in the UI.
- Explicit separation between data processing and interactive chart presentation.

Do not adopt:
- Its yfinance / web-scraping collector as a permitted source.
- Any claim of full-universe or institutional-grade quality without independent coverage, provenance and validation evidence.
- Its architecture as proof that a scheduled workflow can lawfully or reliably collect EGX market data.

Transfer decision: retain the ETL separation and scheduled-job observability concepts. Do not copy collectors or assume its source coverage.

### 4. `Patrickboules/EGX-MCP`
Repository: https://github.com/Patrickboules/EGX-MCP

Inspected README.

Useful engineering patterns:
- Keep the MCP/tool interface thin and separate from domain logic.
- Expose named operations for price history, intraday readings, movers and the instrument directory.

Limitations:
- It depends on `egxpy` for market data; the README does not establish upstream data lineage, full-universe completeness, or rights to retain/reprocess the data.
- An MIT code licence (as stated in its README) would cover the repository's code, not the upstream market data.

Transfer decision: MCP is an optional presentation/integration surface, not an ingestion strategy. No provider or data dependency is adopted.

## Pattern-to-platform mapping

| Pattern observed | Existing EGX Intelligence control | Decision |
|---|---|---|
| Phase-isolated collection | Source refresh orchestrator and provider registry | Keep the existing orchestrator; no second pipeline |
| Run-level audit records | Daily session/update ledger and source run evidence | Reuse the idea only where it fills a concrete audit gap |
| Idempotent persistence | Immutable archive and duplicate/conflict validation | Never use mutable upsert to replace admitted observations |
| Intraday snapshot then EOD close | Session calendar and daily session ledger | Keep as a future operating contract; adapter remains disabled until rights and real-session test pass |
| Source fallback and discrepancy records | Multi-source evaluation and source-specific permission registry | Compare candidates; do not automatically fall back across incompatible rights or data semantics |
| Backfill validation and loading state | Historical admission, identity, coverage and evidence gates | Require per-symbol/per-session reconciliation before admission |
| Corporate-action queue and reversible application | Corporate-event evidence and adjustment controls | Preserve event evidence and review gates; no unverified price adjustment |
| Stale/failure notices | Refresh outcome and explicit not-configured/failed/stale states | Ensure failures never masquerade as zero rows or successful empty sessions |
| ETL separation | Existing analysis engines and data contracts | Keep transformation downstream of admitted canonical data |

## Concrete engineering follow-ups

1. Add or retain a source-run outcome contract that distinguishes at least: `not_configured`, `blocked_by_rights`, `not_a_trading_session`, `provider_failed`, `provider_empty`, `partial_coverage`, `candidate_received`, and `admitted`. Do not collapse these into a generic success/empty result.
2. Ensure every EOD run is keyed to one confirmed Cairo-local trading session and is idempotent by provider + session + instrument + observation identity, while preserving every raw candidate and correction.
3. Use a per-instrument/per-session coverage denominator. A missing bar is not evidence of no trade, suspension, halt, or non-listing.
4. Keep source fallback conditional on the permission registry and compatible field semantics. A fallback source cannot silently inherit another provider's rights or quality status.
5. Keep corporate-action application behind evidence, identity, effective-session and review checks; preserve reversibility and audit history.
6. Add operational contract tests for duplicate runs, holiday/no-session days, provider empty responses, partial coverage, fallback failure, stale data, correction arrival, and backfill/EOD interleaving.

These are acceptance criteria for future work, not claims that a provider or unattended price feed is currently working.

## Source and licensing boundary

- Repository code availability and repository code licences are separate from market-data rights.
- A code licence does not license Yahoo, TradingView, Mubasher, EGX, EGID or any other upstream data.
- Do not copy source adapters or scrape endpoints from these projects into EGX Intelligence unless the code licence is verified and the exact upstream data use is separately permitted.
- No external service was queried or connected as part of this assessment.

## Final disposition

**Accepted as engineering references:** run auditing, phase isolation, EOD orchestration patterns, explicit stale/failure states, discrepancy handling, bounded backfill, and corporate-action state-machine test ideas.

**Not accepted:** third-party price feeds, scraping techniques, Yahoo/TradingView/Investing.com/egxpy data dependencies, or any claim of historical/full-market OHLCV coverage.

**Production status unchanged:** no approved source adapter, no new market-data permission, no new price rows, no merge to `main`, and no deployment.


## Supplementary repository review — 2027-01-01

This follow-up expands the search to additional EGX-focused repositories and checks their actual README, licence file where present, and implementation/dependency clues. It does not change the source-rights decision above.

### 5. `7ashraf/borsa`
Repository: https://github.com/7ashraf/borsa

Verified:
- Repository code has an MIT licence.
- README explicitly says the software is not a market-data licence and leaves provider terms, permitted use and redistribution to the operator.
- Providers are Alpha Vantage, Finnhub and optional unofficial Yahoo Finance/yfinance.
- Its documented API is primarily quote/catalog/batch quote endpoints; the README does not establish a complete historical OHLCV archive feed.

Decision:
- **Code pattern accepted**, subject to MIT notice preservation.
- **Not approved as an archive feed.** Finnhub's published free plan is personal-use only; its enterprise tier is where the pricing page expressly states commercial use and redistribution rights. Alpha Vantage's terms describe the standard grant as personal/non-commercial unless otherwise agreed in writing. Neither provider is therefore admitted for the platform archive under the current free-only/no-paid-data constraint.
- Yahoo remains excluded. No source coverage, storage or redistribution rights are established by borsa's code licence.

### 6. `mmabas77/egxpy`
Repository: https://github.com/mmabas77/egxpy

Verified:
- The repository contains an MIT licence for its code.
- `requirements.txt` and `setup.py` depend on `tvDatafeed` from `rongardF/tvdatafeed`; the setup metadata also points to a separate upstream repository under `omar-Abouyoussef/egxpy`.
- The README describes a downloader for daily/weekly/monthly/intraday historical EGX data, but does not document an independent licensed data source or grant rights to store/re-distribute the resulting TradingView-derived data.

Decision:
- **Not approved as a price-data feed.** The MIT licence covers the repository code, not TradingView's upstream market data. Do not use the TradingView dependency to populate the platform archive.
- Potentially useful only as a lightweight reference for a downloadable-data UI; no collector is adopted.

### 7. `essamanalyst/egx-data`
Repository: https://github.com/essamanalyst/egx-data

Verified:
- Repository code has an MIT licence.
- README says historical data is fetched from Yahoo Finance on demand through a browser-side application and is not stored by that project.
- The implementation uses Yahoo Finance and a CORS proxy.

Decision:
- **Not approved as a feed or historical dataset.** It does not provide a stored archive to import, and Yahoo data rights do not follow from the project's MIT code licence. Do not copy its Yahoo/CORS collection method into our ingestion service.

### 8. `enmohsen20111975/scraper-test`
Repository: https://github.com/enmohsen20111975/scraper-test

Verified:
- README describes scraping Investing.com pages and internal JSON endpoints, including Playwright/WebBridge browser automation and Cloudflare-bypass language.
- README claims multi-year OHLCV CSV export and SQLite persistence.
- A repository `LICENSE` file was not found in the inspected default-branch path; README's statement "MIT" is not a substitute for a verified licence text.
- The project itself records failed/no-data cases and rate-limit/403 handling.

Decision:
- **Rejected for ingestion.** No verified code licence; scraping and anti-bot circumvention are not acceptable substitutes for permission; no rights to retain or redistribute Investing.com data are established. Do not run this scraper or import its generated CSV/database.

### 9. `mekaweey/egx-data`
Repository: https://github.com/mekaweey/egx-data

Verified:
- README describes a large EGX dataset assembled from a TradingView account, Yahoo cross-checks/FX fallback, FRED macro data and Mubasher material.
- It reports extensive daily and corporate-action files, but the inspected repository path did not expose a licence file.
- The README's data provenance does not establish that the repository owner holds rights to transfer, archive, process or redistribute the underlying EGX/TradingView/Yahoo/Mubasher records.

Decision:
- **Do not import or mirror the dataset.** A public repository or release attachment is not proof of data ownership or downstream rights. Do not treat its row counts, claimed coverage or verification notes as independently validated by EGX Intelligence.
- Its documentation may be consulted as a list of potential quality-audit topics only; no data files are admitted.

## Current data-source admission result

After this supplementary review, **zero newly inspected GitHub projects qualify as an approved source of historical EGX OHLCV data for the platform archive**.

The best code reuse candidate remains `borsa` for symbol normalization/provider-adapter structure, while `investor-egx` and `egx-mcp` remain useful for run-ledger, session orchestration, failure-state and corporate-action test patterns. None of these is a lawful data feed by virtue of being open source.

No price data was downloaded, copied, imported or admitted. No API key was used. No third-party scraper was executed. No source permission was inferred. The archive and production state remain unchanged.
