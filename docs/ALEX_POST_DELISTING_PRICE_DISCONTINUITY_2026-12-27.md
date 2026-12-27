# ALEX Post-Delisting Price-Discontinuity Case Note — 27 Dec 2026

## Executive finding

The extreme ALEX price transition around 14-Dec-2022 occurs well after Alexandria Portland Cement's final EGX delisting in September 2020. The legacy chart archive nevertheless contains observations for ALEX in 2022–2026. These observations must not be interpreted as ordinary listed-board EGX trading or fed into a listed-universe backtest.

A further EGX-attributed announcement record states that, on 9-Jan-2023, the exchange removed the effect of a violation relating to a sale transaction executed during the 14-Dec-2022 session. This is directly relevant context for the archive's extreme 14-Dec-2022 bar, but the exact corrected transaction prices and the effect on every vendor OHLCV field have not been retrieved.

## Exact legacy archive observation

Source repository: `sayedyehia1994-collab/egx-screener-site`.

- Shared archive index: `chart-data-index.json`, as of 24-Dec-2026.
- Per-ticker series: `chart-data/ALEX.json`.
- ALEX archive index has 772 observations.
- 12-Dec-2022: O=4.47, H=5.99, L=4.37, C=5.37, V=8,691.
- 14-Dec-2022: O=5.37, H=4,700, L=3.14, C=146.61, V=4,504.
- 19-Dec-2022: O=146.61, H=85, L=4.66, C=8.30, V=1,889.
- 21-Dec-2022: O=8.30, H=39.99, L=15.01, C=18.41, V=1,973.
- The 14-Dec-2022 bar is a flagged extreme close-move / range event in the price-discontinuity ledger. The following observations are also inconsistent with a simple continuous listed-market price interpretation.

These values are reproduced from the raw legacy archive and have not been corrected or rewritten.

## Identity and listing regime

ALEX is Alexandria Portland Cement Company, Reuters code ALEX.CA, ISIN EGS3H051C012.

- EGX Quarterly Report for 30-Sep-2020 lists Alexandria Cement among delisted companies with delisting date 09-Sep-2020: https://mondovisione.com/_assets/files/EGX_30-Sep-2020_ENG.pdf#page=10
- The issuer's 2020 Sustainability Report states that the EGX Listing Committee approved final delisting on 9-Sep-2020, shares were removed from the exchange database, and subsequent shares were traded through the OTC system: https://titanmaterials.com/wp-content/uploads/annual_reports/Integrated-Annual-Report-2020_Egypt.pdf#page=15
- EGX-attributed announcement archive entry dated 9-Jan-2023 says the effect of the violation relating to a sale transaction executed during the 14-Dec-2022 session was removed: https://old-www1.mubasher.info/markets/EGX/stocks/ALEX/announcements

The 2023 announcement is a reproduced exchange-attributed record, not the original EGX-hosted attachment. The exact transaction-level correction and corrected OHLCV history are not available in this audit.

## Research handling

1. Preserve the original ALEX archive rows unchanged.
2. Keep the existing effective-dated final-delisting exclusion from 10-Sep-2020 for listed-EGX universe simulations; do not treat later OTC / order-acceptance observations as ordinary listed-board liquidity.
3. Retain the 14-Dec-2022 transition as a flagged raw-data anomaly. Do not infer a split, dividend, or corporate action from its price shape.
4. Do not back-adjust ALEX prices from this announcement alone. A transaction violation reversal is not sufficient to reconstruct a corrected daily OHLCV series.
5. If the original EGX notice or transaction correction attachment is obtained later, append it as provenance and independently reconcile each affected field before any data correction.
6. The current research audit is not a certification of the ALEX vendor series or a production data repair.

## Consequence for current research

The portfolio simulation's listing-status screen excludes post-delisting ALEX bars from listed-universe simulation. The raw market-data archive and price-discontinuity ledger still preserve and flag the observations for audit. This separation is intentional: exclusion from a particular research universe does not authorize deletion or silent correction of source history.

No raw observations, ticker aliases, listing-status event records, production rules, or trade gates are changed by this case note.
