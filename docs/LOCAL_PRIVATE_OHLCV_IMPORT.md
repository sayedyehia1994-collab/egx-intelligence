# Local private OHLCV import

**Status:** implemented on a feature branch; browser-only research use. Imported datasets can remain in page memory or be explicitly saved in local IndexedDB.

## Purpose
The technical research page accepts a user-selected CSV file and passes validated bars to the existing `EGXTechnicalEngine`. This is a local analysis path, not a market-data provider or official ingestion pipeline.

## Privacy and rights boundary
- The file is read with the browser File API and processed locally.
- No network upload, provider connection, API key, server endpoint, or repository write is used.
- By default, imported rows remain in page memory. The user must explicitly choose **حفظ مجموعة البيانات محليًا** to persist a dataset in IndexedDB for the same browser profile and site origin.
- Saved records contain normalized bars, provenance, and import metadata in one IndexedDB record/transaction. The original CSV file is not stored. The SHA-256 value fingerprints the original UTF-8 CSV text at import time; after saving, the browser can validate only that the digest is well-formed, not recompute it from the normalized bars. It is therefore provenance metadata, not a cryptographic integrity proof of the stored record.
- Saved datasets can be listed, reloaded for recalculation, or explicitly deleted from that browser. Re-importing the exact same file for the same ticker is rejected as a duplicate; no existing record is silently overwritten. They are not synchronized, encrypted by this feature, backed up, or shared across devices/browsers.
- The saved-dataset list revalidates each stored record's OHLCV bars, ticker, SHA-256 field format, and coverage metadata. Records that fail are quarantined from analysis/reload but remain deletable locally; one damaged record does not hide the other saved datasets.
- Clearing site data/browser storage may delete saved datasets.
- The tool is not connected to scheduled refresh, source selection, shared archives, publication builder, or public datasets.
- The user must have rights to use the selected file. Importing does not establish or grant rights.
- Source label, optional URL, and notes are recorded for provenance; they are not independently verified.

## Input contract
- CSV only; maximum 5 MB and 2,000 data rows.
- Delimiters: comma, semicolon, or tab; quoted fields and UTF-8 BOM are supported within individual lines. Quotes must wrap a complete field; stray quotes and characters after a closing quote are rejected. Multiline quoted fields are not supported.
- Required columns: date, open, high, low, close, and volume. Header aliases include O/H/L/C/V and common date/symbol labels.
- Dates must be exact calendar dates in YYYY-MM-DD format.
- One ticker, one currency, and one adjustment basis per file. If ticker is absent, the user must enter it. Currency and adjustment may remain unknown.
- Numeric fields use unambiguous dot-decimal notation; thousands separators and locale-dependent numeric formats are rejected.
- Rows must already be unique and strictly chronological; no sorting, deduplication, gap filling, or fabricated sessions.
- Prices must be positive and OHLC relationships internally consistent. Volume is mandatory and must be a non-negative safe integer; missing, fractional, negative, or unsafe-integer values are rejected.
- Mixed ticker/currency/adjustment rows are rejected.

## Calculations
Validated bars are passed to `EGXTechnicalEngine.calculate`. The latest row displays SMA 20/50, RSI 14, ATR 14, ADX 14, and relative volume 20. Insufficient history remains null / "غير متاح". The import result includes row count, coverage dates, latest close, and SHA-256 digest of the selected file text.

## Limitations
The tool does not verify official instrument identity, currency, adjustment correctness, exchange calendar completeness, source rights, or price accuracy. It does not produce trade instructions or production signals. IndexedDB is local browser storage, not an approved central data store or source-rights approval.

## Tests
```sh
node --check assets/local-research-import.js
node scripts/test-local-research-import.mjs
node scripts/test-technical-engine.mjs
```
Tests use synthetic fixtures only; no live EGX market data is embedded. Node tests exercise parsing, validation, and IndexedDB behavior through a deterministic in-memory test double. A separate GitHub Actions Chromium test exercises the actual browser File API, Web Crypto SHA-256, real IndexedDB save/list/integrity-check/load/recalculation/duplicate-rejection/delete lifecycle. This browser test validates technical behavior only; it does not establish EGX data coverage, source rights, exchange-calendar completeness, or production readiness.
