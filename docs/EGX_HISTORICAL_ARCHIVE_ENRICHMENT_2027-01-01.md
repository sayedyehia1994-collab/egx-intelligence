# EGX historical archive enrichment — source discovery and data contracts
Date: 2027-01-01
Branch: research/archive-enrichment-source-discovery-2027-01-01
Status: research-only; no market data or issuer documents admitted.

## Scope
This increment establishes a verifiable collection plan and canonical record contracts for the archive gaps:
1. Corporate actions and price-impacting issuer events.
2. Current and historical instrument universe, including delisted instruments and ticker/ISIN changes.
3. Issuer disclosures.
4. Financial statements and derived fundamental metrics.
5. Source rights by distinct use: collect, store, process, display, redistribute.

It does not change production data, the existing source-permission decisions, the legacy price archive, the Pages artifact, or any deployment.

## Source observations made on 2027-01-01
| Source | Observed content | What this supports | What it does not prove |
|---|---|---|---|
| EGX listed stocks directory | Search-indexed result showed 269 listed securities; direct page open showed Last Updated N/A and zero rows | The official directory is the primary current-universe discovery surface | 269 is not a verified current count; the direct page response is not a complete capture |
| EGX Media Center / News Center | Official page exposes filters for disclosures, financials, listing and members; indexed content showed issuer financial-result notices | Official discovery path for issuer filings and listing notices | Search snippets are not retained original filing bytes or proof of complete historical pagination |
| Issuer investor-relations pages | MOED investor page publicly lists financial statements and reports across 2013–2026, plus quarterly shareholder/board reports | Issuer IR can fill issuer-specific historical gaps; archive coverage varies by issuer | One issuer's page does not prove market-wide coverage; automated collection, long-term storage, processing and republication rights are not established |
| FRA / MCDR official sites | Registered in the existing source registry as official regulatory / market-infrastructure candidates | Candidate primary evidence for capital approvals, distributions and corporate actions | No automated retrieval, storage, processing, display or redistribution permission is currently recorded |

### Exact discovery URLs
- EGX listed securities: https://beta.egx.com.eg/en/listed/stocks
- EGX News Center / financials tab: https://beta.egx.com.eg/en/media-center?tab=financials
- EGX corporate disclosures navigation: https://beta.egx.com.eg/en/media-center
- FRA: https://fra.gov.eg/
- MCDR: https://www.mcdr.com.eg/
- Example issuer IR archive (MOED): https://www.moed.com.eg/investors

## Rights boundary
The current source-permission registry uses independent keys for collect, store, process, display and redistribute. The official EGX, FRA, MCDR and issuer-IR sources are currently denied for these uses because written scope-specific permission is not on file. This work therefore records public discovery metadata and URLs only; it does not download, retain or republish source documents or market data.

Do not change a permission from denied to approved based on public accessibility, robots behaviour, a search result, a browser-visible PDF, or an assumption that issuer-publication implies downstream republication rights. Approval evidence must meet the existing registry contract (retained evidence, URL, SHA-256, reviewer, date, exact scope and exact uses).

## Canonical archive contracts

### A. Instrument identity and lifecycle
Use a stable internal instrument ID; never use ticker or issuer name as the primary key.
Required fields:
- instrument_id
- issuer_id
- legal_name
- security_class / share_class
- isin (nullable until verified)
- exchange_code and vendor aliases with effective_from / effective_to
- listing_status: listed | suspended | delisted | matured | cancelled | unknown
- listing_date, suspension intervals, delisting_date (nullable)
- source_record_ids, evidence URLs, observed_at, known_at
- identity_confidence and unresolved_reason

Historical ticker changes and share-class changes must be represented as effective-dated intervals, not overwritten in place. A current directory omission is not evidence of delisting. Historical lifecycle status requires a dated EGX listing/delisting decision or equivalent primary record.

### B. Corporate actions
One event per legally distinct action, with event identity separate from price-adjustment calculation.
Required fields:
- event_id, instrument_id, issuer_id, event_type
- announcement_date/time, board_or_assembly_date
- ex_date, record_date, payment_date, execution_date (each nullable and distinct)
- ratio_numerator / ratio_denominator for splits, bonus shares or consolidation
- cash_amount_per_share and currency for cash distributions
- rights_ratio, subscription_price and subscription_window for rights issues
- nominal_value_before / nominal_value_after
- issued_capital_before / issued_capital_after / shares_before / shares_after
- event_status: proposed | approved | record_date_set | executed | cancelled | corrected | unknown
- source_document_id, source URL, SHA-256 when retention is authorized
- effective_at, known_at, reviewer, validation status

