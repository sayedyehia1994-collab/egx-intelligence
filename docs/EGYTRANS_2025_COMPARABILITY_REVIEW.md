# Egytrans FY2025 Comparability Review

## Purpose

This review records material comparability limitations discovered while building the source-grounded FY2025 consolidated accounting sample for Egytrans (ETRS.CA, ISIN EGS42051C010). It is a data-governance note, not an investment recommendation.

## Verified corporate event

The audited FY2025 annual-report notes state that Egytrans completed the acquisition of 99.9% of NOSCO on **11 September 2025**. NOSCO was therefore included in the consolidated results only from the acquisition date through 31 December 2025.

The same note reports that, for this post-acquisition period, NOSCO contributed:

- EGP 263.7 million of revenue.
- EGP 21 million of profit.

The annual report also discloses an illustrative full-year contribution had the acquisition been completed at the beginning of January 2025:

- Approximately EGP 472 million of additional operating revenue.
- Approximately EGP 57 million of additional net profit.

These are pro-forma disclosures, not reported FY2025 consolidated results. They must not be silently added to the audited statement values.

Primary source: [Egytrans Annual Report 2025 – acquisition of NOSCO note](https://www.ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/WEB-Annual-2025.pdf)

## Consequences for the metrics engine

### Ratios that are currently admissible

The FY2025 sample has three validated consolidated statements (income statement, balance sheet and cash flow). The GitHub Actions artifact for the sample confirms:

- Gross margin: 20.67%.
- Operating margin: 6.04%.
- Net margin: 10.56%.
- Current ratio: 2.20x.
- Total liabilities / total equity: 0.473x.
- Operating cash flow / net profit: 20.79%.

These are ratios of the reported FY2025 consolidated figures. Because the group perimeter changed during the year, they should carry a comparability warning and should not be interpreted as a clean like-for-like trend against FY2024. The audited acquisition note also records a negotiated bargain-purchase gain of EGP 70.953 million recognized in profit or loss. This is material and non-recurring; reported net margin is not a pure recurring margin. The engine does not subtract it to create adjusted net profit because the required tax and attribution bridge has not been established.

### ROA and ROE remain unavailable

Do not calculate FY2025 ROA or ROE by simply averaging FY2024 closing assets/equity with FY2025 closing assets/equity. The annual report says total assets increased 71.8% to approximately EGP 1,641 million and identifies NOSCO consolidation as a major driver. The opening and closing balance-sheet perimeters are therefore not comparable on a simple average basis.

A future ROA/ROE implementation needs a defensible acquisition-adjusted denominator (or a clearly labeled pro-forma method), and must distinguish reported net profit attributable to the group from profit attributable to owners of the parent.

### EPS and per-share valuation need a separate share-count bridge

The annual report explains that shares issued in the NOSCO transaction entered the weighted-average share count only from the capital increase registration in late September 2025. Therefore, year-end shares outstanding cannot be substituted for the FY2025 weighted-average share count. EPS, P/E and related valuation fields remain out of scope until the share-count and corporate-action bridge is source-grounded.

## Capex and free cash flow

The annual report's management discussion discloses FY2025 capital expenditure of approximately EGP 85 million. However, the consolidated cash-flow statement line for payments to acquire property, plant and equipment, projects under construction and intangible assets is blank in the source table currently admitted to the sample.

The EGP 85 million narrative disclosure is not automatically interchangeable with the cash paid during the year for the precise consolidated cash-flow line. Accordingly:

- Do not populate `capex_outflow` from the narrative amount without a source-level bridge.
- Keep free cash flow as `unavailable` in the machine metrics output.
- Revisit only after the audited note/cash-flow detail establishes the cash-paid amount and scope.

## Data-quality flags recommended for future ingestion

For this issuer-period, retain explicit flags rather than hiding these limitations:

- `acquisition_during_period`: true.
- `acquisition_date`: 2025-09-11.
- `consolidation_perimeter_changed`: true.
- `year_over_year_comparability_limited`: true.
- `pro_forma_disclosure_available`: true, but separate from reported figures.
- `weighted_average_share_count_required`: true.
- `capex_cash_paid_unverified`: true.\n- `non_recurring_bargain_purchase_gain`: true.

These flags are now carried as controlled optional metadata on the three FY2025 statement documents and surfaced by the metrics output. They do not alter any reported value.

## Source references

1. [Egytrans Annual Report 2025 – audited consolidated statements and notes](https://www.ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/WEB-Annual-2025.pdf)
2. [Egytrans NOSCO 2025 Annual Report – Finance Director's Statement](https://www.ir.egytrans.com/User/assets/img/Investors/Egytrans%20NOSCO%202025%20Annual%20Report.pdf#page=26)


## Non-recurring acquisition gain

The audited acquisition note records a negotiated acquisition gain of **EGP 70.953 million** in the consolidated statement of profit or loss. This gain is distinct from recurring sales and operating performance and materially affects the interpretation of reported FY2025 net profit and net margin.

The sample carries the controlled `non_recurring_bargain_purchase_gain` quality flag. The metrics engine surfaces the flag but does not subtract the gain from net profit: a reliable adjusted after-tax result requires the related tax treatment and profit attribution bridge. The gain is not treated as cash operating profit or used to manufacture an adjusted earnings figure.

Source: [Egytrans FY2025 audited acquisition note](https://www.ir.egytrans.com/User/assets/img/Investors/Reportes%20Content/Annual%20Reports/Allanualimgsandpdf/WEB-Annual-2025.pdf#page=291).
