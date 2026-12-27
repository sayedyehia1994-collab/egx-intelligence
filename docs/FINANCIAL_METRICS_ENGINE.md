# Financial Metrics Engine v1

## Scope

`scripts/build-financial-metrics.mjs` calculates a conservative first layer of ratios from already-admitted normalized statement documents. It does not scrape or invent issuer filings and does not treat the legacy TradingView ratio snapshot as financial statements.

## Run

```bash
node scripts/build-financial-metrics.mjs --input statements.json --out metrics.json
node scripts/test-financial-metrics.mjs
```

Input is one statement document or an array using the v1 contract in `FINANCIAL_STATEMENT_DATA_CONTRACT.md`.

## Comparability gates

Documents are grouped only when canonical instrument ID, reporting basis, currency, unit scale, period start/end and period kind all match. Consolidated and standalone statements, different currencies/scales and different period boundaries remain separate. Duplicate statement types for the same group are rejected.

Average-balance ROA/ROE are calculated only when both opening and closing audited balance-sheet inputs are explicitly source-backed and the attributable earnings numerator matches the denominator's ownership basis. Fawry FY2025 now demonstrates this bridge. EPS, P/E and valuation still require weighted-average share-count/corporate-action history and a matched price date.

## Supported normalized line-item codes

- Income statement: `revenue`, `gross_profit`, `operating_profit`, `net_profit`.
- Balance sheet: `current_assets`, `current_liabilities`, `total_assets`, `total_liabilities`, `total_equity`, plus source-backed `average_total_assets` and `average_parent_equity` when opening and closing balances are available.
- Cash flow: `cash_from_operations`, `capex_outflow`.

`capex_outflow` is stored as a positive cash-outflow magnitude. Free cash flow is calculated as operating cash flow minus that magnitude. If a source reports capex using a different sign convention, normalize it explicitly before admission; never rely on the engine to guess.

## Outputs

- Gross, operating and net margins (%).
- ROA and ROE (%) only with source-backed opening/closing average-balance bridges.
- Current ratio.
- Total liabilities / total equity.
- Operating cash flow / net profit.
- Operating cash flow margin (% of revenue), calculated only when income-statement revenue and cash-flow operating cash flow share the same instrument, reporting basis, currency, unit scale and period.
- Free cash flow.

Each metric includes its formula, input line-item codes and an explicit `calculated` or `unavailable` status. Zero/missing denominators yield unavailable values, not Infinity, zero or fabricated estimates. The source statement documents retain their provenance and page references; this report does not replace them.

## Limitations

A valid calculation is not an audit opinion, source-authenticity check, forecast, fair value or buy/sell recommendation. The engine has no official issuer statement batch until verified reports are ingested.


## Admission validation

Every input statement is now checked with the shared `validateStatement` contract before grouping or calculation. Invalid documents are excluded and reported with their input index and validation errors; a report containing rejected documents is marked invalid. This keeps provenance, issuer/instrument identity, period, reporting basis, currency, unit scale, publication metadata, and line-item semantics mandatory at the metrics boundary as well as at standalone validation.

The liabilities-to-equity metric is unavailable when equity is zero or negative, or when reported liabilities are negative. This avoids presenting a mathematically computable but misleading leverage ratio for non-positive equity.


## Comparability warnings

Each statement may carry an optional controlled `quality_flags` array validated by the admission contract. The metrics builder unions the flags from all statements in a period group and emits:

- `quality_flags`: sorted controlled warning codes.
- `comparability_warning`: true when the group is explicitly flagged as not like-for-like year over year.

These flags are metadata, not adjustments. They do not change reported values or create adjusted earnings. For Egytrans FY2025, the output carries acquisition/perimeter-change, pro-forma availability, weighted-average-share-count, unverified capex cash-paid, and non-recurring bargain-purchase-gain warnings. The reported net margin therefore remains the reported ratio and must not be presented as a recurring normalized margin.



## Metric-level quality and comparability warnings

