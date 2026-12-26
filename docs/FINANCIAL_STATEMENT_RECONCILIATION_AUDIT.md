# Financial Statement Reconciliation Audit

This diagnostic layer checks arithmetic relationships in admitted financial statement documents. It does not alter source values and does not claim that a mathematically consistent statement is authentic or correct.

## Supported checks

Documents are grouped only when canonical instrument ID, reporting basis, currency, period start/end/kind, and unit scale all match.

- Balance sheet equation: `total_assets = total_liabilities + total_equity`.
- Cash flow bridge: `cash_closing_balance = cash_opening_balance + net_change_in_cash + disclosed_adjustments`.
- Disclosed adjustments currently include foreign-currency translation on cash and expected credit loss on bank deposits. They are included only when explicitly present in the source statement; an explicitly missing adjustment makes the bridge unavailable.

The cash-flow bridge is evaluated only when all three line items are explicitly supplied with `value_state: "value"`. Missing or unavailable values produce an `unavailable` result, never an assumed zero.

## Tolerance

Default tolerance is the larger of 1 unit or 0.5% of the expected amount. The tolerance is a review threshold, not an accounting policy. It can be adjusted through the exported function for controlled tests, but the CLI currently uses the default.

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
