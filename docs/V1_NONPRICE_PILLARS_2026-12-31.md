# V1 non-price pillars — 31 December 2026

## Scope of this increment

This workstream intentionally excludes market-price ingestion, quote refresh, OHLCV history, price parity and price-dependent forecasting. It addresses the other user-facing pillars needed for a coherent first release.

## Financial analysis

- Adds a standalone, explainable fundamental diagnostic engine over an already normalized audited/reviewed financial record.
- Keeps financial quality, balance-sheet/cash-conversion risk, confidence and opportunity separate.
- Requires explicit issuer-source collect, store and process approval before any metric is evaluated.
- Requires verified canonical instrument identity, valid EGP reporting currency, reporting period, source URLs and audited/reviewed statement status.
- Missing metrics remain missing. Audited and reviewed statements are labelled distinctly in the UI; reviewed records are never presented as audited. Unclassified warning codes withhold quality and confidence. Recognized warnings reduce the quality score; the known `pro_forma_disclosure_available` flag is informational, not a warning. Quality scores are higher-is-better; risk scores are higher-is-worse.
- Opportunity/valuation remains unavailable. No price or fair-value calculation is introduced.
- The financial page displays the engine output only for records that survive the existing publication allowlist and source-permission gate.

## Company research dossier

- Adds a company-level research page that joins only admitted issuer financial records with reconciliation status, reporting basis, period, units, quality flags, original document links, gated financial diagnostics and published issuer events.
- The dossier is driven by the existing publication allowlist. Financial records, metrics, reconciliation details and original-document links remain masked unless issuer store/process/display permissions are explicitly approved; diagnostic scores separately require collect/store/process. It does not create a new data source, infer canonical identity, fill missing periods or display market prices.
- The financial-analysis page now depends only on the financial-statements publication group; legacy market-snapshot ratios (market capitalization, P/E, EPS and dividend yield) are excluded from this non-price V1 view.
- The issuer source registry is resolved before the audited-data rights gate, and regression tests protect the ordering and prevent a fallback to legacy market-snapshot ratios.
- Existing company/fundamental search and screener-sort controls are wired to application state and covered by regression assertions.

## Issuer events and disclosures

- Adds a dedicated Events & Disclosures page.
- It can read company-event, issuer-event and corporate-action registers only when each exact dataset path is published by the existing Pages publication builder.
- Every event retains its ticker, type, recorded announcement/study date, first relevant session when supplied, source link and evidence state.
- A source link or a legacy verification boolean is not described as byte-verified evidence.
- Corporate-action records are descriptive only; this page does not apply price adjustments or calculate event returns.

## Portfolio and risk

- Adds a dedicated Portfolio & Risk page so the V1 product inventory has a visible, honest destination.
- The page explicitly states that production portfolio management, user-held positions, portfolio-level risk, alerts and order execution are not enabled.
- It does not display simulated or historical performance as a live portfolio result.
- Company-level financial risk diagnostics remain separately gated within the fundamental page.

## News

- RAYL Charts (`https://raylcharts.com/news`) is the sole user-designated source for the V1 News Desk; no other news portal or aggregator is an allowed fallback for the news-feed dataset.
- The News Desk keeps EGX Intelligence's own visual identity and layout. It does not embed the RAYL site design or copy its page structure.
- The publication builder admits `raylcharts_news` as the only source for `data/news-feed.json`; the renderer rejects non-RAYL source IDs and source links outside `raylcharts.com`.
- RAYL is registered with collect, store, process, display and redistribute all denied until written source-owner permission or a licence is retained and reviewed. Public accessibility is not a reuse licence.
- The empty/status UI remains explicit while rights are withheld. No RAYL article text, images or third-party videos are scraped, stored, embedded or republished. Video embeds are reserved for content marked as EGX-original production.
- The news feed remains unavailable until all exact uses needed by the proposed workflow are approved; no alternate source is substituted.

## Acceptance and limits

- JavaScript syntax checks and deterministic tests cover the new modules.
- Synthetic fixtures are used only to test calculations and rendering; they are not represented as Egyptian issuer data.
- The current source-permission registry is default-denied. Therefore this increment does not authorize publication of issuer financial statements, event records or news.
- This increment does not complete all V1 release gates, grant source rights, establish full-universe coverage, enable forecasting, or authorize a production deployment.