Each calculated or unavailable metric now carries its own `quality_flags`, `warnings`, `comparability_warning`, and `comparability_flags`. This preserves group-level provenance while identifying which displayed ratio is directly affected:

- `material_fair_value_revaluation_gain` warns on operating margin, net margin and operating-cash-to-net-profit; it does not change the reported values.
- `non_recurring_bargain_purchase_gain` warns on net margin and operating-cash-to-net-profit.
- `capex_cash_paid_unverified` warns on free cash flow, which remains unavailable when a clean capex cash-outflow input is missing.
- Acquisition/perimeter-change and year-over-year comparability flags are exposed separately as comparability warnings on metrics, not as claims that the current-period arithmetic is wrong.

A metric warning is explanatory metadata only. No adjusted metric is calculated until a transparent, source-backed adjustment bridge and tax/attribution treatment are available.


## Fawry FY2025 audited consolidated sample

The repository includes a source-grounded FY2025 consolidated sample for Fawry (FWRY.CA, ISIN EGS745L1C014), sourced from the issuer's English translation of its consolidated financial statements. The independent auditor's report is dated 4 March 2026 and expresses an unmodified opinion. The statements cover the year ended 31 December 2025 and are presented in EGP.

The ROA denominator uses the arithmetic average of audited total assets at 31 December 2024 (EGP 13,256,776,370) and 31 December 2025 (EGP 21,342,162,558), yielding EGP 17,299,469,464. ROE uses parent-attributable profit of EGP 2,889,189,159 divided by average parent equity from the same audited dates (EGP 4,947,156,349 and EGP 7,730,539,324), yielding EGP 6,338,847,836.5. The resulting ROA and ROE are source-backed calculations; ROA retains the non-controlling-interest warning because its numerator is group profit.

The cash-flow capex input is a transparent sum of the three reported investing cash outflows for fixed assets, intangible assets and projects under construction. Investment in associates is excluded. The Fawry test asserts both the accounting balance-sheet equation and cash-flow cash bridge.

**Attribution caveat:** consolidated net profit after tax of EGP 3,100,654,415 includes EGP 211,465,256 attributable to non-controlling interests; profit attributable to owners of the parent is EGP 2,889,189,159. The `net_profit` input remains total group profit, and the new `net_profit_includes_non_controlling_interest` flag is attached directly to net margin and operating-cash-to-net-profit. Thus the engine's group net margin (35.84%) differs from the issuer earnings release's parent-attributable net margin (33.4%). Neither value is silently substituted for the other.


## TMG Holding FY2025 audited consolidated sample

The issuer's audited English consolidated statements provide comparative 31 December 2024 (restated) and 31 December 2025 balances on printed page 4. Average total assets are EGP 395,697,607,377; average equity attributable to shareholders of the Holding Company is EGP 75,100,706,385. The FY2025 statement of profit or loss on printed page 6 separately reports group net profit of EGP 18,201,981,482 and profit attributable to shareholders of the Parent Company of EGP 14,383,890,306. Accordingly, ROA uses group profit and retains both the non-controlling-interest and material fair-value-revaluation warnings; ROE uses parent-attributable profit over average parent equity and retains the material fair-value-revaluation warning. The fair-value gain on investment properties is not removed or normalized by this engine.


## Egytrans FY2025 audited average-balance returns

The consolidated FY2025 audited sample now includes explicit average-balance bridges derived from the issuer's comparative balance sheet (printed pages 180–181). Average total assets are EGP 1,297,967,825.5, calculated from EGP 955,031,491 at 31 December 2024 and EGP 1,640,904,160 at 31 December 2025. Average parent equity is EGP 880,465,060.5, calculated from parent equity excluding non-controlling interests of EGP 647,828,555 and EGP 1,113,101,566 at the respective year ends.

