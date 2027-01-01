# DataCedar EGX EOD reassessment — 2027-01-01

## Executive decision

**Do not admit DataCedar as the unattended full-universe EGX EOD collector under the current project scope.** The API documentation now describes a batch bars endpoint supporting up to three symbols per request on the free Explorer plan, which corrects the earlier assumption that every request must always be one symbol. However, the provider's own EGX market page still describes the bars route as one call per symbol, and—more importantly—the Terms prohibit systematically acquiring, mirroring, reconstructing or maintaining a substitute for a substantial portion of the DataCedar archive. A daily automated copy of the EGX-wide series is therefore not permitted by the published terms, regardless of the theoretical request count.

No account was created, no API key requested, no API endpoint called, and no data downloaded.

## Verified current documentation

Observed 2027-01-01:

1. Pricing: Explorer is free, requires no card, offers one year of daily bars, seven days of minute bars, up to three symbols per request and one REST request per second. Paid tiers are excluded by the project no-purchase rule.
   - https://datacedar.com/pricing

2. API reference: `GET /v3/stocks/bars` is documented as a multi-symbol endpoint with comma-separated `symbols=` and up to the plan's batch size; the batch response is a map keyed by symbol ID. The free plan table says three symbols per request.
   - https://datacedar.com/docs (Bars section; API reference lines 267–292)

3. EGX coverage page: DataCedar lists 261 EGX symbol pages, but explicitly says daily availability varies by symbol and directory listings do not confirm continuous coverage. It says the free plan provides one year of *available* daily bars. The same page's API subsection still says “one call per symbol”, which conflicts with the general API reference's batch endpoint description. Treat this inconsistency as unresolved; do not assume that the batch route is enabled for EGX under Explorer until the provider clarifies.
   - https://datacedar.com/markets/egx

4. Terms (last updated 2026-12-23): internal research, analysis, model development and backtesting are permitted, and reasonable query results may be retained. But the terms expressly prohibit systematically acquiring, mirroring, reconstructing or maintaining a substitute for a substantial portion of the archive. They also state the service is query access, not a bulk/offline/database-replication/full-archive delivery licence unless separately agreed in writing. Normal cursor pagination for bounded research queries is permitted; repeated pagination or automation whose purpose or practical effect is archive replication is not.
   - https://datacedar.com/terms (Sections 2, 4 and 5)

5. DataCedar states its bars are for research, screening and backtesting, not an official exchange feed. Daily coverage varies by symbol; no guaranteed EOD publication time or complete same-session coverage was found in the reviewed EGX page/docs.
   - https://datacedar.com/docs
   - https://datacedar.com/markets/egx

## Consequences for EGX Intelligence

- The earlier one-request-per-symbol assumption is superseded as a general API statement: the docs now define a batch endpoint for up to three symbols on Explorer.
- At 261 directory entries, a purely arithmetic lower bound would be 87 batch requests if every symbol were eligible and the batch endpoint applied to EGX. This is not an approved implementation plan, not proof of data coverage, and not permission to run the requests.
- The EGX page's one-call-per-symbol statement conflicts with the API reference; this needs provider clarification.
- The more decisive blocker is contractual: scheduled collection and persistent storage of the whole EGX universe would have the practical effect of maintaining a substantial market-wide substitute dataset. The published Terms prohibit that without a separate written agreement.
- The provider's per-symbol pages and the 261-symbol directory do not prove that all expected EGX instruments have daily OHLCV for each session. Daily data is described as variable by symbol and the free history window is only one year.
- The published material does not establish a specific post-close publication SLA for EGX daily bars.

## Coverage wording cross-check — 2027-01-01

A further wording conflict is now recorded:

- The general API reference says that when an exchange comes online, every listed symbol gets its full daily history.
- The EGX-specific landing page says daily-bar availability varies by symbol and that directory membership does not establish continuous coverage.
- The country page similarly says daily history is stored where available and first dates vary by symbol.

These statements are not enough to conclude that all 261 EGX directory entries have valid daily bars for every expected session. The general statement may describe intended exchange onboarding, while the venue-specific page explicitly qualifies current EGX availability. No authenticated or anonymous API sample was requested to resolve this, and no coverage matrix was independently measured.

**Correct current coverage statement:** 261 EGX directory pages are listed; DataCedar's general API documentation describes daily history for symbols on live exchanges, but the EGX-specific page qualifies daily availability by symbol. Complete same-session EGX-wide OHLCV coverage, including delisted/suspended/zero-trade states and EOD finalization timing, remains unverified. Do not use the stale “3 of 261” statistic as a current coverage fact.

