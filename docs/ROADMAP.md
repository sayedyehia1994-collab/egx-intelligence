# Delivery Roadmap

Status labels: DONE = implemented and verified in this repository; IN PROGRESS = being built; NOT STARTED = not yet implemented.

| Stage | Scope | Status | Acceptance gate |
|---|---|---|---|
| 0 | New repository, independent UI shell, snapshot import and provenance | DONE | Build loads without fabricated market values; legacy repo unchanged |
| 1A | Structural snapshot contract and CI validation | DONE | Required objects, unique tickers, row widths and explicit freshness fields validated |
| 1B | Data dictionary, field coverage and ticker cross-check audit | DONE | CI emits field coverage, ticker-universe gaps and timestamp consistency warnings |
| 1C | Canonical ticker master, aliases and source adapters | IN PROGRESS | Instrument identity reconciled against authoritative EGX/provider identifiers |
| 1D | Normalized storage, corporate actions and freshness gates | NOT STARTED | Raw/normalized separation, adjustment policy and stale-data blocking tested |
| 2 | Screener and fundamental analysis | IN PROGRESS | Every filter traceable to a named field, unit and source; accounting periods comparable |
| 3 | Technical indicators, levels and chart research | NOT STARTED | Recomputed outputs match documented formulas and validated bars |
| 4 | Multi-horizon profit-first forecasting | NOT STARTED | Independent fast/short/medium/extended/long models; walk-forward, calibration and positive expected gross price-return gates |
| 5 | Portfolio, risk, exits and alerts | NOT STARTED | Position sizing, drawdown and exit logic tested independently |
| 6 | Backtesting and robustness | IN PROGRESS | Point-in-time signals, next-session entry, corporate-action-aware prices, walk-forward splits, conservative target/stop handling and reproducible price-only metrics |
| 7 | Production automation, monitoring and deployment | NOT STARTED | CI green, freshness alarms, rollback and reproducible builds |
| 8 | Daily EGX news desk and original video-news studio | IN PROGRESS | Source-linked news, verified facts, ticker mapping, original branded scripts/videos, rights-safe media handling and tested publication workflow |

## Completed in this engineering increment
- Added an initial 299-record source ticker master generated from the imported screener snapshot. All records remain explicitly unverified; canonical IDs and aliases are intentionally blank until authoritative reconciliation.
- Added a deterministic ticker-master builder and CI contract test for universe parity, uniqueness and non-inferred identity fields.
- Added a field-level data dictionary for the imported snapshot.
- Added a CI data audit for row shape, duplicate/missing tickers, numeric-field type validity, cross-file ticker coverage and session-date consistency.
- Kept all imported legacy snapshot files unchanged.
- Audit warnings are reported separately from contract failures; historical date differences are not silently rewritten.

## Next implementation priorities
1. Reconcile the conservative source ticker master against authoritative EGX/provider identifiers.
2. Define normalized instrument, session, quote and fundamental record contracts.
3. Add source adapters that preserve raw payloads and provenance.
4. Add explicit freshness gates before data can enter any screener or signal.
5. Recompute financial and technical outputs only after source and formula verification.
6. Build independent datasets and walk-forward models for fast (1–5 sessions), short (1–4 weeks), medium (1–3 months), extended (3–6 months) and long (over 6 months) horizons; expose forecasts only after positive expected gross price return and calibration gates pass. Report transaction costs and net expectancy separately.

## Stage 8 — Daily EGX news desk and original video-news studio

This is an approved product-design requirement, not an implemented feature yet.

### News desk
- Provide a dedicated **News / نشرة البورصة المصرية** section with a daily market roundup, company disclosures, material corporate events, unusual price/volume activity and relevant sector developments.
- Map every eligible item to verified EGX ticker(s) and surface it both in the general news feed and the relevant instrument's page.
- Keep the original source, source URL, publication time, retrieval time and any available official filing reference attached to each item.
- Distinguish confirmed facts, third-party commentary, platform analysis and forward-looking interpretation. A commentator's opinion must never be represented as a verified fact or an automatic trading signal.
- Prioritize official exchange/company disclosures and validated market data for factual claims; third-party websites, social posts and videos are discovery/context sources that require independent verification.

