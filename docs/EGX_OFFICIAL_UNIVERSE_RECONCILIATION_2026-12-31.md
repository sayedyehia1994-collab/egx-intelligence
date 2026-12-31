# EGX official universe reconciliation — 2026-12-31

**Status:** dated public-page observation only. This is not a reconciled production instrument master and grants no automated-ingestion permission.

## Observed official counts

The EGX public beta pages distinguish listed securities from stock-only counts. The current snapshot must not be represented as 268 listed equities.

| EGX page / segment | Reported count | Correct interpretation |
|---|---:|---|
| All Listed Securities directory | 268 | Directory heading says "All Listed Securities"; it is not a stock-only count. |
| Listed market totals | 268 | Total listed securities in the market-totals table. |
| Listed stocks | 227 | Main-market listed equity stocks. |
| Listed T-bonds / bills / sukuk | 41 | Debt securities included in the 268 listed total. |
| SME market stocks | 13 | Separate SME-market equity segment, not part of the 227 main-market stock count. |
| OTC | 38 | Separate OTC segment; not part of the listed main-market total. |
| Market total across listed + SME + OTC | 319 | Aggregate count shown by the totals table (268 + 13 + 38). |

Evidence:
- Listed securities directory: https://beta.egx.com.eg/en/listed/stocks
- Market totals and segment breakdown: https://beta.egx.com.eg/en/market/market-watch/totals
- Live market watch fields: https://beta.egx.com.eg/en/market?annTab=members
- EGX home page: https://beta.egx.com.eg/en

## Reconciliation findings

1. The previously recorded figure of 269 for the English directory was not reproducible in the current page snapshot. The current page reports 268 and labels the directory "All Listed Securities". Treat 269 as superseded, not as a canonical equity count.
2. The listed total of 268 is reconciled by the market-totals page into 227 stocks plus 41 debt securities.
3. SME stocks (13) and OTC instruments (38) are shown as separate segments. A platform claiming "all EGX stocks" must define whether it includes main market only, SME, and/or OTC; do not silently combine them.
4. The aggregate 319 is a page-level segment total, not a count of listed equities.
5. A directory page's counter is not a substitute for row-level reconciliation. Each instrument must be identified by ISIN, Reuters code, issuer, security type, segment, status, and effective dates. Multiple share classes and changes in listing status must remain distinct.
6. The market-watch page exposes fields such as Reuters code, name, ISIN, last price, percentage change, volume, value, and trades in its public page output. Public visibility does not establish permission for automated collection, storage, processing, display in another product, or redistribution.

## Data-provider route assessment

EGID describes itself as an EGX-owned subsidiary and states that it provides EGX market-data feeds, including real-time and 15-minute delayed services, historical prices, and fundamental information. Its public market-data page describes tailored services, but does not establish a free public API or a free grant for this platform's intended use.

- EGID market-data information: https://egidegypt.com/market-data.html
- EGID company information: https://www.egidegypt.com/

**Decision under the project's no-paid-data constraint:** EGID is the clearest official/licensed-provider route to investigate if the constraint ever changes, but it is not admitted as a free source on the evidence currently published. Do not build a connector or assume credentials, pricing, or rights.

## Engineering decisions

- Keep the EGX source permission gate closed for automated collect/store/process/display until authoritative permission evidence covers each intended use.
- Treat the public EGX pages as manually reviewed discovery evidence only under the existing source policy.
- Model the instrument universe with stable identifiers and effective-dated identity; do not hard-code 227, 268, or 319 as a permanent universe size.
- Maintain separate universes for main-market equities, SME equities, OTC instruments, debt securities, and other instrument types.
- Record observation timestamp, page URL, page label, locale, segment, reported count, and source evidence for every snapshot.
- Do not publish a refreshed instrument master as complete until all directory rows are reconciled and duplicate/ambiguous ISINs are resolved.

## Explicit non-claims

This audit does not claim that all 227 main-market stocks or all SME/OTC instruments have been ingested; that every public page row has been captured; that EGX or EGID authorizes automated ingestion for this platform; or that a free, production-grade daily price feed exists. No live adapter or collector is implemented by this document.