## Admission state

Keep `datacedar_free` **blocked for production full-universe ingestion**. It may remain a discovery/reference lead. Do not create an unattended full-universe adapter, automate repeated whole-market queries, or store a full-market mirror on the assumption that the free quota permits it. A separately bounded, owner-invoked single-symbol research utility is documented below and does not alter this decision.

A future narrowly bounded research query may be assessed separately under the published terms and the existing source-permission gate; it must not be repurposed into daily whole-market replication. Reconsider a full-universe feed only if DataCedar provides a separate written agreement explicitly authorizing the exact automated EGX-wide daily collection, retention and internal processing scope, and confirms batch availability, symbol coverage, EOD publication timing and history.

## Source conflict correction

The earlier workpack described DataCedar as “one call per symbol” and recorded an earlier observation that only 3 of 261 listings had enough recent daily prices for a full page. Current docs expose a batch endpoint and the current EGX landing page continues to describe per-symbol calls and variable coverage. Do not carry the old “3 of 261” statement forward as a current, independently reverified coverage statistic unless the underlying coverage note is rechecked. The safe current statement is: **261 directory pages; daily bar availability varies by symbol; full-universe same-session coverage is unverified.**

---
Reviewed: 2027-01-01. Evidence reviewed from provider public documentation and terms only. No credentials, authenticated requests, scraping, downloads or purchases.

## Bounded research adapter clarification — 2027-01-01

The project now has a deliberately separate, owner-invoked research adapter at `scripts/datacedar-bounded-research.mjs`. This does **not** change the decision above for unattended full-universe EOD collection.

- The adapter is restricted to exactly one explicitly named EGX symbol and a maximum 365-day daily window.
- It uses the single-symbol `/v3/stocks/{sid}/bars` route because the EGX-specific page says one call per symbol, while the general v3 API reference also documents a multi-symbol batch route. The discrepancy remains unresolved; the adapter does not assume EGX batch support.
- It sends exactly one request, disables pagination and retries, rejects any response that indicates more pages, and validates both response metadata `sid` and every row's `sid`.
- It requires the documented single-symbol response array, explicit `has_more: false`, ascending timestamps, OHLC consistency and lossless integer-string volume. It includes the full requested end date by using an explicit end-of-day UTC timestamp because the API docs say date-only bounds mean midnight UTC.
- Raw response output is stdout-only for the caller's internal research; it is not committed to the repository, persisted by the adapter, displayed to platform users or redistributed.
- Synthetic tests only are used in CI. No account or API key was created and no live DataCedar request has been made.

This is a narrowly scoped research utility, not an ingestion source admission. The central `datacedar_free` permissions remain closed for unattended platform collection/storage/processing and for display/redistribution. Any future use remains subject to the provider's terms and the separate central source-rights gate.

## Additional provenance and survivorship limitations — 2027-01-01

The provider's public API/marketing documentation also states that:
- Bars are collected from third-party providers, but DataCedar does not publish the supplier list.
- Daily bars are sourced separately from minute bars and may differ in price and volume.
- The provider warns that some companies that have left the market are missing, which can bias long-horizon averages and backtests upward.
- DataCedar describes the bars as research/screening/backtesting data, not an official exchange feed.

These disclosures make the source useful only as a clearly labelled, secondary research observation. A successful one-symbol response would validate the transport and that symbol's returned data only; it would not establish authoritative prices, full historical survivorship coverage, corporate-action completeness, or full-market EOD completeness. Any later analytical use must preserve the DataCedar source label and independently reconcile material observations against permitted primary evidence.

## Public symbol-page spot check — COMI only — 2027-01-01

A single public symbol page was inspected manually; no directory enumeration, API request, download or data capture was performed.

- DataCedar's COMI page reports 237 daily bars from 2025-12-18 through 2026-12-30.
- Its page states the displayed daily prices are adjusted for splits and cash dividends on record; the API separately offers raw, split-only and dividend-only variants.
- The same page says minute bars begin 2026-12-27 and identifies 2026-12-31 as the most recent minute session, while the most recent daily bar is 2026-12-30.
- This is a one-symbol, one-page observation only. It does not establish other symbols' availability, a same-day daily EOD SLA, continuous history, or full-market coverage. The bounded adapter explicitly requests `adjustment=raw`, so its output is not numerically interchangeable with the adjusted series displayed on the public page without a deliberate basis reconciliation.

Evidence: https://datacedar.com/markets/egx/comi (observed 2027-01-01).