### Original video-news studio
- Accept accessible source URLs or user-provided media for editorial review. Do not assume every Facebook/video URL can be fetched, downloaded, transcribed or embedded; respect platform access controls and available APIs.
- Transcribe or review source material when technically accessible, extract mentioned tickers, claims, dates and numeric statements, and verify factual claims against authoritative disclosures and market data.
- Generate an original editorial script and a new EGX Intelligence-branded production: Arabic narration, platform identity, charts/visuals and a clear source/attribution panel.
- Do not simply download, rebrand, reproduce or imitate a third party's video, voice, distinctive presentation or protected creative expression. Use third-party material only where embedding, quotation, licensing or other applicable rights permit it; otherwise create original narration and visuals from independently verified facts.
- Label the output as **EGX Intelligence original production**, include its publication date and sources, and clearly separate reported facts from the platform's analysis and scenarios.
- Publish the video in the news desk and link it to every relevant ticker page. Retain the underlying source records and editorial verification trail.

### Stage 8 acceptance tests
- New eligible items can be ingested without fabricating unavailable posts or market facts.
- Ticker extraction and mapping are tested, including ambiguous company names and multi-stock stories.
- Every factual number and material claim in a published item can be traced to a source and timestamp.
- Unverified or conflicting claims are flagged or withheld, not silently promoted as facts.
- Video playback, original-production labeling, source attribution and ticker-page linking work end to end.
- Publication remains blocked when media rights/access or factual verification requirements are not satisfied.

## Definition of done
A feature is not done merely because it appears on screen. It must have a documented input contract, a source and timestamp, missing-value handling, tests, and a visible explanation of its limitations.

## Parallel delivery workstreams
- Preserve existing pages and data; new modules are additive and independently testable.
- Data foundation: canonical instrument identity, source provenance, freshness and corporate-action policy.
- Historical engine: OHLCV contracts, point-in-time signal records, next-session execution, conservative intrabar target/stop resolution and walk-forward evaluation.
- Decision quality: horizon-specific probability, expected gross price return, target-hit rate, stop-first risk, sample size and confidence/calibration.
- Product experience: screener, fundamentals, technicals, probability, opportunity radar, performance ledger, news desk and editorial studio.
- News workflow: source capture, claim verification, ticker mapping, original script/video production and rights-aware publication.
- Integrate only through documented data contracts; one workstream must not silently change another's inputs or outputs.

## Profit-first decision policy update
- The product is not constrained to a 2–5 session holding period or a fixed +2%/+3% objective.
- Rank opportunities by evidence for positive expected **gross price return** and risk across independent time horizons.
- Report price return as `(exit price - entry price) / entry price × 100`.
- Do not deduct brokerage commissions, platform fees or other service charges from the stock-return metric. Do not label this metric net profit.
- Keep positive-return probability, expected gross price return, target-hit rate, stop-first risk, technical setup score and data confidence separate.
- A verified ticker and a high technical score are not sufficient for BUY; a validated horizon-specific model with positive expected gross price return is mandatory.
- Until validated historical datasets and models exist, the radar must label forecasts unavailable and keep execution eligibility closed.

## Historical engine implementation note
- Added a deterministic evaluation core that enters at the next session open after a signal and evaluates target/stop/time exits.
- If target and stop are both touched in the same OHLC bar, the conservative assumption is stop-first.
- Reject malformed OHLC bars, missing signal indices and duplicate same-ticker/same-session events; gap exits use the actual next-session open.
- Metrics are gross price-only and exclude brokerage/platform fees; no live success rate is published without a verified historical dataset and point-in-time signal log.
- The engine contract test uses synthetic fixtures solely to verify code behavior, not to claim EGX strategy performance.


