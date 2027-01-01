# EGX ticker identity reconciliation

## Purpose
Reconcile imported source symbols against an explicitly captured Egyptian Exchange listed-securities directory without guessing identity from company names.

## Input contract
Provide a UTF-8 JSON capture with this shape:

```json
{
  "source_url": "https://beta.egx.com.eg/en/listed/stocks",
  "retrieved_at": "2026-12-26T10:00:00+02:00",
  "capture": {
    "sha256": "<64-hex SHA-256 calculated from retained original capture bytes>",
    "source_document_path": "evidence/egx-listed-stocks-response.bin",
    "normalization_method": "<documented extraction or mapping method>",
    "normalizer_version": "<version of the extraction/mapping procedure>",
    "normalized_securities_sha256": "<64-hex SHA-256 of canonicalized securities[] rows>",
    "page_count": 14,
    "pages_captured": 14,
    "reported_total": 268,
    "pages": [
      { "page_number": 1, "row_count": 20 },
      { "page_number": 2, "row_count": 20 },
      { "page_number": 3, "row_count": 20 },
      { "page_number": 4, "row_count": 20 },
      { "page_number": 5, "row_count": 20 },
      { "page_number": 6, "row_count": 20 },
      { "page_number": 7, "row_count": 20 },
      { "page_number": 8, "row_count": 20 },
      { "page_number": 9, "row_count": 20 },
      { "page_number": 10, "row_count": 20 },
      { "page_number": 11, "row_count": 20 },
      { "page_number": 12, "row_count": 20 },
      { "page_number": 13, "row_count": 20 },
      { "page_number": 14, "row_count": 8 }
    ]
  },
  "securities": [
    {
      "reuters_code": "ABUK.CA",
      "isin": "EGS38191C010",
      "company_name": "Abou Kir Fertilizers",
      "page_number": 1
    }
  ]
}
```


The JSON example is abbreviated for readability. A real capture must include all 268 row objects (not just the sample row), with the actual `page_number` on each row; per-page `row_count` values must be computed from those captured rows, not copied from this example.

The capture must come from an approved HTTPS EGX hostname, preserve a timezone-aware retrieval timestamp and source URL, and retain the original response/export bytes separately from the normalized JSON. The CLI reads those original bytes and recomputes SHA-256; a supplied digest is rejected unless it matches the retained bytes exactly. It also requires a documented normalization method/version and recomputes a second SHA-256 over the canonicalized normalized `securities[]` rows. This second digest detects edits to the normalized rows and makes the exact normalized dataset identifiable. `pages_captured` must equal `page_count`; every captured row must carry its original `page_number`; each page must have a declared row count matching the actual captured rows on that page; and the sum must equal `reported_total`. A partial capture, unapproved hostname, missing checksum, or timestamp without timezone is rejected. The capture object must also include `source_document_path`, a repository-relative path to the retained original response/export bytes. The reconciler carries this path and the measured `capture_byte_length` into its report. The market-data admission gate independently re-opens that exact file and recomputes both SHA-256 and byte length; missing files, unsafe paths, symlink escapes, and changed bytes block admission. A hash string and a normalized-row digest without the retained original bytes are not sufficient provenance. These two digests do not, by themselves, prove that the normalized rows were correctly extracted from the raw response. The normalization method/version must describe the actual approved extraction procedure, and the raw source must be independently re-parsed or reviewed against the normalized rows before production admission. Do not manually fill missing identifiers from a third-party name match.

## Run
```sh
node scripts/reconcile-ticker-identities.mjs \
  --master data/reference/ticker-master.json \
  --directory /path/to/egx-listed-securities.json \
  --capture /path/to/original-egx-directory-response.bin \
  --out /path/to/ticker-identity-reconciliation.json
```

## Status meanings
- `verified_exact_reuters_and_isin`: exact Reuters code plus syntactically valid EGS ISIN in the official capture. This is a candidate identity match, not yet full share-class certification.
- `exact_code_missing_valid_isin`: exact code exists but ISIN is absent or malformed; blocked.
- `ambiguous_duplicate_official_code`: official capture repeats a Reuters code; blocked.
- `ambiguous_duplicate_isin`: one ISIN is assigned to multiple official Reuters codes; blocked to prevent share-class collisions.
- `exact_code_missing_valid_isin`: also covers malformed or ISO 6166 checksum-invalid Egyptian ISINs.
- `not_in_current_official_directory`: no exact code match; could be delisted, stale, alternate security class or a source alias. Never infer from company name.

Official securities not represented in the imported source master are listed separately in `unlinked_official_reuters_codes`.

## Safety
This tool does not update the ticker master or open trading eligibility. It creates an auditable reconciliation report only. Before production identity approval, verify ISIN-to-share-class uniqueness, listing status and historical effective dates from official records. A search-indexed EGX directory observation reviewed on 2026-12-29 reported 268 listed stocks; a separate live page-open returned `Last Updated: N/A` and zero rows. Treat 268 as an unverified target count, not as a captured or currently confirmed directory total. The imported scanner master has 299 source symbols, so counts are not expected to match one-for-one.
