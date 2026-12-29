# Twelve Data — Egypt / XCAI assessment

**Reviewed:** 2026-12-30  
**Project decision:** Not admitted; no credentials, subscription, ingestion, storage, processing, display or redistribution.

## Executive finding

Twelve Data lists the Egyptian Exchange under MIC `XCAI`, with minimum individual access shown as Pro and business access shown as Venture. The exchange page lists only Beltone Holding S.A.E. as a trial symbol and shows the delay field as `–`. This does not establish full-universe access, an actual feed delay, or historical coverage.

A separate Twelve Data EOD support article lists **Egypt Exchange — MIC `MCIA`** among markets requiring a license or not supported. The article explicitly says its exception list does not include EOD data, so this is not proof that EOD is unavailable; it is, however, a material MIC/entitlement ambiguity that must be resolved with the provider. The mismatch between `XCAI` and `MCIA` must not be silently normalized.

The EOD support article describes EOD as full-history, with OHLCV, reference data and corporate actions, but its general description does not establish that Egypt is included. The business pricing page says commercial price data outside the US needs additional approval, redistribution needs a separate agreement, and EOD external distribution is a custom add-on. Passing EOD into another company's system requires Enterprise+ according to the support article.

## Public checks completed

| Check | Result | Interpretation |
|---|---|---|
| Exchange directory | XCAI listed; individual Pro / business Venture | Directory eligibility only |
| Trial symbol | Beltone Holding S.A.E. EGS691G1C015 | One trial symbol; not full-universe evidence |
| Delay | `–` | No verified real-time/delayed/EOD status |
| EOD support policy | Egypt Exchange MIC MCIA appears in license/not-supported list | Requires provider clarification; list excludes EOD |
| Symbol reference API | `/stocks` supports exchange/MIC filtering in docs | Live XCAI/MCIA list not retrieved; endpoint inaccessible through public web retrieval |
| Historical bars | `/time_series` documented | No authenticated sample or history depth verified |
| Earliest timestamp | endpoint documented | No per-symbol depth verified |
| Commercial display | Additional non-US approval | Not granted by directory listing |
| Redistribution | Separate agreement required | Not granted |
| External EOD distribution | Custom add-on | Not included by assumption |

## Required provider clarifications (no contact sent)

1. Is `XCAI` the correct Twelve Data MIC for all EGX-listed common equities, and why does the EOD policy use `MCIA`?
2. Does the Egyptian Exchange have EOD price data available now? If yes, which exact plan/add-on and exchange license are required?
3. Return the complete currently supported XCAI/MCIA equity symbol list and identify inactive, suspended and delisted instruments.
4. For every symbol, provide earliest daily bar, last available session, missing-session policy, OHLCV/turnover fields, and corporate-action adjustment policy.
5. Confirm in writing whether the project may collect, store, process for backtests/derived analytics, display within EGX Intelligence, retain historical data, and whether derived analytics can be shown to users.
6. Confirm the exact fees and whether EOD external distribution or Enterprise+ cross-system delivery is required.

## Project gate

All five uses remain `denied`: collect, store, process, display, redistribute. No API key was requested or used. No paid plan was activated. No endpoint was called with credentials. The candidate remains commercial-only and unverified, not a source for the live research engine.

## Evidence

- https://twelvedata.com/exchanges/XCAI
- https://twelvedata.com/exchanges?country=Egypt
- https://twelvedata.com/stocks/
- https://twelvedata.com/pricing-business
- https://support.twelvedata.com/en/articles/12682324-end-of-day-eod-pricing-market-data
- https://support.twelvedata.com/en/articles/5620513-how-to-find-all-available-symbols-at-twelve-data


## Independent MIC cross-check (30 December 2026)

- The ISO 10383 Registration Authority's current MIC page describes MICs as identifiers for exchanges, trading platforms and trade-reporting facilities, and publishes a current register. Its page reports the latest dataset publication as 14 December 2026 with implementation date 28 December 2026: https://www.iso20022.org/market-identifier-codes.
- An ISO 10383 public record identifies `XCAI` as `EGYPTIAN EXCHANGE` (Egypt): https://www.iso20022.org/sites/default/files/documents/D7/MIC_Market_Email_Users.pdf#page=14. A more recent October 2026 register-derived reference also identifies XCAI as the active operating MIC: https://mt-mx-parser.zagtrader.com/mic/xcai.
- Twelve Data's exchange directory uses `XCAI`, which is consistent with the Egyptian Exchange operating MIC. Its EOD support article instead labels Egypt as `MCIA`. The public MIC evidence reviewed here does **not** establish `MCIA` as an Egyptian Exchange MIC or as a segment MIC under XCAI. The latest ISO downloadable CSV/XLSX could not be retrieved in this review, so this is an unresolved provider metadata discrepancy, not proof that MCIA is invalid or that Egypt EOD is unavailable.
- Decision unchanged: do not normalize MCIA to XCAI, do not infer EOD eligibility, and do not enable any Twelve Data permission. Provider confirmation remains necessary for the exact internal MIC mapping, Egypt EOD entitlement, coverage and rights.