## Historical data discovery — 2026-12-26
- Located a legacy daily chart store with 1,938 indexed EGX sessions (2019-01-02 to 2026-12-24) and 264 ticker symbols. The raw store remains in the legacy repository; no historical bars were copied into the active repository.
- Completed an exploratory real-data run on ten symbols (17,328 bars). The initial fixed trend/near-high baseline produced negative average gross price returns across the tested 2%/3% targets and 2–5 ticker-bar horizons. See `docs/HISTORICAL_BACKTEST_LAB.md`.
- Added an explicit next-session-close execution mode because the legacy open field is a previous-close proxy, not an actual auction open. This mode does not claim to model opening gaps.
- Full-universe measurement is still pending. Production results remain `not_measured` until data rights, corporate-action basis, point-in-time universe/signal reconstruction and walk-forward robustness are verified.

## Market-data foundation — 2026-12-26
- Added a source registry that prioritizes EGID as the primary-source candidate and ICE as an independent institutional cross-check. Both remain `evaluation_required`; no API credentials, commercial display rights or vendor coverage are assumed.
- Added a fail-closed normalized market-batch validator. It requires provenance, retrieval/session dates, currency, adjustment basis, approved display licensing, canonical instrument IDs and chronologically valid OHLCV bars.
- Stale sessions, malformed OHLCV, duplicate instruments, missing IDs and unapproved licensing block admission. The validator is exercised in CI.
- Existing imported snapshots remain unchanged and research-only. No live vendor feed is claimed as connected.
- Next acceptance gate: obtain written EGID/ICE product and redistribution terms, request sample data, compare symbol coverage and corporate-action treatment, then implement the licensed adapter.

## Full-history candidate research correction — 2026-12-26
- The initial strategy candidate run used `ohlc.json`, capped at 250 bars per ticker. Its aggregate date range overstated the per-ticker history; annual trade results were only 2026. That run is superseded for strategy evaluation.
- The research runner now supports the legacy `chart-data-index.json` plus per-ticker `chart-data/*.json` series (up to 1,938 indexed sessions, 264 tickers). The full-history run is still exploratory: its open field is a previous-close proxy and the source's adjustment/licensing basis is not independently certified.
- Candidate reporting now separates development (2019–2023) from chronological holdout (2024–2026), reports annual performance and actual per-ticker bar coverage, and avoids presenting event-sequence drawdown as portfolio drawdown.
- No candidate is promoted to production. The first full-history aggregate run remains negative on average across all three candidates; further work must focus on data verification and testing new hypotheses without optimizing on the holdout.


## Per-ticker historical data quality gate — 2026-12-26
- Added a full-history audit of each ticker's chart-data series: valid OHLCV shape, index order, stale-session age, skipped market sessions, close-to-close jumps and intraday range anomalies. The historical open proxy is deliberately not treated as an executable open.
- The Pages deployment rebuilds `data/reference/market-data-quality.json` from the legacy historical repository on every deployment, so the published decision radar consumes the generated per-ticker audit rather than a manually copied stale report.
- The decision engine now blocks entry eligibility when the ticker audit is missing or blocked, and also blocks all production entry while the corporate-action adjustment basis remains unverified. Technical cleanliness alone is not enough to open the trade gate.
- Added a dedicated **Historical Data Quality / جودة البيانات التاريخية** page showing blocked tickers, historical anomaly cases, last-trade freshness, recent gaps, extreme close moves and intraday ranges. The screener remains intact; quality status and reasons are surfaced rather than silently removing securities.
- The audit preserves the stock in the screener and reports its quality status and reasons; it does not delete or hide securities.
- The audit is research-only and cannot certify corporate actions, licensing, point-in-time universe coverage or model performance. A clean technical series is labelled as such but remains review-only until those separate foundations are verified.


## Historical anomaly quarantine and event-aware backtest sensitivity — 2026-12-26
- Investigated two extreme observations directly in the full daily chart series. SUCE has a 2026-09-09 +608.16% close after a long trading gap; its market announcement states that from 2026-09-08 it was moved to the automated order-acceptance system for unlisted securities for three months. This is a different trading regime and must not be mixed into ordinary continuous-trading tests without separate validation.
- WATP has a 2026-11-30 close jump from EGP 24.15 to EGP 180 (+645.34%), with a high of EGP 250 and low of EGP 24.16, followed by a close of EGP 71.11 on 2026-12-02 and EGP 40 on 2026-12-14. No official corporate-action explanation was confirmed in this review; this remains an confirmed extreme-volatility event, not a declared data error.
- Added `data/reference/research-exclusion-events.json` with the ticker/date windows, classifications, evidence URLs, and uncertainty notes.
- Portfolio simulation now emits an additional `excludeFlaggedEventWindows` sensitivity variant. It excludes a simulated trade if any bar in its entry-to-exit path overlaps a flagged event window. Original raw data is preserved and the baseline result is not overwritten.
- This is a research quarantine, not an official adjusted-price series. It does not certify corporate actions or justify production trading.


