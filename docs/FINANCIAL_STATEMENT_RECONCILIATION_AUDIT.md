# Financial Statement Reconciliation Audit

This diagnostic layer checks arithmetic relationships in admitted financial statement documents. It does not alter source values and does not claim that a mathematically consistent statement is authentic or correct.

## Supported checks

Documents are grouped only when canonical instrument ID, reporting basis, currency, period start/end/kind, and unit scale all match.

- Balance sheet equation: `total_assets = total_liabilities + total_equity`.
- Cash flow bridge: `cash_closing_balance = cash_opening_balance + net_change_in_cash`.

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

- No official issuer statements have been ingested by this tool as part of this change.
- The normalizer dictionary must be explicitly extended and reviewed before new source labels can map to the cash-flow bridge codes.
- This is a diagnostic control, not fraud detection, audit assurance, or proof of IFRS compliance.
- No values are plugged, balanced, or silently corrected.
