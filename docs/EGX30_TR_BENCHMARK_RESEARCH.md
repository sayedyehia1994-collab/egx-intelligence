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

This is a better benchmark candidate than comparing a portfolio only with cash. It is still a **large-cap index**, not a full-market equal-weighted benchmark for a strategy drawing from all 264 tickers.

## Independent official monthly cross-check evidence

The Central Bank of Egypt (CBE) monthly statistical bulletin reproduces EGX index values and explicitly attributes the table to the Egyptian Exchange:

- CBE, Monthly Statistical Bulletin, August 2026, Stock Market Indices (PDF, page 36):  
  https://www.cbe.org.eg/-/media/project/cbe/listing/monthly-statistical-bulletin/bulletin/august/monthly-statistical-bulletin-353.pdf
- The table reports EGX 30 TR period-end values of 4,004.8 (June 2021), 3,730.8 (June 2022), 7,395.8 (June 2023), 11,998.5 (June 2024), 14,756.6 (June 2025), 21,724.3 (January 2026), and monthly 2026 values through July. The cited August bulletin does not provide a December 2025 EGX 30 TR value.
- CBE, Monthly Statistical Bulletin, September 2026, Stock Market Indices (PDF, page 36):  
  https://www.cbe.org.eg/-/media/project/cbe/listing/monthly-statistical-bulletin/bulletin/september/monthly-statistical-bulletin-354.pdf
  This later table reports EGX 30 TR values through August 2026, including 25,596.4 for August 2026.

These CBE tables are useful independent publication evidence for selected month-end levels, but they are **not** a daily OHLC history and do not replace the full EGX export. The PDF tables have not yet been machine-extracted and reconciled row-by-row against the EGX daily series; the values above are reference points only.

### Unresolved launch-date discrepancy

The CBE 2025/26 statistical appendix also describes EGX 30 TR as having been announced in **January 2013**, while the EGX's own overview and its 22 August 2019 launch announcement state **22 August 2019**, with a base date of 1 February 2009. This is an unresolved source inconsistency. Do not silently choose one date or infer that the index history is continuous from its base date without confirming the official methodology and historical publication treatment with EGX.

CBE statistical appendix:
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
5. Reconcile a sample of dates and levels against official EGX monthly reports and methodology documentation, including the CBE month-end reference points above.
6. Resolve the launch-date discrepancy with EGX rather than silently assuming continuity from the base date.
7. Align portfolio returns and benchmark total returns over identical validation dates; explicitly handle dividends and cash distributions so the portfolio and index are compared on compatible bases.
8. Keep the benchmark marked research-only until EGX confirms the intended data-use and redistribution rights.

## Decision

Register EGX30-TR as an **official benchmark candidate**, not as an already ingested or validated series. Do not change prior portfolio reports to claim benchmark outperformance. The current no-outperformance-claim limitation remains until the complete export passes the checks above.