## Free-first market-data source evaluation — 2026-12-29
- Added `data/reference/free-market-data-sources.json` with official, secondary, diagnostic and blocked source classes, plus explicit automation/storage/display-rights gates.
- Added `docs/FREE_EGX_DATA_SOURCE_STRATEGY.md` describing the free acquisition sequence, price coverage experiment, corporate-action evidence chain and non-goals.
- Added `scripts/test-free-source-registry.mjs` and a dedicated GitHub Actions workflow to reject duplicate/incomplete source records and accidental promotion of unverified rights.
- This is source-policy and registry implementation only. No live price collector, free API connection, event scraper, credentials, redistribution rights or production freshness state is enabled.


## Free-source validation and corporate-event admission — 2026-12-29
- Added offline two-source daily OHLCV snapshot comparator; raw/unadjusted series only, same-session matching, explicit instrument/bar coverage gaps and field-level discrepancy output.
- Added corporate-event lifecycle validator requiring primary-source evidence, document hash, canonical instrument mapping and reviewer evidence before admission.
- Added staged capital-increase milestones so regulatory approval, subscription, allocation, capital registration and new-share listing cannot be conflated.
- Added CI tests for source registry policy, comparison harness and corporate-event lifecycle. Current PR checks are pending/completing; no live provider credentials or real market snapshots are present.
- EGX0 automation is blocked by its published no-scraping/no-republication terms. DataCedar remains a free-tier research candidate only; actual coverage and storage/display rights are unverified.


## Free-first market data adapter and evidence validation — 2026-12-29
- Added a DataCedar v3 daily-bars adapter scaffold with server-side key requirement, explicit rights-approval gate, three-symbol batching, raw-price requests, cursor pagination, one-request-per-second enforcement across all batches, 429 retry handling and response metadata retention.
- Added mocked adapter fixtures to CI. No live request or real API key was used; adapter execution remains blocked until storage/display rights are documented and approved.
- Corrected EGX0 source classification: its published terms prohibit automated scraping and data-file republication; manual personal reference only.
- Hardened corporate-event admission: strict timezone-aware timestamps, valid HTTPS source URL, canonical EGX instrument ID, SHA-256 source document hash, reviewer evidence and valid calendar dates for capital-action milestones.
- DataCedar's free one-year daily window is insufficient to reconstruct the platform's 2019–2026 historical gap; it can only support recent-session coverage checks after approval and key provisioning.

- Tightened event validator after review: impossible calendar dates, timezone-less review timestamps, non-SHA256 evidence identifiers and non-canonical EGX instrument IDs are rejected; CI fixture covers each failure mode.

- DataCedar adapter now retains each raw response body as received with a SHA-256 checksum and provider page metadata; CI also syntax-checks the adapter, event validator and snapshot comparator.

- Reviewed DataCedar Terms of Service (2026-12-23): internal research query rights only; archive-scale mirroring and raw-data redistribution are prohibited. Re-scoped the adapter to at most 9 symbols and 90 days per run, with explicit internal-research-only gates; it is not a platform ingestion/display source.

- Added EGX MCP as an unofficial, bounded research/discovery candidate only; provider terms state EGX has not authorized redistribution and prohibit bulk copying/resale. It is not a platform feed.

- Added `docs/EGX_OFFICIAL_DATA_ACCESS_CHECKLIST.md`: an unsent Arabic request template and explicit checklist covering free/non-commercial API access, delayed-display rules, archival storage, derived analytics, disclosures and corporate-action lifecycle coverage. This is preparation only; no request has been sent.
