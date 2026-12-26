# Financial Statement Data Contract (v1)

## Purpose

This is the normalized admission contract for the financial/accounting engine. It is separate from the existing TradingView-derived ratio snapshot in `data/legacy-snapshot/fundamentals.json`. That snapshot is not a source financial statement and must not be treated as one.

## One document per issuer, statement type, reporting period and reporting basis

Required top-level fields:

- `schema_version`: integer `1`.
- `source`: stable source ID, original report URL and retrieval timestamp.
- `issuer.name`: issuer display name as printed in the report.
- `instrument.source_ticker`: provider/exchange ticker as received.
- `instrument.canonical_id`: verified instrument identity. The validator deliberately rejects an absent canonical ID; company-name similarity is not identity proof.
- `statement_type`: `income_statement`, `balance_sheet`, or `cash_flow`.
- `period`: inclusive start/end dates and `annual`, `quarterly`, `half_year`, or `nine_month`.
- `reporting_basis`: `consolidated` or `standalone`. Never combine these bases in a time series.
- `currency` and positive `unit_scale`: for example EGP and 1000 when source figures are in thousands.
- `publication`: publication date and audit status (`audited`, `reviewed`, `management`, `unknown`).
- `line_items[]`: stable normalized code, source label, numeric value or null, explicit value state, and optional source page.

## Accounting and comparability rules

1. Preserve the original report and its source page reference. Normalized values never replace raw source values.
2. Store values in the report's stated currency and unit; apply `unit_scale` explicitly when converting to base EGP.
3. Missing and not-applicable are null states, never zero. Zero is a valid reported number only with `value_state: "value"`.
4. Keep quarterly, half-year, nine-month and annual periods distinct. Do not compare YTD nine-month values directly with a single quarter.
5. Keep standalone and consolidated statements distinct. Do not silently mix fiscal year ends or reporting currencies.
6. Income statement, balance sheet and cash-flow line items have different semantics. Do not infer cash flow from profit, or debt from liabilities without a documented mapping.
7. EPS, shares outstanding, dividends and per-share amounts need their own units and corporate-action context; they must not be scaled as ordinary currency totals.
8. Ratios such as P/E, P/B, ROE and debt/equity are derived outputs. Record their formula, numerator/denominator periods and source line-item references in a separate derived-metrics layer.
9. Restatements and comparative figures must be versioned by publication timestamp; never overwrite the originally published filing.
10. A structurally valid document is not proof of source authenticity, accounting correctness, or investment suitability.

## Validation

Run:

```bash
node scripts/validate-financial-statement.mjs --input statement.json --out report.json
node scripts/test-financial-statement.mjs
```

The validator checks required provenance, identity, statement/period/basis fields, units, publication metadata, unique line-item codes, finite values, and missing-value semantics. It is a structural gate only; it does not certify issuer filings or calculate investment ratios.

## Current data status

No official issuer statement batch is being declared ingested by this change. The existing 299-symbol fundamentals snapshot remains a historical scanner-ratio snapshot dated 2026-12-24. The new contract is ready for verified EGX/issuer report ingestion once source retrieval, instrument identity and accounting period metadata are captured.


## Conservative extraction normalization (v1)

Use `scripts/normalize-financial-statement.mjs` to convert extracted source rows with a controlled exact-label dictionary before admission to the metrics engine:

```bash
node scripts/normalize-financial-statement.mjs --input extracted.json --out normalized.json
node scripts/test-financial-statement-normalization.mjs
```

The input retains the statement metadata required by this contract and supplies `raw_line_items` with the exact source `label`, numeric `value` (or null), explicit `value_state`, and optional `source_page`. The normalizer preserves each original label in `source_label` and maps only explicitly listed Arabic/English labels. It does not use fuzzy matching, translate unknown labels, infer values, parse formatted numbers, or guess accounting meaning. Unknown labels and two source rows mapping to the same normalized code reject the document for manual review. Every normalized document is passed through the shared structural validator. This is an extraction/normalization boundary, not an issuer filing scraper; no live or official filing ingestion is claimed by this tool.


## First issuer-grounded sample: Egytrans FY2025

A manually transcribed, consolidated two-statement sample is stored at `data/financial-statements/samples/egytrans-2025-consolidated.json`. It contains the FY2025 balance-sheet totals (printed pages 180–181) and cash-flow opening/change/closing values plus the two explicitly disclosed cash adjustments (printed pages 186–187). The source is the issuer's FY2025 financial-statements PDF:

- https://www.ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/Financial-Statements-Annual-2025.pdf

The sample uses ETRS.CA / ISIN EGS42051C010 and EGP at unit scale 1. The FY2025 consolidated results disclosure identifies the period as audited and reports the year-end results on 27 April 2026; the sample records that publication date. This is a small manually transcribed test fixture, not a complete company filing, automated PDF extraction, or production ingestion pipeline. The income statement is intentionally excluded pending a separate page/column verification.

CI now validates the sample, builds the available financial metrics, runs the balance-sheet and cash-flow reconciliation checks, and uploads the resulting JSON reports as an artifact. The cash and cash-equivalents line on the balance sheet is not forced to equal the cash-flow closing balance; that classification difference remains a separate note-level review item.


### Verified additions to the Egytrans sample

After checking the issuer PDF's consolidated statement pages directly, the sample also records:
- Current assets: EGP 963,711,013 (printed page 180).
- Current liabilities: EGP 438,625,849 (printed page 181).
- Net cash flow provided from operating activities: EGP 26,970,173 (printed page 186).

These additions make the current ratio calculable. The cash-flow statement's operating cash flow is recorded separately from its cash-flow closing balance. Capital expenditure is deliberately not added yet: the investment-activity table's extracted row alignment needs visual/source verification before the engine may calculate free cash flow. The consolidated profit-or-loss page also has inconsistent year headings, so it remains excluded pending verification.

## Egytrans FY2025 consolidated income-statement sample

The sample now includes the consolidated FY2025 income statement from the issuer's Annual Report 2025 (printed page 196): revenue EGP 1,228,391,710; gross profit EGP 253,936,688; operating profit EGP 74,250,080; and net profit EGP 129,700,580.

**Source-label exception:** the statement heading says the financial year ended 31 December 2025, but the table's comparative column headings are printed as 2024 and 2023. The sample admits only the first numeric column as FY2025 and records this discrepancy in `source_context`. The net profit figure is independently corroborated by the consolidated statement of changes in equity (printed pages 198–199), which records total profit of EGP 129,700,580 for FY2025 and EGP 204,561,193 for FY2024. The mislabelled second numeric column is not ingested.

This supports gross, operating and net margins, plus operating-cash-flow/net-profit conversion when combined with the previously admitted cash-flow statement. It does not resolve consolidated capex: the consolidated cash-flow statement's capex line is blank in the published extraction, and standalone capex must not be substituted. Free cash flow therefore remains unavailable.

Source: [Egytrans Annual Report 2025 — official investor reporting](https://ir.egytrans.com/Investors/FinancialReporting).


## Explicit statement quality flags

Statement documents may include an optional `quality_flags` array. The v1 validator accepts only the controlled values below and rejects unknown or duplicate flags:

- `acquisition_during_period`
- `consolidation_perimeter_changed`
- `year_over_year_comparability_limited`
- `pro_forma_disclosure_available`
- `weighted_average_share_count_required`
- `capex_cash_paid_unverified`
- `non_recurring_bargain_purchase_gain`

The metrics builder carries the union of the admitted documents' flags into each output group and exposes `comparability_warning`. This is a warning/provenance mechanism only: it does not adjust reported figures, create pro-forma results, or automatically change metric values.

The Egytrans FY2025 sample carries these flags because NOSCO was acquired on 11 September 2025 and consolidated only from that date. The audited report states NOSCO contributed EGP 263.7 million revenue and EGP 21 million profit after acquisition, and separately discloses hypothetical full-year additional revenue and profit. Those hypothetical amounts remain separate from reported results. The report also identifies a negotiated acquisition gain of EGP 70.953 million, which is material when interpreting FY2025 net profit and net margin. This is flagged as non-recurring; the engine does not mechanically subtract it from net profit because a defensible after-tax normalization would require the related tax treatment and attribution details.

Source: [Egytrans FY2025 audited acquisition note](https://www.ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/WEB-Annual-2025.pdf); [Egytrans FY2025 Finance Director's Statement](https://www.ir.egytrans.com/User/assets/img/Investors/Egytrans%20NOSCO%202025%20Annual%20Report.pdf#page=24).
