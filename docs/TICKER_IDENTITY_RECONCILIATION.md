# EGX ticker identity reconciliation

## Purpose
Reconcile imported source symbols against a complete, explicitly captured Egyptian Exchange listed-securities directory without guessing identity from company names.

## Input contract
Provide a UTF-8 JSON capture with this shape:

```json
{
  "source_url": "https://beta.egx.com.eg/en/listed/stocks",
  "retrieved_at": "2026-12-26T10:00:00+02:00",
  "pagination": {
    "total_pages": 1,
    "captured_pages": [1],
    "rows_per_page": 20,
    "page_row_counts": [1],
    "reported_total": 1
  },
  "securities": [
    {
      "reuters_code": "ABUK.CA",
      "isin": "EGS38191C010",
      "company_name": "Abou Kir Fertilizers"
    }
  ]
}
```

The one-row example is a valid minimal fixture. The official directory snapshot observed on 2026-12-28 reported 268 securities across 14 pages; capture-time values must be read from the live official page and must not be copied blindly. The sum of page row counts and the number of captured security rows must both equal the directory reported total.

Every Egyptian ISIN must pass its ISO 6166 Luhn check digit, have a numeric final check digit, and be unique within the captured directory. A syntactically plausible ISIN is not sufficient.

The capture must use HTTPS on beta.egx.com.eg and the official English or Arabic listed-stocks path. It must preserve a timezone-aware retrieval timestamp and record every numbered page and its row count in order. A partial first-page extract, third-party mirror, manually assembled name list, or count mismatch is rejected before reconciliation.

### English/Arabic directory consistency

The English and Arabic EGX directory routes are separate source views, not interchangeable page sets. On 2026-12-28, both search-visible official pages reported 268 listed securities and 14 pages, but their first-page rows differed: the English view began with ZMID.CA / EGS21171C011, while the Arabic view included TALM.CA / EGS597R1C017 and EGX30ETF.CA / EGS69491M015. Equal totals therefore do not establish equal membership or ordering.

Capture all pages for a reconciliation from one locale route only. Do not combine English and Arabic pages to fill missing rows, and do not use index-constituent exports or the listed-company classification page as substitutes for the complete All Listed Securities directory. If the official site cannot provide a complete, internally consistent page set from one locale, stop and record the capture as blocked; do not reconcile the partial set.

Official views checked: https://beta.egx.com.eg/en/listed/stocks and https://beta.egx.com.eg/ar/listed/stocks. The observed counts and examples are dated evidence, not permanent directory constants.

### Capture-accessibility check (2026-12-28)

A fresh retrieval check found an important distinction between discovery and a valid capture:

- The official English and Arabic routes, when opened as ordinary page content, exposed the directory shell but no readable rows or pagination state (the rendered extraction showed `0` rows / `N/A` last-updated).
- Search-indexed snapshots of those same official routes exposed 20 first-page rows, the reported total of 268, and the label `Page 1 of 14` / `صفحة 1 من 14`.
- Targeted searches for official page 2, page 3, and the Arabic page-2 label did not return independently retrievable page snapshots.

These indexed first-page snapshots are useful evidence that the directory exists and that the two locale views differ, but they are not a reproducible capture of all 14 pages. They do not expose a verifiable pagination request, a complete ordered page set, or page-by-page row counts. Consequently they must not be converted into a reconciliation input or used to claim complete coverage. The capture remains blocked until the official site provides a reproducible, internally consistent full-page export or a directly verifiable pagination mechanism.

## Run

```sh
node scripts/reconcile-ticker-identities.mjs --master data/reference/ticker-master.json --directory /path/to/egx-listed-securities.json --out /path/to/ticker-identity-reconciliation.json
```

## Status meanings
- `verified_exact_reuters_and_isin`: exact Reuters code plus checksum-valid, unique EGS ISIN in the official capture. This is an identity candidate only; security type and common-share status remain unclassified until independently verified.
- `exact_code_missing_valid_isin`: exact code exists but ISIN is absent, malformed, has a non-numeric check digit, or fails the ISO 6166 Luhn check digit; blocked.
- `ambiguous_duplicate_official_code`: official capture repeats a Reuters code; blocked.
- `ambiguous_duplicate_official_isin`: multiple Reuters codes share the same checksum-valid ISIN in the official capture; blocked.
- `not_in_current_official_directory`: no exact code match; could be delisted, stale, alternate security class or a source alias. Never infer from company name.

Official securities not represented in the imported source master are listed separately in `unlinked_official_reuters_codes`.

## Instrument classification
The EGX page is titled **All Listed Securities**, even though its route is `/listed/stocks`. Its reported total of 268 is not proof that all rows are ordinary common shares; fund/ETF units and other security types may appear. This reconciler therefore marks exact matches as `unclassified_official_listed_security`. Do not promote them to common-share identities or production eligibility until security type, market segment, issuer, share class and effective listing status are checked against official evidence.

## Safety
This tool does not update the ticker master or open trading eligibility. It creates an auditable reconciliation report only. The imported scanner master has 299 source symbols, so its count is not expected to match the official directory one-for-one. Even a successful exact Reuters/ISIN match does not prove historical listing continuity, point-in-time universe membership, data rights or corporate-action-adjusted price basis.
