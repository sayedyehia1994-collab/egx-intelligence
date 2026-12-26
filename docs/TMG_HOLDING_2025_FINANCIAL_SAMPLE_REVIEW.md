# TMG Holding FY2025 consolidated financial sample

## Source and identity
- Issuer: Talaat Moustafa Group Holding Company (TMG Holding) S.A.E.
- EGX Reuters code: `TMGH.CA`; ISIN: `EGS691S1C011`.
- Source: [Issuer-hosted audited consolidated financial statements](https://talaatmoustafa.com/upload/Consolidated%20financial%20statements%20for%20the%20year%20ended%2031-12-2025-English.pdf).
- Audit report dated 23 February 2026; auditors' opinion states the consolidated statements give a true and fair view under Egyptian Accounting Standards.
- Reporting period: 1 January–31 December 2025; consolidated; EGP; unit scale 1.

## Curated values and controls
- Balance sheet totals and current subtotals are transcribed from printed pages 4–5.
- Income statement values are from printed page 6. Total revenue is derived as the sum of the three reported revenue streams (EGP 62,495,144,197); the formula is recorded in the sample's `source_context`.
- The reported "Operating Income" subtotal includes a material EGP 3,952,529,255 fair-value gain on investment properties and EGP 3,653,757,889 other income. The engine calculates the margin transparently but emits a quality flag; do not interpret it as normalized recurring operating margin.
- FY2024 comparatives are marked restated. The notes describe measurement-period fair-value adjustments to the Legacy Hotels acquisition completed in 2024; year-over-year comparability is therefore limited.
- Cash flow values are from printed page 10. The cash bridge includes the separately disclosed acquisition adjustment and both FX effects.
- The reported investing cash outflow combines fixed assets, investment properties, intangible assets, assets under construction and goodwill. It is not admitted as clean capex, so free cash flow remains unavailable.

## Expected engine behavior
- Validate all three consolidated statements.
- Pass the balance-sheet equation and cash-flow cash bridge.
- Calculate gross margin, reported operating-income margin, net margin, current ratio, liabilities/equity and operating cash flow/net profit.
- Emit `comparability_warning: true` and `material_fair_value_revaluation_gain`.
- Keep free cash flow unavailable; do not infer capex from the mixed investing outflow.
