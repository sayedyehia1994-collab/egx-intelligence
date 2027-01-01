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

## Admission state

Keep `datacedar_free` **blocked for production full-universe ingestion**. It may remain a discovery/reference lead. Do not create an adapter, automate repeated whole-market queries, or store a full-market mirror on the assumption that the free quota permits it.

A future narrowly bounded research query may be assessed separately under the published terms and the existing source-permission gate; it must not be repurposed into daily whole-market replication. Reconsider a full-universe feed only if DataCedar provides a separate written agreement explicitly authorizing the exact automated EGX-wide daily collection, retention and internal processing scope, and confirms batch availability, symbol coverage, EOD publication timing and history.

## Source conflict correction

The earlier workpack described DataCedar as “one call per symbol” and recorded an earlier observation that only 3 of 261 listings had enough recent daily prices for a full page. Current docs expose a batch endpoint and the current EGX landing page continues to describe per-symbol calls and variable coverage. Do not carry the old “3 of 261” statement forward as a current, independently reverified coverage statistic unless the underlying coverage note is rechecked. The safe current statement is: **261 directory pages; daily bar availability varies by symbol; full-universe same-session coverage is unverified.**

---
Reviewed: 2027-01-01. Evidence reviewed from provider public documentation and terms only. No credentials, authenticated requests, scraping, downloads or purchases.
