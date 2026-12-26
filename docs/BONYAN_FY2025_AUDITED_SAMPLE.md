# Bonyan FY2025 audited financial sample

- Issuer: Bonyan for Development and Trading Company (S.A.E.)
- EGX ticker: BONY.CA
- ISIN / canonical identity: EGS656M1C010
- Reporting basis: standalone (the source PDF presents the issuer's own statements)
- Period: 1 January–31 December 2025
- Currency / scale: EGP / 1
- Audit: PwC unmodified opinion dated 23 February 2026.
- Primary source: https://ir.bonyanegypt.com/files/Bonyan%20-%20English%20Financial%20Statements%20%26%20Auditors%20Report%2031%20Dec%202025.pdf

## Extraction and accounting controls

The source statements are pages 3–7 of the audited PDF. The sample contains balance sheet, income statement, and cash-flow statements with source-page references. The balance-sheet equation reconciles exactly.

The cash bridge includes the source's separately disclosed provision adjustment: opening cash 151,228,513 + net change (97,987,540) + provision adjustment 1,355,541 = closing cash 54,596,514. The reconciliation engine recognizes this as a distinct, explicit adjustment.

Capex cash outflow is defined as payments for fixed assets (896,942), prepayments for investment properties (244,322,700), and payments for investment properties/projects under construction (107,766,860), totaling 352,986,502 EGP. Purchases of financial assets are excluded.

## Key analytical warning

Investment properties total 15,487,500,062 EGP, about 92.5% of total assets. The income statement includes a 2,230,308,010 EGP fair-value gain on investment properties. This gain materially inflates reported operating profit and net profit relative to recurring cash operating performance. The material_fair_value_revaluation_gain quality flag is attached to the income statement and propagated to operating margin, net margin, and operating-cash conversion. These reported ratios are not normalized recurring margins.

## Reproducible calculated metrics

| Metric | FY2025 |
|---|---:|
| Gross margin | 79.824186% |
| Operating margin (includes fair-value gain) | 323.844007% |
| Net margin (includes fair-value gain) | 233.731253% |
| Current ratio | 1.257901 |
| Liabilities / equity | 0.366546 |
| Operating cash flow / net profit | 0.288807 |
| Free cash flow (CFO less defined capex) | EGP 225,022,021 |

These are mechanical metrics from the reported statements, not investment recommendations or normalized earnings estimates.