## Explicit price-dependent page exclusions

The V1 non-price application replaces the former price-led market overview with a release-status dashboard and routes the screener, technical research, signals, patterns, probability, opportunity radar, price-series quality and historical performance pages to explicit out-of-scope states. Their legacy market-snapshot, OHLCV-derived and backtest datasets are not loaded by the application. The navigation shell remains intact, while these capabilities are deferred to a separately accepted price-data workstream. This does not alter the central source-permission registry or publish any dataset.

## Publication artifact boundary

The Pages publication builder now withholds the legacy market snapshot, backtest results, ticker master, price-series quality report, price research exclusions and technical research status from the V1 non-price artifact. This exclusion takes precedence over an earlier owner display decision for the legacy archive. The files remain in the source repository but are removed from the Pages build workspace. The Data Center reports per-dataset source metadata and only shows full file digests for published files actually loaded under the allowlist; withheld files remain content-free.


## 31 December 2026 — EGX-native Newsroom design

- Replaced the generic news-card layout with a bespoke Arabic RTL editorial newsroom: branded masthead, lead briefing, evidence counters, latest-coverage column and source/editorial/video rail.
- The visual system uses the existing EGX dark navy/teal identity and responsive layouts; it does not reproduce RAYL's page structure or embed its UI.
- Empty-state copy distinguishes an unpopulated feed from an absence of market news. No placeholder headlines, stock images or borrowed media are fabricated.
- Only verified `raylcharts_news` records render. RAYL source links remain on the RAYL domain. Images and video are eligible only when the item is marked `egx_original`; third-party media is never embedded.
- Ticker tags are derived only from verified item metadata; the UI does not guess company identity or create unverified ticker links.
- This is a UI/renderer increment only. It does not grant RAYL rights, fetch or scrape content, change source permissions, or enable publication of RAYL-derived media.


## Company dossier: security-identity-safe joins

- Financial statement records carry a source ticker and a canonical identifier (canonical_id, represented as an Egyptian ISIN in the current sample index). The reconciliation index also carries that identifier, so the dossier now displays a reconciliation result only when both ticker lookup and exact canonical identifier agree.
- Company-event and corporate-action records include ISIN evidence fields. The dossier now associates those events only when the event and financial record share an exact stable security identifier (ISIN/canonical ID, security ID or instrument ID); every identifier present on both sides must agree. A ticker mismatch also rejects the event.
- Issuer-event records currently contain ticker and issuer name but no stable security identifier. They are therefore not joined into an individual security dossier by ticker or issuer name alone. A matching issuer_id by itself would still be insufficient where an issuer has multiple listed securities or share classes.
- Events with missing identity, conflicting ISINs, a different share-class identifier, or a reused/historical ticker without matching security identity are excluded from the company dossier. The dedicated events register remains governed by its own publication gates.
- Synthetic fixtures test exact identity matches, same-issuer/different-security cases, ticker-only events, conflicting and historical identifiers, nested instrument identifiers, and missing identity. These fixtures are test-only.
- The current committed sample audit contains four financial-metrics records with canonical IDs; seven company-event records and seven corporate-action records carry ISIN evidence; all 31 issuer-event records are ticker-only. The temporal identity ledger contains zero admitted records. These counts describe the current repository sample only, not full EGX coverage.
- Identity normalization now rejects a record when synonymous identity fields (for example `isin` and `canonical_id`, including top-level versus nested `instrument` values) disagree. It also rejects a selected financial instrument whose own aliases conflict; a first-field-wins rule is not safe for security joins.
- The official temporal instrument identity ledger remains empty, and the ticker master still marks imported source symbols as unverified. Therefore this change prevents unsafe cross-security joins but does not certify the historical identity or listing status of every ticker. The dossier must not claim full temporal identity coverage.

## Ticker-level newsroom integration

The News Desk now exposes a ticker-scoped renderer for use inside company dossiers. Company-level news requires the RAYL source's explicit collect/store/process/display permissions plus the exact published feed path. With current denied permissions, the company dossier shows a rights-gated state rather than copied or fabricated content. Ticker association is exact and sourced from verified feed metadata; no company identity is inferred from a ticker string.
