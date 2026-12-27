# Audit of the unofficial `egx` Python wrapper

**Review date:** 2026-12-27  
**Status:** source code inspected; endpoint behavior, completeness, and usage rights remain unverified.  
**Scope:** research-only assessment. This is not an approved market-data ingestion path.

## Package and source inspected

- PyPI project: https://pypi.org/project/egx/
- Public source repository: https://github.com/abed8080/egx
- Source file inspected: `egx/scraper.py`
- Package metadata identifies version 0.3.0, MIT license, and dependencies on `requests` and `pandas`.

The README explicitly describes the package as an **unofficial** API wrapper.

## What the code actually requests

The scraper constructs a GET request to:

`https://www.egx.com.eg/WebService.asmx/getIndexChartData`

with query parameters:

- `index`: selected index code, including `EGX30_TR`
- `period`: number of calendar days to look back
- `gtk=0`

It expects a JSON response and only renames two returned fields:

- `CDAY` → `datetime`
- `INDEX_VALUE` → `value`

It then parses the date and sorts rows ascending.

## Material limitations

1. **Not OHLC history:** the inspected implementation only exposes date and index value. It does not return open, high, low, close, change, or volume fields. It therefore cannot replace the EGX since-inception OHLC history export described in the official benchmark assessment.
2. **No full-history guarantee:** `period` is a calendar-day lookback, not a documented since-inception export or pagination mechanism. The code provides no completeness assertion, cursor handling, or expected-row-count check.
3. **Endpoint not documented by EGX in the inspected material:** the package calls an ASMX web-service method directly. The package source alone does not establish that this endpoint is a supported public API or that automated use is authorized.
4. **No source-data provenance:** the returned rows do not carry a source-file checksum, retrieval metadata, correction/version history, or licensing metadata.
5. **No integrity validation:** the wrapper sorts the dates but does not check duplicate dates, missing EGX sessions, malformed values, chronology before sorting, or reconciliation against official published values.
6. **Package license is not data license:** the package's MIT license covers the wrapper code; it does not grant rights to EGX market data, storage, public display, or commercial redistribution.
7. **No package provenance attestation was shown on the reviewed PyPI release page.** This is an additional supply-chain verification gap, not evidence of malicious behavior.

## Cross-check against the official benchmark candidate

The repository separately registers EGX30-TR as an official benchmark **candidate** in `data/reference/market-data-sources.json` under `egx30_tr_official_benchmark`, with its source assessment in `docs/EGX30_TR_BENCHMARK_RESEARCH.md`.

That assessment keeps the official series research-only until the complete official export (or a documented official endpoint) is obtained, validated, and cleared for the intended data use. The wrapper audited here is not a substitute: its inspected output is date/value-only, and its endpoint authorization and history completeness are unresolved. Do not use wrapper output to populate, reconcile, or mark the official benchmark candidate as ingested.

## Research conclusion

The wrapper may be useful as a **discovery lead for a date/value-only index series**, subject to endpoint and rights verification. It is not suitable as the production benchmark ingestion path in its current form and must not be used to claim that the full 4,331-row official OHLC history has been acquired or validated.

## Required next checks

1. Confirm with EGX whether `getIndexChartData` is an authorized endpoint and obtain written terms for automated retrieval, storage, display, and redistribution.
2. If permitted, run a small, rate-limited sample request and preserve the exact response, URL, timestamp, and SHA-256.
3. Compare a sample of dates and values with the official EGX30-TR since-inception page.
4. Test maximum available `period`, earliest available date, duplicate behavior, missing sessions, and whether historical values can be revised.
5. Keep this wrapper out of production until all checks pass.

## Decision

**Do not integrate the package into production or treat it as a validated data source.** Continue pursuing the official EGX Excel history export or an explicitly documented/licensed source. The official EGX30-TR benchmark remains a candidate only.


## Market-data quality baseline dependency (27 December 2026)

The first CI artifact for this audit (run [52110063897](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52110063897)) was generated from a base that predated the market-data status correction and therefore reported 0 pass / 240 review / 24 blocked. A direct artifact comparison against PR #29 confirmed that 96 tickers with no review reasons were mislabeled as review. The corrected full-universe baseline is PR #29 workflow [52028399704](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52028399704): **96 pass / 144 review / 24 blocked**, 1 invalid OHLCV bar, and 0 trade-eligible tickers. The PR is now based on the PR #29 correction branch so its next CI run can validate the wrapper audit against that corrected code. This audit remains documentation-only; it does not ingest wrapper data or authorize the unofficial endpoint.

### Push-run versus pull-request baseline (27 December 2026)

A later **push-triggered** validation run [52111913045](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52111913045) completed 105/105 steps, but its market-data artifact was generated from the research branch head without the PR #29 base correction and therefore again reported **0 pass / 240 review / 24 blocked**. This is a stale-base artifact and must not be interpreted as the pull-request result. The **pull-request** validation run [52111128055](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52111128055) used the PR #29 correction as its base and its downloaded artifact independently reports **96 pass / 144 review / 24 blocked**, 1 invalid OHLCV bar, and 0 trade-eligible tickers. For stacked research branches, use the pull-request merge-check artifact as the baseline acceptance evidence; a successful push run alone does not prove that the PR base was incorporated.

### Latest PR merge-check artifact verification (27 December 2026)

The current PR-triggered run [52112376898](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52112376898) produced market-data artifact [17977089210](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52112376898). The downloaded `market-data-quality.json` was independently inspected and reports **96 pass / 144 review / 24 blocked** across 264 tickers, with 1 invalid OHLCV bar and 0 trade-eligible tickers. ABUK is `pass` with no review reasons; BIDI remains blocked with the invalid bar. This confirms the corrected PR merge-check baseline for this run. At the time of inspection, the overall workflow was still in progress (46 of 104 steps completed); this artifact check is not a claim that the full CI run has completed successfully. The separate push-triggered run [52112370653](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52112370653) still produced the stale **0 pass / 240 review / 24 blocked** artifact, so push-run output must not be substituted for the PR merge-check artifact.
