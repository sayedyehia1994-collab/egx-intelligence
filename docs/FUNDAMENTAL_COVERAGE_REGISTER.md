# Fundamental-analysis coverage register

**Repository:** `sayedyehia1994-collab/egx-intelligence`  
**Baseline inspected:** 2026-12-27  
**Legacy scanner snapshot as-of:** 2026-12-24  
**Source-backed statement period currently represented:** FY2025

## Executive status

Fundamental analysis is **partially implemented**. The broad 299-ticker file is a historical scanner-ratio snapshot, not a collection of issuer financial statements. The repository also contains a normalized statement contract, admission validator, metrics engine and four source-backed audited issuer samples. Those samples demonstrate the workflow; they do not establish market-wide statement coverage.

A machine-readable, per-ticker snapshot is stored in `data/reference/fundamental-coverage-register.json`. It records whether each legacy scanner field is present and whether a source-backed statement sample is ingested in this repository. Missing samples are not evidence that an issuer has not published statements.

## Legacy scanner snapshot coverage

| Field | Available / 299 |
|---|---:|
| Market capitalization | 242 |
| P/E | 81 |
| EPS | 93 |
| Dividend yield | 239 |
| EPS growth | 90 |
| Revenue growth | 94 |
| Net-income growth | 92 |
| P/B | 124 |
| ROE | 85 |
| Debt / equity | 200 |

Source: `data/legacy-snapshot/fundamentals.json`. Snapshot source is a scanner feed and as-of date is 2026-12-24. These ratios do not replace audited statements, and their accounting periods, calculation bases and point-in-time comparability are not equivalent to the normalized statement contract.

## Source-backed audited statement samples

| Ticker | Issuer | FY2025 basis | Documents ingested | Statement coverage |
|---|---|---|---:|---|
| ETRS | Egytrans | Consolidated | 3 | Income statement, balance sheet, cash flow |
| TMGH | TMG Holding | Consolidated | 3 | Income statement, balance sheet, cash flow |
| FWRY | Fawry | Consolidated | 3 | Income statement, balance sheet, cash flow |
| BONY | Bonyan | Standalone | 3 | Income statement, balance sheet, cash flow |

Total: 4 issuers, 12 normalized statement documents. The derived metrics index contains four issuer records. All four records are audited FY2025 samples, but Bonyan is standalone while the other three are consolidated; do not mix their ratios into a peer comparison without a valid basis gate.

Against the 299-name reference universe, the ingested audited sample is 4/299 (1.34%). This is a repository ingestion-coverage ratio, not a claim that only four issuers publish audited accounts.

## Existing accounting engine

- `scripts/validate-financial-statement.mjs` enforces provenance, canonical instrument identity, period, reporting basis, currency, unit scale, publication/audit metadata and line-item semantics.
- `scripts/normalize-financial-statement.mjs` uses a controlled exact-label dictionary. Unknown labels or duplicate mappings require manual review; it does not fuzzy-match or infer accounting meaning.
- `scripts/build-financial-metrics.mjs` calculates margins, current ratio, working capital, liabilities ratios, average-balance ROA/ROE when supported, operating-cash-flow ratios and FCF only when capex cash paid is verified.
- `scripts/audit-financial-reconciliation.mjs` and the derived reconciliation index provide arithmetic/issuer-specific checks.
- The statement contract keeps annual/interim periods and consolidated/standalone bases separate, and preserves missing values as unavailable rather than zero.

## Coverage gaps and controls

1. Build an issuer coverage register for the full 299-name reference universe with reporting periods, statement types, basis, currency, source URL, publication date, audit/review status, extraction status and page provenance.
2. Prioritize official EGX and issuer investor-relations reports; capture retrieval timestamp and original report reference.
3. Expand the normalized statement samples issuer by issuer. Do not fill gaps with scanner ratios or inferred values.
4. Keep annual, quarterly, half-year and nine-month periods distinct; do not compare YTD periods to a single quarter.
5. Keep consolidated and standalone statements separate.
6. Complete cash-flow bridges and FCF only where operating cash flow and cash capex are both source-backed and comparable.
7. Keep share counts, EPS, P/E, P/B and EV ratios blocked until price date, share count, corporate-action basis and reporting period are aligned.
8. Preserve quality flags for non-recurring gains, fair-value movements, acquisitions, NCI and changes in consolidation perimeter.
9. Keep sector peer comparisons blocked or qualified where sector classification, period, currency or reporting basis is not comparable.
10. Expose verified filing coverage, partial samples, scanner-only ratios and unavailable values separately in the UI.

## Immediate next batch

- Add the issuer-level coverage register fields and evidence states without inventing filing availability.
- Prioritize the next issuers using a transparent rule: verified identity, obtainable official FY2025 audited filing, full three-statement availability, then source extraction/reconciliation effort.
- Expand one issuer at a time; require the statement validator, metrics builder, reconciliation tests and UI provenance before counting an issuer as admitted.

**Definition of done:** every published fundamental metric links to an admitted statement, period, basis, unit, formula and source line item; missing values remain unavailable; comparisons are blocked when inputs are not comparable; and market-wide coverage is reported honestly.
