# EGX Debt and Investment Fund Data — Free-Source Availability Audit

**As of:** 2026-12-28  
**Status:** partial fund-registry and NAV-reporting coverage; public historical fund prices and listed debt-market history remain unverified.

## Findings

1. **FRA fund register:** the official register's inspected pages list money-market, fixed-income and debt-instrument funds, selected approval/licence identifiers and prospectus links. The page is marked last modified 2025-09-28 and is not a dated NAV time series.
2. **Daily NAV reporting contract:** FRA's 11-Nov-2025 announcement describes Board Resolution 236/2025, requiring electronic fund data linkage and daily statements for NAV per unit, total NAV, outstanding units and distributions. This is a regulatory reporting obligation, not proof that a complete public historical series is available. The announcement also specifies sensitive unit-holder identifiers; these must never enter this research dataset.
3. **Selected public NAV snapshots:** PFI Asset Management, EFG Finance and CI Capital publish selected fund prices/NAV snapshots with dates. They establish that some public prices exist, but not a complete fund universe, uniform methodology, machine-readable historical series or full point-in-time coverage.
4. **FRA aggregate report:** the Q1 2026 report gives sector-level totals (187 funds; total NAV EGP 410.6bn; money-market NAV EGP 276.5bn). Aggregate figures are not fund-level prices, holdings, flows or returns.
5. **I Invest:** FRA announced an intention to provide real-time fund-unit prices through I Invest after electronic linkage. Public automated access and historical export could not be verified in this audit; retrieval of the public landing page was denied.
6. **Sovereign T-bill secondary market:** the CBE daily page publishes official execution aggregates by tenor. For 24-Dec-2026 it showed six tenor buckets with weighted-average/minimum/maximum yields, execution counts and values, totalling EGP 124,041.750 million. A separate on-the-run issue subset showed four maturity-specific rows totalling EGP 12,402.650 million. The on-the-run subset is nested/separate and must not be added to the all-issue total. These are useful official daily market-context aggregates, but not a complete individual-ISIN trade tape or quote book.\n7. **Historical T-bill access:** the CBE historical-data page exposes a from/to date query, but direct retrieval was rejected during this audit; no historical rows, machine-readable query contract, export or continuity were verified. Treat it as a discovered endpoint, not a working feed.\n8. **Other debt securities:** fund NAV cannot stand in for listed bond/sukuk market prices, yields, trades or quotes. Individual corporate-bond/security prices, GDR and carbon instruments remain outside the verified scope.

## Engine controls

- Keep money-market/fixed-income fund units, sovereign T-bill tenor aggregates, individual listed debt securities, GDRs, carbon instruments and cash equities in separate instrument classes and price contracts.
- Never ingest fund NAV as equity OHLCV or an executable exchange price.
- Do not calculate fund total returns without distributions, reinvestment, fees, valuation timestamps and unit-class reconciliation.
- Do not infer holdings, flows, duration, credit exposure or liquidity from NAV alone.
- Do not store or expose personal unit-holder identifiers.
- Do not infer historical completeness from current public price pages or a regulatory reporting obligation.
- No paid feed, production signal, automated execution or automated ingestion is authorized.

## Primary references

- FRA investment-fund register: https://fra.gov.eg/صناديق-الاستثمار/
- FRA Resolution 236/2025 announcement: https://fra.gov.eg/en/fra_news/ (11-Nov-2025 announcement)
- FRA Q1 2026 fund performance report: https://fra.gov.eg/en/fra_news/ (12-May-2026 announcement)
- PFI Asset Management fund prices: https://pfi-am.com.eg/funds/
- EFG Finance mutual funds: https://efgfinance.com/en/our-services/mutual-funds
- CI Capital fund prices: https://www.cicapital.com/fundprice/
- I Invest: https://iinvest.org.eg/\n- CBE EGP T-Bills Secondary Market: https://www.cbe.org.eg/en/EconomicResearch/Statistics/Pages/EGPTBills.aspx\n- CBE EGP T-Bills primary auction results: https://www.cbe.org.eg/en/auctions/egp-t-bills?lang=en\n- CBE EGP T-Bills auction historical query: https://www.cbe.org.eg/en/auctions/egp-t-bills/historical-data\n- CBE fixed-coupon T-Bonds historical query: https://www.cbe.org.eg/en/auctions/egp-t-bonds-fixed-coupon/historical-data\n- CBE EGP T-Bills Secondary Market Historical Data: https://www.cbe.org.eg/en/economic-research/statistics/egp-t-bills-secondary-market/historical-data

## Coverage interpretation

This is **partial source coverage only**. Sovereign T-bill secondary-market aggregates and primary auction results are now observed from official CBE pages. The historical query pages are discovered but not validated for automated retrieval; no individual-security secondary-market price/trade series is established. The broader coverage family also includes listed debt securities, GDRs and carbon instruments. No production signals or trading decisions may be based on these source-discovery findings.
