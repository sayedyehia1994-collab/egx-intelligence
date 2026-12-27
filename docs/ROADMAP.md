# Delivery Roadmap

Status labels: DONE = implemented and verified in this repository; IN PROGRESS = being built; NOT STARTED = not yet implemented.

| Stage | Scope | Status | Acceptance gate |
|---|---|---|---|
| 0 | Independent repository, Arabic UI shell, snapshot import and provenance | DONE | Existing app loads; legacy repository remains unchanged |
| 1A | Structural data contracts, field dictionary and CI snapshot audits | DONE | Snapshot structure, coverage and ticker consistency are tested |
| 1B | Canonical ticker identity and source governance | IN PROGRESS | Identity, source rights, corporate-action basis and historical universe are reconciled |
| 1C | Normalized storage, freshness and corporate-action gates | IN PROGRESS | Raw/normalized separation, stale-data blocking and adjustment policy are tested |
| 2A | Technical analysis engine and technical UI | IN PROGRESS | Every displayed indicator/level has a documented formula, deterministic calculation, parity tests and visible quality/as-of status |
| 2B | Fundamental analysis and accounting coverage | IN PROGRESS | Issuer coverage register, source-backed statements, comparable periods/bases, tested metrics and reconciliation |
| 2C | Unified ticker profile and multi-factor screener | NOT STARTED | Technical, fundamental and data-quality evidence are joined transparently without opaque scoring |
| 3 | Free lawful end-of-day data ingestion and freshness automation | NOT STARTED | Approved free source, immutable capture, idempotent updates, validation and visible failure state |
| 4 | Independent multi-horizon forecasting and robust backtesting | IN PROGRESS — RESEARCH ONLY | Point-in-time data, walk-forward/holdout, calibration and positive expectancy gates |
| 5 | Portfolio, risk, exits and alerts | NOT STARTED | Holdings, exposure, sizing, drawdown, exits and alerts pass deterministic tests |
| 6 | Daily EGX news desk and original video-news studio | IN PROGRESS — DESIGN/FOUNDATION | Source-linked verified claims, ticker mapping, original branded production and rights-safe publication |
| 7 | Product hardening, monitoring and release | NOT STARTED | End-to-end smoke tests, deployment health, rollback and reproducible release |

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


## Product completion reset — 2026-12-27

The delivery order is now explicitly product-first. The immediate goal is to close **technical analysis** and **fundamental analysis** as reproducible, source-traceable modules, then connect them in one ticker workflow. The full execution sequence, current-state inventory, work packages and acceptance gates are maintained in [PROJECT_EXECUTION_PLAN.md](PROJECT_EXECUTION_PLAN.md).

The current technical screens consume imported indicator/signal/level snapshots; this is not yet equivalent to an independently recomputed and fully tested technical engine. The current broad fundamentals snapshot is scanner-derived; source-backed audited statements and reconciliation currently cover only a limited issuer sample. Neither module should be labelled complete until the acceptance gates in the project execution plan pass.

Priority sequence:
1. Technical formula inventory, independent calculations, parity tests and signal/level integration.
2. Fundamental issuer coverage register, source-backed statement expansion, accounting metrics and reconciliation.
3. Unified ticker profile and screener filters using both completed modules.
4. Free lawful end-of-day data ingestion and freshness automation, only after source rights and stability are verified.
5. Independent multi-horizon forecasting, portfolio/risk/alerts, news studio and release hardening.

Avoid fragmented research-only PRs unless they close a concrete correctness, data-governance or product acceptance gate. Preserve the existing application and all useful functionality.