Never infer an ex-date from an announcement date. Never adjust OHLCV until the action's execution and effective terms are corroborated. Keep raw prices immutable; write adjusted series as a separate versioned derivation with formula, factors, event IDs and input hashes.

### C. Issuer disclosures
Store metadata separately from document bytes:
- disclosure_id, issuer_id, instrument_id(s) where explicit
- disclosure_type, title, publication_timestamp, event/effective date
- source, source URL, document identifier, language, attachment count
- correction/supersedes relationship
- evidence hash and retained path only if storage permission is approved
- rights state per use

Disclosure categories should include financial results, board/EGM/AGM resolutions, capital changes, dividends, material contracts, related-party transactions, litigation/regulatory actions, treasury shares, insider transactions, trading halts/resumptions and listing/delisting decisions.

### D. Financial statements
One record per document, entity scope and reporting period. Do not merge standalone and consolidated statements.
Required dimensions:
- issuer_id, instrument_id, fiscal_period_start/end, publication_timestamp
- statement_basis: standalone | consolidated
- period_type: quarterly | half_year | nine_month | annual | other
- accounting_standard, currency, unit_scale, audit_status
- statement_type: balance_sheet | income_statement | cash_flow | equity_changes | notes | auditor_report
- comparative_periods, restatement/correction linkage
- source_document_id, source URL, evidence hash, rights state

Preserve the original reported units and sign conventions. Normalize into a separate analytical layer only after period, currency, unit, scope and accounting basis have been checked.

### E. Fundamental metric layer
Each metric observation must carry issuer/instrument ID, period end, statement basis, formula version, source line-item references, currency/unit, calculation timestamp, and comparability status.
Initial metrics:
- EPS = profit attributable to ordinary shareholders / weighted-average ordinary shares (respecting basic vs diluted).
- P/E = point-in-time price / compatible trailing or forward EPS; null if EPS is non-positive or incompatible.
- Book value per share = equity attributable to ordinary shareholders / period-end ordinary shares.
- P/B = point-in-time price / book value per share; null when denominator is non-positive.
- ROE = profit attributable to ordinary shareholders / average attributable equity.
- ROA = profit after tax / average total assets (label denominator convention explicitly).
- Gross, operating and net margins = corresponding profit measure / revenue.
- Current ratio = current assets / current liabilities.
- Debt/equity = explicitly defined interest-bearing debt / equity; do not silently substitute total liabilities.
- Operating cash-flow margin = net cash from operating activities / revenue.
- Free cash flow = operating cash flow minus capital expenditure, with capex sign convention normalized and documented.

Never calculate a ratio across incompatible standalone/consolidated scopes, currencies, fiscal periods or restated bases. Missing, zero and not-applicable values remain distinct. Negative or non-positive denominators must trigger metric-specific null/review rules, not fabricated values.

## Coverage and quality reports
Coverage must be reported at issuer/instrument × fiscal period × dataset level:
- current directory capture completeness (page count, rows, timestamp, original bytes and digest)
- historical universe coverage by listing interval
- event coverage by event type and instrument
- disclosure coverage by type and year
- statement coverage by basis, period type and statement type
- fundamental metric availability and comparability
- rights status for each source/use

A global count is not a substitute for per-instrument coverage. Missing evidence is an explicit state; do not infer that no event occurred.

## Next executable work
1. Obtain an approved, complete EGX directory capture and reconcile exact code + checksum-valid ISIN against the ticker master.
2. Build a dated historical listing/delisting decision ledger from official EGX notices; keep unresolved legacy symbols in a quarantine queue.
3. Populate event metadata only from event-specific primary evidence, retaining separate announcement/effective/record/payment dates.
4. Build an issuer-by-issuer IR source locator, starting with official EGX News Center records and then verified issuer domains.
5. Request or verify scope-specific written permissions before automated collection, durable retention, processing, platform display or redistribution.
6. Once evidence and rights gates pass, ingest document bytes, hash them, parse statements, and run cross-period accounting and identity validations.

## Validation status
- Source discovery: completed for the URLs and observations listed above.
- Full listed-universe capture: not completed; the live page open was empty and search-indexed count was inconsistent.
- Historical listed/delisted universe: not completed.
- Corporate-action archive: not populated by this increment.
- Disclosure and financial-document bytes: not ingested by this increment.
- Fundamental metric backfill: not run.
- Rights approvals: none added or inferred.
- Production admission / publication: not performed.