FY2025 group net profit is EGP 129,700,580 (printed page 196, corroborated by the statement of changes in equity on page 199). Note 15 (printed pages 210–211) reports profit attributable to owners of the parent of EGP 129,799,417; the implied non-controlling-interest result is a loss of EGP 98,837. The resulting reported ROA is 9.992588% and ROE is 14.742143%. Both ratios retain the non-recurring bargain-purchase-gain warning. Both also carry acquisition/perimeter-change comparability warnings because NOSCO entered the consolidation perimeter during FY2025; these reported ratios are not normalized or like-for-like performance measures. Free cash flow remains unavailable because consolidated capex cash paid is not yet verified.


## Egytrans FY2025 consolidated capex source exception

The consolidated cash-flow statement (printed page 187) shows the acquisition-of-property, plant and equipment/projects-under-construction/intangibles line without a legible amount in the published PDF. The following, separate proceeds-from-sale line displays EGP (86,280,847), a sign-inconsistent figure for proceeds. That adjacent value is not reassigned to capex. No `capex_outflow` is admitted, and free cash flow remains unavailable rather than assuming zero or guessing from the adjacent row. The source exception is preserved in the cash-flow sample and regression-tested.


## Additional liquidity and balance-sheet solvency metrics

The engine also reports working capital as current assets minus current liabilities, and total liabilities to total assets as a percentage. The latter is explicitly a total-liabilities ratio, not an interest-bearing-debt ratio. Both require source-backed inputs; liabilities-to-assets is unavailable when total assets are non-positive or liabilities are negative. Current ratio is unavailable when current liabilities are zero/negative or current assets are negative, rather than returning a misleading negative ratio.


## TMG Holding FY2025 indirect operating-cash reconciliation

The issuer's consolidated cash-flow statement (printed page 10) now has a source-mapped line-item bridge in the admitted TMG sample. Profit before tax and non-controlling interest is EGP 23,653,557,143. Depreciation, fair-value reversal, finance income/cost, provisions, expected credit losses, associate income, lease interest, disposal gain and FX revaluation adjustments reconcile this to the printed pre-working-capital subtotal of EGP 19,470,221,030.

The disclosed working-capital and related cash movements are individually mapped with their reported signs: properties under development (EGP 26,841,613,350 use), work in process EGP 18,014,984 source, inventories (EGP 3,928,801,501), trade and notes receivables (EGP 3,950,358,679), other current assets (EGP 33,407,750,850), suppliers/contractors/notes payable EGP 11,643,345,639, customer advances EGP 36,675,241,389, other non-current liabilities EGP 901,407,416, financial assets at FVTPL (EGP 1,055,025,765), creditors/other credit balances EGP 12,162,207,082, provisions used (EGP 273,817,820), and income tax paid (EGP 2,724,275,328). Their net cash effect is EGP (10,781,426,783), reconciling exactly from the pre-working-capital subtotal to reported CFO of EGP 8,688,794,247.

This is a useful cash-flow explanation, not a clean recurring-cash score: development-property and other-current-asset movements are very large, customer advances and supplier/creditor balances offset them, and the statements' mixed investing outflow still prevents a clean capex-only input. No capex_outflow or FCF is inferred. The TMG sample regression test now checks every mapped source-page-10 item and both reconciliation subtotals.

## Indirect operating-cash reconciliation diagnostics

`scripts/audit-financial-reconciliation.mjs` performs two additional source-line-item checks when a cash-flow statement is supplied. They are arithmetic diagnostics grouped by canonical issuer identity, reporting basis, currency, reporting period and unit scale; they do not modify source values or calculated metrics.

1. **Pre-working-capital bridge**: profit before tax and non-controlling interests, plus the 13 separately mapped non-cash/other adjustments, must reconcile to the reported subtotal before working-capital movements.
2. **Working-capital and related movements bridge**: the pre-working-capital subtotal, plus the 12 mapped movements (including operating asset/liability changes, provisions used and income tax paid), must reconcile to reported cash from operations.

