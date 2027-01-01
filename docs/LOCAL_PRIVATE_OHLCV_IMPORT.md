# Local private OHLCV import

**Status:** implemented on a feature branch; browser-page memory only; research use only.

## Purpose
The technical research page accepts a user-selected CSV file and passes validated bars to the existing `EGXTechnicalEngine`. This is a local analysis path, not a market-data provider or official ingestion pipeline.

## Privacy and rights boundary
- The file is read with the browser File API and processed in the current page only.
- No network upload, provider connection, API key, server endpoint, browser storage, cache, or repository write is used.
- Rows remain in JavaScript memory only; reload or page close discards them.
- The tool is not connected to scheduled refresh, source selection, shared archives, publication builder, or public datasets.
- The user must have rights to use the selected file. Importing does not establish or grant rights.
- Source label, optional URL, and notes are recorded in the result for provenance; they are not independently verified.

## Input contract
- CSV only; maximum 5 MB and 2,000 data rows.
- Delimiters: comma, semicolon, or tab; quoted fields and UTF-8 BOM supported.
- Required columns: date, open, high, low, close. Volume is optional. Header aliases include O/H/L/C/V and common date/symbol labels.
- Dates must be exact calendar dates in YYYY-MM-DD format.
- One ticker, one currency, and one adjustment basis per file. If ticker is absent, the user must enter it. Currency and adjustment may remain unknown.
- Numeric fields use unambiguous dot-decimal notation; thousands separators and locale-dependent numeric formats are rejected.
- Rows must already be unique and strictly chronological; no sorting, deduplication, gap filling, or fabricated sessions.
- Prices must be positive and OHLC relationships internally consistent. Volume, when present, must be a non-negative whole number.
- Mixed ticker/currency/adjustment rows are rejected.

## Calculations
Validated bars are passed to `EGXTechnicalEngine.calculate`. The latest row displays SMA 20/50, RSI 14, ATR 14, ADX 14, and relative volume 20. Insufficient history remains null / "غير متاح". The import result includes row count, coverage dates, latest close, and SHA-256 digest of the selected file text.

## Limitations
The tool does not verify official instrument identity, currency, adjustment correctness, exchange calendar completeness, source rights, or price accuracy. It does not produce trade instructions or production signals. No persistent dataset management is implemented in this version.

## Tests
```sh
node --check assets/local-research-import.js
node scripts/test-local-research-import.mjs
node scripts/test-technical-engine.mjs
```
Tests use synthetic fixtures only; no live EGX market data is embedded.
