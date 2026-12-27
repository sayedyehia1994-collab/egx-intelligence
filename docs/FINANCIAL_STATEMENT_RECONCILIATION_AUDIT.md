# Financial Statement Reconciliation Audit

This diagnostic layer checks arithmetic relationships in admitted financial statement documents. It does not alter source values and does not claim that a mathematically consistent statement is authentic or correct.

## Supported checks

Documents are grouped only when canonical instrument ID, reporting basis, currency, period start/end/kind, and unit scale all match.

- Balance sheet equation: `total_assets = total_liabilities + total_equity`.
- Cash flow bridge: `cash_closing_balance = cash_opening_balance + net_change_in_cash + disclosed_adjustments`.
- Disclosed adjustments currently include foreign-currency translation on cash and expected credit loss on bank deposits. They are included only when explicitly present in the source statement; an explicitly missing adjustment makes the bridge unavailable.

The cash-flow bridge is evaluated only when all three line items are explicitly supplied with `value_state: "value"`. Missing or unavailable values produce an `unavailable` result, never an assumed zero.

## Tolerance

The default tolerance is one unit of each statement group’s reporting currency in base-currency units, with zero relative allowance (for EGP statements, EGP 1). The audit converts that default to each statement group’s reported units using `unit_scale`; for example, an EGP statement reported in thousands receives a raw-unit allowance of 0.001. Check results retain source-unit `difference` and `allowed_difference` fields and also expose their base-currency equivalents. The tolerance is a conservative review threshold, not an accounting policy or universal rounding bound. Explicit `tolerance` overrides passed to the exported function retain their historical meaning in reported source units. Any broader allowance must be justified by the source’s displayed precision and the number of rounded operands; the CLI uses the one-base-unit reporting-currency default.

## Results

- `pass`: arithmetic difference is within tolerance.
- `review`: arithmetic difference exceeds tolerance; investigate rounding, classification, extraction, signs, or source reporting.
- `unavailable`: one or more required line items were not supplied as numeric values.

Duplicate statements for the same group and invalid source documents invalidate the report. A `review` result makes the CLI exit non-zero so that CI/data pipelines cannot silently accept an unreconciled batch.

## Usage

```sh
node scripts/audit-financial-reconciliation.mjs --input statements.json --out reconciliation.json
node scripts/test-financial-reconciliation.mjs
```

## Current limitations

- A regression test now uses figures and source labels transcribed from Egytrans Annual Report 2025 consolidated statements (pages 180–181 and 186–187). This is a source-grounded test fixture, not a claim that a complete issuer data feed or automated PDF extraction has been deployed.
- The normalizer now includes a small exact-label alias set for opening cash, net change in cash, and closing cash in English and Arabic. Issuer-specific wording still requires explicit review and a test before mapping.
- This is a diagnostic control, not fraud detection, audit assurance, or proof of IFRS compliance.
- No values are plugged, balanced, or silently corrected.

## Egytrans FY2025 sample review — cash presentation

The issuer's consolidated note 25 breaks down 2025 cash and cash equivalents as follows (EGP): gross cash and cash equivalents 279,574,805; expected credit loss allowance (557,738); balance after allowance 279,017,067; restricted time deposits over three months (1,592,586); statement-of-financial-position cash and cash equivalents 277,424,481. The note separately identifies restricted time deposits under three months of 14,625,782 and reports cash and cash equivalents for cash-flow purposes of 263,356,436.

The balance-sheet and cash-flow closing figures differ by 14,068,045 EGP. This is within 1 EGP of restricted deposits under three months less the disclosed expected-credit-loss allowance (14,625,782 - 557,738 = 14,068,044). The presentation therefore appears explainable by the note's restricted-deposit and allowance classifications, subject to the 1 EGP rounding/presentation difference. It is not treated as a failed cash-flow bridge: the cash-flow statement's own opening-to-closing bridge independently passes. Do not force the balance-sheet cash amount to equal the cash-flow closing amount.

Source: [Egytrans Annual Report 2025 — consolidated notes, note 25](https://ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/WEB-Annual-2025.pdf).

## Egytrans FY2025 sample review — capex remains unavailable

The consolidated cash-flow statement's extracted table places no readable amount on the line for payments to acquire property, plant and equipment, projects under construction and intangible assets; the next line (proceeds from sale of property, plant and equipment) is associated with a negative 86,280,847 EGP value in the extracted table. That row/value alignment is not sufficiently reliable to admit as consolidated capex. A separate (standalone) statement reports capex of 43,050,498 EGP, but it must not be substituted into the consolidated group. Accordingly, `capex_outflow` remains absent and free cash flow remains unavailable until the consolidated source line is visually verified or an unambiguous issuer source is obtained.

Source: [Egytrans Annual Report 2025 — consolidated statement of cash flows](https://www.ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/Financial-Statements-Annual-2025.pdf).