Every required line item must be present with a finite, source-backed value. A missing, null or unavailable item makes that bridge `unavailable`; it is never silently treated as zero. The default reconciliation tolerance is one base unit of the statement group's reporting currency, with zero relative allowance. It is converted to the statement's reported units using `unit_scale` (for example, one EGP for an EGP statement reported in full units, or 0.001 EGP when the statement is reported in thousands); differences outside that conservative interim threshold are marked `review`. This is not a universal rounding bound. Any broader allowance must be justified from the source's displayed precision and the number of rounded operands, or explicitly documented for that issuer/source. If precision evidence is insufficient, the check must not silently widen its tolerance. The existing balance-sheet equation and cash opening-to-closing bridge remain separate checks. Regression tests reject large balance-sheet and CFO mismatches that would previously have passed under the 0.5% relative allowance.

The audited TMG Holding FY2025 sample contains the complete default mapped indirect-cash bridge. EGYTRANS, Bonyan and Fawry now have issuer-specific profiles and mapped source-line items (see the issuer-specific section below). This is a data-coverage limitation, not evidence that reported CFO is incorrect. A `review` result is not proof of accounting error or fraud, and an `unavailable` result is not a zero balance. These diagnostics are not a cash-quality score, fraud detector, or investment signal.


## Issuer-specific indirect operating-cash bridge profiles

The two indirect-CFO reconciliation stages now accept an explicit profile on an issuer's cash-flow statement. The profile lists the exact source-mapped adjustment and working-capital codes, identifies the issuer's subtotal and cash-flow lines, and can add a third check for deductions presented after the working-capital subtotal (for example, income tax or employee dividends). The admission validator rejects unknown profile keys, requires explicit profit-before-tax, subtotal, net-CFO, adjustment-list and working-capital-list fields, rejects empty adjustment/working-capital lists, and prevents any source line-item code from being assigned to more than one profile role, including scalar bridge targets. These guards prevent an incomplete profile from silently reducing a reconciliation to a subtotal-only check. The profile must explicitly set `net_operating_cash_code` to the canonical `cash_from_operations` line used by the Financial Metrics Engine. It does not default when omitted, and the validator rejects a different net-CFO target so the audit cannot certify one amount while the metrics engine calculates another. When an intermediate operating-cash target is configured, distinct intermediate and canonical net-CFO targets are reconciled even when no post-subtotal deductions are listed. This avoids forcing unlike issuer statement layouts into TMG's line-item vocabulary. Every referenced amount must still exist as a finite, source-backed line item; missing values remain unavailable.

EGYTRANS FY2025 (consolidated, printed page 186) maps its eleven pre-working-capital adjustments and six working-capital movements. The EGP 77,548,645 cash flow from operating activities is reconciled separately from EGP 38,465,837 income tax paid and EGP 12,112,635 employee dividends, arriving at net operating cash flow of EGP 26,970,173. All three arithmetic bridges are expected to pass.

Bonyan FY2025 (standalone, printed page 7) maps its six pre-working-capital adjustments and five disclosed numeric working-capital movements. The printed dashes for due from related parties and interest income on treasury bills are preserved as missing values, not converted into invented numeric amounts or required as numeric bridge operands. The EGP 615,154,590 cash flows generated from operating activities less EGP 37,146,067 income tax paid reconcile to net operating cash flow of EGP 578,008,523. All three arithmetic bridges are expected to pass.

These issuer-specific results remain arithmetic diagnostics, not cash-quality ratings or investment signals. Bonyan's large non-cash fair-value investment-property gain remains flagged elsewhere in the financial metrics engine.


Fawry FY2025 (consolidated, printed page 7) also has a source-specific bridge. The pre-working-capital subtotal is EGP 4,237,311,435. The mapped working-capital movements total EGP (1,651,715,314); income tax paid is EGP (549,164,823), and proceeds from credit interest are EGP 958,517,022. Together these source-backed movements reconcile directly to reported net cash provided from operating activities of EGP 2,994,948,320. The dash shown for due from related parties is omitted rather than treated as an assumed amount. The combined working-capital and post-subtotal bridge is covered by regression tests; no derived intermediate subtotal is treated as an independent source value.
