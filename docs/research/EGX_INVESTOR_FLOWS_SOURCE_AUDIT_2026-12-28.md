# EGX Investor Flows — Source Audit and Initial Monthly Dataset

**As of:** 2026-12-28  
**Status:** partial source-backed monthly sample; not a historical census or trading signal.

## Research finding

The Egyptian Exchange publishes monthly reports with investor activity split by nationality (Egyptians, Arabs, Foreigners) and investor type (Institutions, Retail). The reports distinguish listed stocks including deals from listed stocks excluding deals, and provide buy, sell, buy+sell and net-buy values in EGP million. The monthly reports also publish nationality shares of listed-stock value traded and market/sector-level aggregates.

This is materially stronger than inferring participant activity from OHLCV. It supports a monthly market-level flow dataset, but it does **not** establish daily/weekly participant flows or per-security ownership changes.

## Source-backed sample

The initial register transcribes September, October and November 2026 EGX monthly reports:

| Period | Egyptians share | Arabs share | Foreigners share | Foreigners net buy (ex-deals, EGP mn) | Arabs net buy (ex-deals, EGP mn) |
|---|---:|---:|---:|---:|---:|
| 2026-09 | 88.2% | 4.1% | 7.7% | +350.9 | +3,222.5 |
| 2026-10 | 88.7% | 2.7% | 8.6% | -2,289.8 | -588.9 |
| 2026-11 | 86.8% | 2.6% | 10.6% | +692.0 | -22.1 |

The source report's detailed buy/sell/net-buy values are preserved separately for institutions and retail, for both listed stocks excluding deals and listed stocks including deals. Do not combine those two scopes.

## Validation and accounting controls

- Validate every segment's net buy against buy minus sell within EGP 0.2 million rounding tolerance.
- Validate nationality subtotals against the reported institution/retail total net buy within the same tolerance.
- Validate institutional net buy plus retail net buy equals zero within rounding tolerance for the same market scope.
- Validate nationality shares sum to 100% within 0.11 percentage points.
- Preserve the source period and issue timestamp exactly. October's report prints a period ending 31-Oct-2026 but an issue timestamp of 29-Oct-2026; retain both fields rather than silently normalizing the report date.
- Keep missing values null; do not treat a dash or unreported item as zero unless the report explicitly states zero.

## Current coverage decision

**Partial**, not complete. Three monthly snapshots are enough to prove a source-backed extraction and accounting-validation path, but not enough to claim a robust historical participant-flow factor. The next steps are to transcribe additional official monthly reports, preserve each report's exact vintage, test category-definition consistency over time, and compare reported monthly flows with aggregate market turnover and index/sector behavior. Daily/weekly series and per-security flows remain unavailable unless EGX publishes them in a free official source.

## Primary sources

- September 2026 EGX Monthly Report, Investors' Trading Activity, pages 4–5: https://beta.egx.com.eg/api/periodicals/reports/55539/file/en
- October 2026 EGX Monthly Report, Investors' Trading Activity, pages 4–5: https://beta.egx.com.eg/api/periodicals/reports/55819/file/en
- November 2026 EGX Monthly Report, Investors' Trading Activity, pages 4–5: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en
- EGX investor statistics page (dynamic current page; historical extraction is not assumed from its live view): https://beta.egx.com.eg/ar/market/investors

## Guardrails

Free/legal official data only. Do not infer ownership changes, daily flows, or security-level accumulation from monthly aggregate net buying. No production signal, no automatic execution, and no use of short-selling data as a trading instruction.
