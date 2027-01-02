# Delivery Roadmap

Status labels: DONE = implemented and verified in this repository; IN PROGRESS = being built; NOT STARTED = not yet implemented.

| Stage | Scope | Status | Acceptance gate |
|---|---|---|---|
| 0 | New repository, independent UI shell, snapshot import and provenance | DONE | Build loads without fabricated market values; legacy repo unchanged |
| 1A | Structural snapshot contract and CI validation | DONE | Required objects, unique tickers, row widths and explicit freshness fields validated |
| 1B | Data dictionary, field coverage and ticker cross-check audit | DONE | CI emits field coverage, ticker-universe gaps and timestamp consistency warnings |
| 1C | Canonical ticker master, aliases and source adapters | IN PROGRESS | Instrument identity reconciled against authoritative EGX/provider identifiers |
| 1D | Normalized storage, corporate actions and freshness gates | IN PROGRESS | Raw/normalized separation, immutable archive, adjustment policy and stale-data blocking tested |
| 2 | Screener and fundamental analysis | IN PROGRESS | Every filter traceable to a named field, unit and source; accounting periods comparable |
| 3 | Technical indicators, levels and chart research | IN PROGRESS | Recomputed outputs match documented formulas and validated bars; source rights, same-session parity and independent validation remain open |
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
- Added a rights-gated immutable market-session archive writer: it retains original source bytes and normalized session batches separately, verifies SHA-256 integrity, makes exact replays idempotent, and links changed source payloads through explicit supersession records. Synthetic CI tests cover permission evidence, session confirmation, replay, versioning and tamper detection. This writer is not yet connected to a live provider, scheduled collector, durable production storage service or UI; no market prices are being ingested by it.
- Added a concrete source-refresh-to-archive handoff that independently reruns normalized batch and temporal identity validation, the production source-rights/admission gate, and full point-in-time instrument-universe coverage before archive writes. The orchestrator now constructs this handoff internally; caller-supplied callbacks cannot claim admission. Synthetic CI tests prove incomplete evidence and invalid batches are blocked. This remains a gated integration foundation: no licensed live provider adapter, scheduled price ingestion, production storage service or UI feed is connected, and no market prices are being ingested.
- Added an explainable fundamental diagnostic engine over rights-admitted normalized financial metrics: profitability, liquidity, leverage, cash conversion and earnings-quality warnings; missing evidence reduces coverage and is never treated as zero. The integrated research wrapper reuses the technical engine and keeps quality, opportunity, risk and confidence separate. Opportunity remains unavailable until fair value and a matched-date rights-approved price exist. Synthetic tests run outside the historical market-data rights gate; actual financial/market observations remain withheld until their respective permissions and quality gates pass.

## Next implementation priorities
1. Reconcile the conservative source ticker master against publicly available authoritative EGX/issuer identifiers; do not purchase provider data.
2. Complete normalized instrument, session, quote, corporate-action and fundamental record contracts, then connect the archive writer to the admitted-batch orchestration path.
3. Add permitted free-source adapters that preserve immutable raw payloads and complete provenance.
4. Add explicit freshness, coverage, rights and data-quality gates before any field enters a screener or signal.
5. Recompute financial and technical outputs only after source, period, unit and formula verification.
6. Build independent datasets and walk-forward models for fast (1–5 sessions), short (1–4 weeks), medium (1–3 months), extended (3–6 months) and long (over 6 months) horizons; expose forecasts only after positive expected gross price return and calibration gates pass. Report transaction costs and net expectancy separately.
7. Implement the capability tracks in `docs/PRODUCT_CAPABILITY_BLUEPRINT.md` in dependency order, prioritizing data integrity and testability over UI breadth.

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

## Earnings-quality research increment — 2026-12-29

- Added a deterministic, descriptive review generated from the audited financial-metrics index.
- The report preserves issuer, period, reporting basis, source URLs, quality flags, operating-cash-to-net-profit observations and free-cash-flow availability.
- Material non-recurring gains, fair-value revaluation gains, non-controlling-interest basis, acquisition/consolidation changes and limited comparability are surfaced as observations, not scores or fraud conclusions.
- CI tests and publishes `egx-earnings-quality-review`; the Control Center receives the report as a separate fail-closed gate and dependency for earnings-quality capability.
- Current source index contains four audited issuers for FY2025 only; this is not full-EGX or multi-period coverage. No arbitrary thresholds, rankings or inferred capex are introduced.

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
- Next acceptance gate under the no-subscription policy: validate publicly available free sources and their permitted uses, document coverage and limitations, then implement only the compliant adapters. Paid EGID/ICE feeds remain out of scope unless the user explicitly changes the policy.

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


## Expanded advanced-platform scope — 2026-12-29

The detailed capability blueprint is maintained in `docs/PRODUCT_CAPABILITY_BLUEPRINT.md`. These capabilities are approved product scope, not claims that every module is already implemented.

### Additional delivery tracks

