# DataCedar EGX coverage verification — 2026-12-29

## Decision

DataCedar is **not a viable full-universe price-history source** for EGX Intelligence at the time of this review. It remains a possible bounded internal-research source only. It must not be connected to the production screener, used to rebuild the 2019–2026 archive, or used as a customer-display feed.

## What the provider currently publishes

- The EGX directory page lists 261 instrument listings.
- The same page explicitly reports that only 3 of those 261 listings have enough recent daily prices for a full data page.
- Daily and minute history availability varies by symbol. A directory entry is not evidence that a usable OHLCV history exists.
- The free Explorer plan provides at most one year of daily history and seven days of minute history where available. API access requires an account key.
- The provider states that daily and intraday feeds are separate and may differ; intraday totals may omit auction executions.

These are provider-published statements, not a measured API coverage test. No API key was supplied to this project and no live API request was made.

## Terms review

The provider's Terms of Service, last updated 2026-12-23, grant a limited right to query and use data for internal research, analysis, model development, backtesting and trading. They permit retaining reasonable query results and derived analytics where those results do not expose or permit reconstruction of substantial provider records.

The same terms prohibit systematically acquiring, mirroring, reconstructing or maintaining a substitute for a substantial portion of the provider archive; prohibit raw or substantially similar data redistribution; and prohibit bypassing rate, history, response-volume or other controls. Normal pagination for a bounded research query is allowed, but repeated automation that effectively replicates an archive is not.

## Engineering consequence

1. Do not build a 261-symbol scheduled collector or import DataCedar history into the platform archive.
2. Do not treat the provider's 261-listing directory as 261 usable price histories.
3. Do not use the current free tier as a substitute for the blocked Mubasher archive.
4. A future bounded research experiment may be considered only after a project-owned free API key is explicitly supplied, and must be limited to a small predeclared sample and a short date range. Raw results must remain private and must not be uploaded as public CI artifacts.
5. Any later experiment must measure actual symbol mapping, first/last dates, session coverage, gaps, OHLC validity, zero-volume semantics, adjustment basis and cross-source close differences. It must stop rather than widen into archive-scale extraction.

## Sources

- EGX coverage page: https://datacedar.com/markets/egx
- API documentation: https://datacedar.com/docs
- Free plan: https://datacedar.com/pricing
- Terms of Service: https://datacedar.com/terms

This review does not establish third-party rights beyond the provider's own terms, certify data quality, or authorize public display. It is a research-source assessment only.
