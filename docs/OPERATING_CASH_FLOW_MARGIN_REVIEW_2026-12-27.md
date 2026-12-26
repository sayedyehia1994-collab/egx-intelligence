# Operating Cash Flow Margin Review — 27 December 2026

## Purpose and decision

This note reviews the four FY2025 issuer samples currently admitted to the financial metrics index after adding `operating_cash_flow_margin_pct`.

**Decision: diagnostic only. Do not rank issuers or infer cash-flow quality from this four-company snapshot.** The samples mix consolidated and standalone reporting bases, different business models, and different profit perimeters. The current normalized records contain aggregate cash-from-operations values, not a consistently mapped breakdown of working-capital movements.

Formula: `operating_cash_flow_margin_pct = cash_from_operations / revenue * 100`

A second diagnostic shown below is `cash_from_operations / net_profit`. It is not a cash-conversion verdict and can be distorted by fair-value gains, acquisitions, NCI, and accounting perimeter.

## FY2025 source-grounded snapshot

| Ticker | Reporting basis | Revenue (EGP) | Cash from operations (EGP) | CFO / revenue | CFO / reported net profit |
|---|---|---:|---:|---:|---:|
| ETRS | Consolidated | 1,228,391,710 | 26,970,173 | 2.195568% | 0.207942x |
| TMGH | Consolidated | 62,495,144,197 | 8,688,794,247 | 13.903151% | 0.477354x |
| FWRY | Consolidated | 8,651,478,402 | 2,994,948,320 | 34.617763% | 0.965908x |
| BONY | Standalone | 856,266,823 | 578,008,523 | 67.503319% | 0.288807x |

Values are reproduced from the admitted FY2025 statement samples and derived metrics index. The ratios above are rounded only for display.

## Issuer-specific interpretation limits

### ETRS — Egyptian Transport and Commercial Services
- Consolidated FY2025 revenue and CFO are matched to the same annual period.
- The income-statement table has misprinted year headings; the first numeric column was admitted as FY2025 only after corroboration against the statement of changes in equity.
- NOSCO acquisition during the year changed the consolidation perimeter. A bargain-purchase gain also affects reported net profit.
- The capex line in the published consolidated cash-flow statement has no legible amount; an adjacent negative amount labelled as proceeds from sale of PPE is not reassigned to capex. FCF therefore remains unavailable.
- The low CFO/revenue ratio is a reported observation, not an explanation of operating weakness.

### TMGH — Talaat Moustafa Group Holding
- Revenue is the sum of three separately reported streams: real-estate development, hospitality, and periodic-yield/service activities.
- The group cash-flow statement reports CFO, but the admitted capex/investing line combines several asset categories and is not a clean capex input for the current FCF formula.
- Reported operating income includes material fair-value gains and other income; reported net profit includes non-controlling interests. FY2024 comparatives were restated.
- The CFO/revenue ratio must not be read as a normalized operating margin or compared mechanically with another sector.

### FWRY — Fawry
- Consolidated FY2025 revenue and CFO are matched to the same annual period.
- Reported group net profit includes non-controlling interests; the CFO/net-profit ratio uses group net profit and is not the parent-attributable earnings conversion ratio.
- The admitted cash-flow sample separately identifies fixed-asset, intangible-asset, and construction-project cash payments for the capex bridge.
- The ratio describes cash from operations relative to reported operating revenue; it does not by itself establish sustainability.

### BONY — Bonyan for Development and Trading
- **This sample is standalone**, unlike the other three consolidated samples. This alone blocks direct peer ranking.
- The admitted income-statement context identifies EGP 2,230,308,010 of fair-value gain on investment properties within reported operating and net profit. This non-cash valuation gain is flagged; it does not form part of the reported total-revenue denominator used for CFO margin.
- The cash-flow sample reports aggregate CFO of EGP 578,008,523. Its source context separately documents EGP 352,986,502 of fixed-asset and investment-property-related cash outflows for the capex bridge.
- CFO/revenue of 67.503319% is an arithmetic ratio, not evidence by itself of superior cash quality. The current normalized sample does not yet map a consistent working-capital movement bridge that would explain the high ratio.

## Coverage gaps before any cash-quality score

1. Map the detailed indirect cash-flow reconciliation for each issuer: profit before tax, non-cash adjustments, receivables, contract assets, inventory, payables, provisions, taxes, and other working-capital movements, preserving source page and sign.
2. Separate recurring operating cash movements from acquisition-related, restricted-cash, FX, and other non-operating bridge items where the source supports it.
3. Align reporting basis and profit perimeter before peer comparisons; do not mix standalone and consolidated observations in one rank.
4. Add multi-year issuer history and compare CFO margin and CFO/net-profit conversion across the same issuer and comparable periods.
5. Keep FCF unavailable whenever capex cash paid cannot be isolated reliably. Never substitute a combined investing cash-flow total or an ambiguous adjacent line.

## Guardrails

- No new BUY/SELL signal, valuation conclusion, fraud inference, or issuer quality ranking follows from this note.
- Do not normalize reported earnings by subtracting fair-value gains unless the audited notes provide a defensible bridge and the methodology is documented.
- Do not treat missing working-capital detail in the normalized sample as zero.
- Keep source URLs, printed page references, statement basis, and existing quality/comparability flags attached to every future extension.

## Source files in this repository

- `data/financial-statements/samples/egytrans-2025-consolidated.json`
- `data/financial-statements/samples/tmg-holding-2025-consolidated.json`
- `data/financial-statements/samples/fawry-2025-consolidated.json`
- `data/financial-statements/samples/bonyan-2025-audited.json`
- `data/financial-statements/derived/financial-metrics-index.json`
