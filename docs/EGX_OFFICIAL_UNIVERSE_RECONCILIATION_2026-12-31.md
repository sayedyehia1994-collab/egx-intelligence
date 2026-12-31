# EGX official universe reconciliation — 2026-12-31

**Status:** research observation only. No data adapter, automated collector, source permission, or production universe has been approved by this note.

## Why this audit exists

The current public EGX beta pages do not expose one internally consistent count for the listed universe. Treating a single page counter as the number of equities would risk creating an incomplete or misclassified instrument master.

## Observations captured on 2026-12-31

| Official page | Reported count / content | Interpretation |
|---|---:|---|
| English Listed Stocks | 269 | Page labels the section "Listed Stocks Information"; search-indexed page shows 269 and 14 pages. This is not yet reconciled to a unique equity/ISIN set. |
| Arabic Listed Stocks | 268 | The Arabic equivalent reports 268 companies. |
| Market Totals | 268 listed securities, comprising 227 stocks and 41 T-bonds/bills/sukuk | The total listed-security count is not the stock-only universe. |
| EGX home page | 227 main-market companies | A separate company count aligns with the stock count in Market Totals for that snapshot. |

Evidence URLs:
- https://beta.egx.com.eg/en/listed/stocks
- https://beta.egx.com.eg/ar/listed/stocks
- https://beta.egx.com.eg/en/market/market-watch/totals
- https://beta.egx.com.eg/en

## Findings

1. **Do not hard-code 269 as the number of listed equities.** The English directory counter conflicts with the Arabic directory and the stock/security split in Market Totals.
2. **Do not treat 268 listed securities as 268 stocks.** The Market Totals page separates 227 stocks from 41 debt securities for the observed snapshot.
3. **227 is a snapshot observation, not a permanent universe size.** Listings, delistings, suspensions, multiple share classes, and classification changes require a dated identity ledger.
4. **The English directory's 14-page pagination is not proof of 269 unique active equities.** Each row must be reconciled by ISIN, Reuters code, issuer, security type, and effective dates before admission.
5. **Official monthly reports are publicly discoverable as PDFs**, for example https://beta.egx.com.eg/api/periodicals/reports/55819/file/en. Public discoverability does not itself establish permission for automated collection, durable storage, processing, display, or redistribution.

## Engineering decision

- Keep the EGX source permission gate closed for automated collect/store/process/display until written or otherwise authoritative permission evidence covers the exact intended use.
- Use the public pages only as manually reviewed discovery evidence under the existing source policy.
- Build the canonical universe around stable security identifiers (ISIN plus effective-dated issuer/security identity), not row counts or display tickers.
- Preserve separate counts for: all listed securities, equity stocks, debt instruments, funds, SME instruments, and OTC instruments.
- Record the source URL, observed timestamp, locale, page label, reported count, and any conflicting count for every future directory observation.
- Do not publish an instrument-master refresh as complete until the entire directory is reconciled and duplicate/ambiguous ISINs are resolved.

## Explicit non-claims

This audit does **not** claim that the full 227-stock list has been captured, that all 269 English directory rows are equities, that any hidden endpoint has been inspected, or that EGX authorizes automated ingestion. It does not implement a live data source or close the market-price data gap.
