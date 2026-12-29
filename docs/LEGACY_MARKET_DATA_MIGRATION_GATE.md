# Legacy market-data dependency: migration gate

**Status:** blocked pending data-rights and provenance verification  
**Reviewed:** 2026-12-27  
**Scope:** remove the research workflow's runtime dependency on the legacy published-site repository without weakening historical validation or silently changing the dataset.

## Executive finding

The current research workflow is not self-contained in `egx-intelligence`. Its validation job checks out `sayedyehia1994-collab/egx-screener-site@main` into `legacy-data`, and all factor, strategy, portfolio, corporate-action-window and data-quality jobs read that directory.

The approved repository contains small legacy snapshot JSON files, ticker/reference registers and research scripts, but **does not contain the per-ticker historical `chart-data/*.json` archive** used by the current backtests. Its recursive tree at the reviewed PR39 head contains 115 paths and no CSV or per-ticker OHLCV archive. Therefore changing only the `source_repository` label or removing the checkout would make the pipeline non-reproducible; it would not migrate the data.

## Verified inventory

| Item | Observed |
|---|---:|
| Legacy repository size reported by GitHub | 61,940 KB |
| `chart-data/*.json` files | 264 |
| Combined size of those 264 files | 13,147,897 bytes |
| Shared chart date index | 1,938 EGX sessions |
| Chart archive coverage documented by the lab | 2019-01-02 to 2026-12-24 |
| Research universe in current artifacts | 264 ticker files |

The current PR39 CI run explicitly checked out `egx-screener-site@main` and invoked the research scripts with `--input-dir legacy-data`. Its generated reports correctly identify that repository as their source.

## Rights and provenance constraint

The legacy `scripts/fetch_history.py` identifies Mubasher Info as the source for its daily history endpoint and states that its terms permit personal use with attribution, while commercial use requires written permission. The same script preserves a source note in its output. The legacy archive register says the Mubasher series is already back-adjusted for actions known to that provider; applying the register factors again would double-count. However, sampled `chart-data/AALR.json` and `chart-data/COMI.json` files contain only parallel `i/o/h/l/c/v` arrays and no per-file source, retrieval timestamp, licensing or adjustment metadata. The shared index has 1,938 dates, while those two tickers contain 1,793 and 1,937 observations respectively. Therefore the archive's per-ticker lineage and missing-bar semantics are not self-describing and must be reconstructed from versioned source documentation and validated before migration.

The legacy `SOURCE.md` separately describes a hybrid daily-session chain: EGX market table for close and volume, TradingView Egypt screener tape for high/low, and a per-name agreement gate. These provenance paths must not be collapsed into one generic "EGX data" label.

This repository does not contain evidence of written commercial redistribution rights for the Mubasher history. Public accessibility of the legacy GitHub repository is not proof of a license to copy, redistribute, or commercially display the underlying vendor data.

## Additional archive-integrity risk discovered

The legacy repository's own `scripts/build-archive.py` says the existing `chart-data/*.json` store has no recorded source and reports an audit finding of 14,966 frozen bars (zero-volume bars repeating the prior close) plus missing corporate-action handling. These are source-code comments describing the prior audit; the underlying full rebuild output is not present in the public repository and this count has not been independently reproduced in this migration review.

The same builder's proposed source priority is per session: EGX bulletin first, Mubasher history second from 2019-01-02, then the published session tape. It assigns a source label to each built bar. But `scripts/export-chart-data.py` strips those per-bar source labels and writes only `i/o/h/l/c/v` arrays. The public chart files therefore cannot prove which provider supplied any individual observation or which adjustment basis applied.

The `build-archive.py` / `export-chart-data.py` path is not itself evidence that the currently published chart archive was rebuilt from those sources. The separate `archive-rebuild` branch is documented as unpublished and explicitly excluded from the approved snapshot. Do not treat its proposed outputs as validated production history.

## Safe migration decision

**Do not bulk-copy the 264 raw ticker histories into this repository yet.** First establish one of:

1. Written permission that explicitly covers the intended storage, internal research, public display and/or redistribution use; or
2. A replacement source with documented rights for the intended use, full historical coverage, delisted instruments, corporate actions and reproducible retrieval.

After rights are established, migrate in a controlled, auditable sequence:

1. Freeze the exact source revision and archive manifest; record per-file SHA-256, byte size, ticker, date coverage, source and adjustment basis. Because chart files have no embedded provenance metadata, create a signed-off lineage map per dataset generation and do not infer source/adjustment basis from field names.
2. Import the permitted raw payloads into a dedicated `data/market-history/raw/` location in this repository, or into an approved versioned data store whose immutable version is pinned by CI.
3. Preserve the original 264-file set and date index byte-for-byte for a baseline comparison; do not silently normalize or re-adjust during import.
4. Add a manifest validator for file count, checksums, duplicate dates, sorted dates, OHLCV shape, source attribution, licensing status and adjustment basis.
5. Run old-source and new-source outputs side by side. Require matching per-ticker/date OHLCV hashes or a documented, individually reconciled difference ledger.
6. Only after parity and rights gates pass, change `.github/workflows/validate.yml` to use the in-repository/version-pinned dataset and remove the external checkout.
7. Re-run the full CI suite and inspect every generated artifact. Keep trading and production-signal gates closed until separate benchmark, point-in-time universe, corporate-action and execution-cost requirements pass.

## Explicit non-goals

- Do not relabel Mubasher bars as EGX-originated bars.
- Do not infer a commercial license from public API access or a public GitHub mirror.
- Do not replace the full historical archive with the small `data/legacy-snapshot/` panel.
- Do not copy the legacy `archive-rebuild` branch into the approved production dataset; prior audit notes explicitly exclude it.
- Do not delete the legacy repository or alter its data as part of this migration.
- Do not change historical strategy results by adjusting prices a second time.

## Acceptance criteria

The dependency is considered removed only when:

- CI has no checkout, URL fetch, submodule or runtime dependency on `egx-screener-site`;
- the complete permitted historical dataset is pinned and available from the approved repository/data store;
- its manifest and licensing metadata are machine-validated;
- historical report parity is demonstrated and exceptions are reviewed;
- a clean CI run from `egx-intelligence` alone reproduces the reports.

Until then, research results remain exploratory and the legacy archive remains a clearly disclosed, externally sourced research dependency.
