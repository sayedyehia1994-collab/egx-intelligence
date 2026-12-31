# Local private OHLCV import

**Status:** browser-only research utility with synthetic tests. It does not make a provider connection or admit data into the platform's official market-data pipeline.

## Purpose

The technical workspace now has a local CSV input so the owner can calculate descriptive technical indicators from an OHLCV file they already possess and are entitled to use. This provides a practical analysis path while external provider permissions and complete market coverage remain unresolved.

## Privacy and execution boundary

- The selected file is read with the browser File API and processed in the current page only.
- No upload, HTTP request, API key, server endpoint, browser storage, cache or repository write is used.
- Imported rows exist only in the page's JavaScript memory; clearing the panel or closing/reloading the page discards them.
- The feature is not connected to the scheduled refresh runner, shared archive, source selector, publication builder or public datasets.
- Users must only import files they have the right to use. The local tool does not grant source rights or verify a provider licence.

## Input contract

CSV must contain a header and at least one data row. Accepted date headers include `date`, `sessiondate`, `timestamp`, `datetime`, `time`, `ts` and `ts_ms`. Required numeric columns are `open`, `high`, `low` and `close`; `volume` is optional. Common short headers such as O/H/L/C/V are accepted. Symbol, currency and adjustment-basis columns are optional; if no symbol column exists, the user must enter a ticker label.

- one symbol per file;
- EGP only when currency is stated; if absent, the user may choose EGP or unknown and the UI warns that currency is unverified;
- one consistent adjustment label; no mixing raw and adjusted rows;
- dates may be YYYY-MM-DD, timezone-aware ISO timestamps, epoch seconds or epoch milliseconds;
- rows must already be unique and strictly chronological; no automatic sorting, deduplication, gap filling or fabricated sessions;
- prices must be positive and OHLC relationships internally consistent;
- volume, when present, must be a non-negative whole number.

Limits are 5 MB per file and 2,000 rows. This is a local research bound, not a provider quota or archive policy.

## Calculations

The imported bars are passed to the existing `EGXTechnicalEngine` after its validation gate. The page displays latest close, SMA 20/50, RSI 14, ATR 14, ADX 14 and relative volume 20, plus the most recent 20 observations. Missing history remains null; the module does not imply that a short file has a complete 50- or 200-session history.

The results are descriptive only. The feature does not verify official instrument identity, corporate-action adjustments, exchange-calendar completeness, price accuracy, source rights, or production trading eligibility. It does not generate trade orders or approved buy/sell signals.

## Tests

```sh
node --check assets/local-research-import.js
node scripts/test-local-research-import.mjs
```

Tests cover CSV quoting, header aliases, timezone and epoch dates, single-symbol/currency/adjustment boundaries, OHLCV integrity, chronology, row limits, technical-engine integration, and the absence of network or browser-storage calls.
