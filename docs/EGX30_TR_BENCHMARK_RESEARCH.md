# EGX30-TR: official benchmark-source assessment

**Review date:** 2026-12-27  
**Status:** source identified; full-series ingestion, validation and usage rights not yet approved.

## Why this matters

The portfolio simulation currently has no validated index total-return series in its supplied inputs, so it correctly makes no outperformance claim. The Egyptian Exchange publishes an official **EGX30-TR** index history page, which appears suitable as a dividend-inclusive benchmark candidate for large-cap strategy comparisons.

Official history page:
https://beta.egx.com.eg/en/market/indices/since-inception?index=EGX30_TR

Official methodology page:
https://beta.egx.com.eg/en/market/indices/methodology?index=EGX30_TR

## Verified public-page facts

- The EGX page identifies the index as **EGX30-TR**.
- The since-inception view reports **4,331 records across 87 pages**, with 50 rows per page at the time reviewed.
- The index overview says EGX launched EGX30-TR on **22 August 2019**, with a base date of **1 February 2009** and a base value of 1,000.
- The overview describes it as a **total-return index**, combining capital performance and reinvested income using declared dividends.
- It includes the top 30 companies by liquidity and activity, weighted by adjusted free-float market capitalization.

- A fresh check of EGX's official overview on 27 December 2026 states that the index includes the **top 30 companies**.
- The official January 2025 EGX30-TR methodology PDF is linked from the EGX methodology page. It says the index universe consists of EGX30 constituents; eligible companies are ranked and the top 33 form the selection pool, then the top 27 are selected plus 3 of the remaining 6 under a buffer rule. It also says that in a demerger during a review period, both resulting companies remain in the index until the next review period. These rules explain why a temporary displayed roster count could require a special-case check, but they do not by themselves prove why any particular live roster shows 31.
- The official constituents search result snapshot retrieved on 27 December 2026 displayed **31 Constituents** and a list of company entries. However, opening the same official page in a separate retrieval returned **0 Constituents** with the search field and no roster rows. The page is dynamically rendered and its public text snapshots are inconsistent. Therefore record this as a reproducible *observation in one search snapshot*, not a settled current membership count or evidence of an index-rule breach. Do not hard-code a 31-member universe or silently truncate it to 30.
- A second official-page search snapshot retrieved on 27 December 2026 also displayed **31 Constituents** for the ordinary EGX30 (`index=CASE30`) constituents page, while its overview still describes the index as the top 30 companies. This shows the 31-row display is not unique to the TR page; it still does not establish whether the extra row is a demerger exception, a stale/dynamic UI artifact, or a data issue. No membership count should be inferred from the label alone. Preserve the full returned roster with its retrieval evidence and request EGX confirmation of effective membership.
- The constituents roster must be obtained from a stable official export or confirmed directly with EGX, including the effective date and any demerger/special-case status, before it is used for point-in-time universe reconstruction.

This is a better benchmark candidate than comparing a portfolio only with cash. It is still a **large-cap index**, not a full-market equal-weighted benchmark for a strategy drawing from all 264 tickers.

## Third-party publication and data-rights gate

The Central Bank of Egypt (CBE) publishes selected EGX index values in its statistical bulletins, but the reviewed CBE statistical volume carries an explicit notice prohibiting printing, copying, selling, transmitting, or storing any part outside the CBE without prior written permission. Accordingly:

- Do not copy CBE table values into the repository or ingest the CBE PDF as a benchmark dataset without written permission.
- Do not use the CBE PDF as a stored reconciliation input under the current free-only / rights-safe project policy.
- The CBE volume contains a launch-date statement for EGX 30 TR that differs from the EGX overview's launch date. Because the CBE source is not cleared for retention and its statement has not been confirmed with EGX, this is recorded only as an unresolved research lead here; do not rely on it to define the index history.

CBE source reviewed:
https://www.cbe.org.eg/-/media/project/cbe/listing/research/volumes/2025-2026/%D9%85%D8%AC%D9%84%D8%AF-66-%D8%B1%D9%82%D9%85-1.pdf

## What has not yet been verified

- The full Excel export has not yet been downloaded or parsed.
- The 4,331-record page count and complete historical date range have not yet been independently reproduced from the exported file.
- No date-by-date reconciliation against EGX monthly reports has been completed.
- Missing-session behavior, duplicate dates, OHLC consistency, restatements and any index methodology transitions have not been tested.
- The page footer says all rights reserved; no permission for automated extraction, storage, public display or commercial redistribution has been established.

## Acceptance path

1. Obtain the full official Excel export from the EGX page, or identify a documented official endpoint.
2. Store the untouched source file with retrieval timestamp, URL, byte size and SHA-256.
3. Parse dates and OHLC values without synthesizing missing sessions.
4. Validate chronology, duplicates, missing EGX sessions, OHLC consistency and the reported row count.
5. Reconcile a sample of dates and levels against official EGX publications and methodology documentation, using only material whose data-use terms permit the intended retention and analysis.
6. Ask EGX to confirm the official launch/publication history and the relationship between the 2009 base date and the 2019 launch announcement; do not infer continuous publication from the base date alone.
7. Align portfolio returns and benchmark total returns over identical validation dates; explicitly handle dividends and cash distributions so the portfolio and index are compared on compatible bases.
8. Keep the benchmark marked research-only until EGX confirms the intended data-use and redistribution rights.

## Decision

Register EGX30-TR as an **official benchmark candidate**, not as an already ingested or validated series. Do not change prior portfolio reports to claim benchmark outperformance. The current no-outperformance-claim limitation remains until the complete export passes the checks above.