| Track | Scope | Initial status | Acceptance gate |
|---|---|---|---|
| 9 | Financial statement intelligence and issuer fundamentals | IN PROGRESS (partial foundation only) | Period-aware statements, reconciled units/currency, ratios with source lineage, quality flags and peer comparisons |
| 10 | Advanced technical and market-behaviour research | NOT STARTED (beyond existing research components) | Reproducible indicators, levels, volume/liquidity, relative strength, regime-aware patterns and false-breakout tests |
| 11 | Calibrated multi-horizon forecasting | NOT STARTED | Point-in-time features, independent chronological holdouts, calibrated probabilities, uncertainty intervals and positive-expectancy evidence |
| 12 | Portfolio construction and risk intelligence | NOT STARTED | Long-only sizing, concentration/correlation, drawdown, stress scenarios and independently tested exits |
| 13 | Disclosure/news intelligence and claim verification | IN PROGRESS (news desk foundation only) | Source-linked claims, issuer/ticker mapping, event classification, conflict handling and auditable impact studies |
| 14 | Opportunity radar and market/sector regime monitor | NOT STARTED | Explainable ranking, breadth, liquidity, sector leadership and explicit unavailable/blocked states |
| 15 | Macro, ownership and governance context | NOT STARTED | Public-source calendar and issuer ownership/board records with effective dates and provenance |
| 16 | Research survivorship and historical integrity | IN PROGRESS (partial safeguards exist) | Delisted/suspended universe, point-in-time membership, inactive regimes and survivorship/leakage tests |
| 17 | Platform reliability, security and observability | NOT STARTED | Reproducible scheduled jobs, monitoring, backups/restore drills, secrets hygiene, rollback and alert tests |
| 18 | Research UX, explanations and reporting | IN PROGRESS (initial UI only) | Source-aware company pages, screener, watchlists, comparison, reports and transparent model explanations |

### Free-data and no-subscription policy

- No paid subscriptions, paid APIs, market-data feeds, commercial data packages, paid trials, or payment methods may be initiated for this project.
- Use only publicly accessible sources whose terms permit the specific collection, processing, storage and display use. Public accessibility alone is not permission for automated extraction or redistribution.
- Official EGX disclosures, issuer-hosted filings and public government/statistical releases are preferred where available and permitted.
- Record source URL, publisher, publication/retrieval timestamps, session/effective date, document checksum, rights/terms assessment and confidence.
- If a complete daily price series is not lawfully available for free, report the exact coverage gap. Do not scrape around access controls, infer missing prices, substitute unsourced media values, or mark the market refresh complete.
- Keep the ingestion interfaces provider-neutral so a future lawful source can be added only if the user explicitly changes the no-paid-data rule. Do not solicit or purchase it now.

### Cross-cutting requirements

1. **Delisted, suspended and inactive securities:** preserve historical membership and lifecycle states to reduce survivorship bias; do not treat inactive-market regimes as ordinary trading.
2. **Investor-flow context:** use investor-category activity only when a public, permitted, sufficiently granular source exists; label it as market context, not proof of accumulation/distribution.
3. **Macro calendar:** maintain public-source policy-rate, inflation, FX and other macro events with release timestamps, revisions and sector-exposure mapping.
4. **Ownership and governance:** track publicly disclosed major ownership, board/management changes and corporate governance events with effective dates and original filings.
5. **Decision explainability:** every score, forecast, alert or research signal must expose its evidence, data freshness, assumptions, counter-evidence, invalidation conditions and model version.

### Global release gates

- No output may imply a BUY/SELL recommendation or execution readiness solely from a technical score, news sentiment, or model probability.
- No production forecast until point-in-time data, corporate-action treatment, calibration, chronological holdout and robustness gates pass.
- Long-only research only; no short selling, leverage, broker execution or autonomous order placement.
- Missing, stale, conflicting, unlicensed or unverified data must fail closed for dependent calculations while remaining visible in coverage/audit views.
- Synthetic data may test code contracts only and must never be presented as EGX performance evidence.
- Every feature needs an input/output contract, provenance, timestamp semantics, missing-data behavior, regression tests, and a visible limitation statement.
- These tracks are additive and must not silently change existing engine contracts or mutate immutable raw snapshots.


### Additional advanced intelligence tracks (2026-12-29)

The blueprint now also includes:
- Liquidity and tradability intelligence; market microstructure and auction regimes.
- Total-return accounting with verified corporate actions.
- Earnings quality, accounting red flags and valuation ranges.
- Event studies with confounder/multiple-testing controls.
- Evidence-backed cross-company/sector transmission maps.
- Anomaly and data-integrity surveillance.
- Scenario simulation and stress laboratory.
- Immutable research decision ledger and model drift/health monitoring.
- Personal research workspace and the supervisory EGX Intelligence Control Center.

These are approved scope only, not implemented features. Follow the dependency order in the blueprint and do not duplicate existing engines. The control center must suppress downstream outputs when source quality, liquidity, corporate-action completeness, model health or risk gates fail.


## EGX Intelligence Control Center — first implementation slice

- Added `scripts/build-control-center.mjs` as a deterministic, read-only supervisory aggregator over the central research bundle, corporate-action audit, full-universe market-data quality report, price-discontinuity ledger, financial-metrics index and news-feed contract.
- Added contract tests proving missing evidence remains `unknown`, unresolved corporate actions and price discontinuities remain blocked/review-required, an unconnected news feed is unavailable (not interpreted as no news), and forecast/portfolio outputs cannot self-authorize production.
- CI now emits a run-stamped Control Center JSON artifact alongside the central research bundle.
- This is an initial machine-readable control plane, not a live UI, scheduler monitor or complete dependency graph. It does not claim source freshness from report generation time. Source-level freshness, per-instrument dependency propagation, model drift, valuation, liquidity and personal workspace gates remain future work.


### Control Center dependency propagation update

The initial health report now exposes an explicit capability dependency graph for price history, total return, technical research, earnings quality, valuation, event studies, forecasting, portfolio risk, news publication, macro/ownership, research decisions and the personal workspace. Missing source-rights, source-freshness, liquidity, microstructure, model-health, valuation and governance evidence is reported as `unknown`; the personal workspace is `not_started`. Downstream capability status is derived from its upstream gates and cannot silently turn an unknown or blocked dependency green.
