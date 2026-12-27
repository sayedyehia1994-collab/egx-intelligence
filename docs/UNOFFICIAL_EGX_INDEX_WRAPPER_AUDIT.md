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

### Completed PR validation and research-artifact review (27 December 2026)

The corrected pull-request merge-check run [52112376898](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52112376898) completed **105/105 steps successfully**. Its artifacts were downloaded and inspected rather than treating workflow success as evidence of strategy validity. The market-data quality artifact confirms **264 tickers: 96 pass / 144 review / 24 blocked**, one invalid OHLCV bar (BIDI, 2021-08-05), and zero trade-eligible tickers. The global gates remain false for corporate-action basis verification, point-in-time universe availability, and licensed automated trade decisions.

The associated full-universe research outputs remain exploratory:

- The five pre-registered multi-factor candidates rank on the 2023 validation sample; the top candidate (`momentum_rsi_volume`) reports +1.6555% average gross forward return over 8,684 overlapping signals and +1.8366% over 1,447 every-sixth-signal observations. These are not independent confirmation: 2023 is the candidate-selection/ranking period, while 2024–2026 was previously viewed and is diagnostic only.
- The factor-interaction leader (`atrPct + volatility20Pct`) has a +1.4505 percentage-point 2023 high-high versus low-low gross spread. Its previously viewed 2024–2026 direction reverses, so this is not a stable out-of-sample result.
- The capital-constrained portfolio simulation is sensitive to illustrative costs and event/data exclusions. At 25 bps per side, its 2023 baseline is +19.5576% (profit factor 1.1218), but excluding extreme-move paths changes the result to -2.6150% (profit factor 0.9824), and excluding stale plus extreme paths leaves only +0.3316% (profit factor 1.0022). At 50 bps per side, the baseline is -4.4640% (profit factor 0.9712). The 2023 portfolio uses a candidate selected on the same 2023 sample; 2024–2026 is not an untouched holdout. No benchmark outperformance claim is supported.
- The price-discontinuity ledger contains 2,584 flagged transitions across 167 tickers: 1,605 large session gaps, 635 extreme close moves, and 584 extreme ranges. These are review flags, not proof of corporate actions or permission to rewrite source prices.
- The corporate-action register contains five mapped events (WKOL, CANA, INEG, MLIC and ORAS), with five price series and 20 diagnostic anchor windows. **Zero events are adjustment-ready**; automatic adjustment remains disabled. Several observed price ratios do not match the currently recorded theoretical mechanical ratios, and MLIC's split window lacks a prior price observation. These windows are diagnostics only, not adjustment evidence. Primary issuer/EGX circulars, share-count terms and vendor raw-versus-adjusted basis remain required.

**Research decision remains unchanged:** no strategy or ticker is approved as a BUY signal or production forecast; no automatic corporate-action adjustment is enabled; the unofficial wrapper remains excluded from production; and market-data rights, corporate-action basis and point-in-time universe gates remain blocking. A successful 105-step CI run verifies the checks executed, not the economic validity or legal usability of the underlying data.


### Price-discontinuity ledger: forensic triage (27 December 2026)

The PR merge-check artifact `egx-price-discontinuity-audit` (artifact [17977652045](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52112822327)) was downloaded and inspected. Its SHA-256 content is identical to the corresponding push-run ledger, so the counts below are confirmed against the PR merge-check path rather than inferred from a push-only artifact.

**Data lineage and limits:** the ledger reads the legacy archive `sayedyehia1994-collab/egx-screener-site` dataset (`chart-data-index.json` plus `chart-data/*.json`); it does not establish an independent or newly licensed price source. The audit explicitly does not use the `open` field. The recorded thresholds are more than 5 missing sessions, an absolute close move of at least 20%, or an intraday range of at least 30%. Accordingly, the flags are screening conditions over this legacy dataset, not adjudicated market events.

**PR artifact totals:** 264 tickers loaded; 2,584 flagged transitions across 167 tickers, comprising 1,605 large-session-gap flags, 635 extreme-close-move flags and 584 extreme-intraday-range flags. The ledger also carries one invalid OHLCV sample (BIDI, 2021-08-05). These categories overlap and must not be added as if they were unique transitions.

**Additional anomaly triage on the flagged rows:**

- 14 flagged rows have a high/low ratio of at least 10. Examples include ALEX (2022-12-14: high 4,700, low 3.14, close 146.61), EITP (2024-07-22: high 900, low 4.5, close 10), NCGC (2024-01-03: high 4,900, low 52, close 60), and WATP (2025-02-12: high 300, low 11.67, close 22.30). These are strong scale/print/source-reconciliation candidates, not proof of a split or a bad trade.
- 89 flagged rows have `high = low = close` while the close-to-prior-close move is at least 20%. This pattern may arise from a single-price/limited-trading observation, a corporate-action basis mismatch, a vendor transformation, or a source-record issue; the available row alone cannot distinguish them.
- The most extreme examples include ALEX 2022-12-14 (+2,630.17% close move), EITP 2023-07-26 (+1,705.71%), SMPP 2023-05-08 (+1,668.23%), and NCGC 2022-05-23 (+900%). Each remains explicitly unverified and quarantined from validated-performance calculations pending primary-source reconciliation.

**Disposition:** do not automatically label any of these records as corporate actions, delete them, or rewrite raw prices. The next defensible step is a ticker/date evidence ledger that links each high-severity row to the original archive record, an official EGX/company disclosure (if any), effective/ex-date and share/price terms, and the vendor's raw-versus-adjusted basis. Until those sources agree, exclude unresolved severe rows from validated performance and keep the corporate-action/trading gate blocked. This triage is diagnostic documentation only; it does not change source data or enable automatic adjustment.


### Canonical-repository dependency finding (27 December 2026)

A separate workflow inspection found that the approved `egx-intelligence` repository is **not yet self-contained for historical market data**:

- The default-branch validation workflow checks out `sayedyehia1994-collab/egx-screener-site` at `main` into `legacy-data`. Its overlap audit, corporate-action price windows, market-data quality, price-discontinuity ledger, strategy/factor research and portfolio simulation consume that checkout.
- The default-branch Pages workflow also checks out the same legacy repository and uses it to rebuild `data/reference/market-data-quality.json` before publishing the site.
- The generated research artifacts identify the legacy repository and its `chart-data-index.json` / `chart-data/*.json` dataset as their source.

This is an explicit **read-time data dependency**, not a merge of the old repository's application code or website into this repository. Nevertheless, it means the current CI and published Pages build still depend on the legacy repository, so the single-canonical-repository objective has not been fully achieved.

**Do not remove the checkout or silently substitute a partial snapshot:** doing so would break full-universe validation and could create a misleadingly incomplete history. A safe migration requires first inventorying every ticker file and date range, verifying source provenance and permitted use, copying only authorized data into a versioned location inside `egx-intelligence`, comparing file counts and SHA-256 checksums, running byte-level and semantic coverage/reconciliation checks, then changing validation and Pages workflows together. Keep the old source read-only until the new in-repository copy passes all checks. No data was copied, deleted, or re-licensed by this audit.

**Current status:** legacy checkout dependency is documented as an unresolved architecture/data-governance item. The repository should not be described as fully self-contained until migration and rights checks are complete.


### Reproducible legacy archive inventory (27 December 2026)

The published `chart-data` archive was inventoried directly from the legacy repository's `main` tree and `chart-data-index.json`:

- 264 indexed tickers and 264 matching per-ticker JSON files; no missing or unindexed ticker file was found in the Git tree.
- 1,938 indexed sessions, from 2019-01-02 through 2026-12-24 (`asof: 2026-12-24`).
- 13,147,897 bytes (12.54 MiB) across the 264 chart files.
- The Git tree was not truncated. Its blob identifiers are Git object SHA values, not SHA-256 file digests; they are not presented as SHA-256 checksums.
- Sampled chart documents use parallel `i/o/h/l/c/v` arrays, with `i` indexing the shared date array. The index and sampled files expose no per-bar source tag or raw-versus-adjusted declaration.
- The legacy repository metadata declares no repository license. The README describes this repository as a published build and says its source lives in a private repository; the separate `SOURCE.md` documents a mixed lineage for the current-session bulletin (exchange close/volume plus scanner high/low). These statements do not establish redistribution rights for the archived chart series.

A reproducible CI inventory builder and regression test now calculate each chart file's SHA-256, row count, date coverage, index gaps, OHLCV contract violations, and exact index/file-set differences. Its JSON output is uploaded as `legacy-market-data-inventory`. This is an inventory only: the report hard-codes `migrationDecision.eligible=false` until data-use rights, provenance and raw/adjusted basis are verified. It does not copy or alter any market data.


### Reproducible inventory result (PR validation, 27 December 2026)

The inventory builder and its regression test completed successfully in PR validation run [52113810826](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52113810826). The uploaded JSON artifact is [17978125708](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52113810826).

Verified artifact results:

- Exact index/file reconciliation: 264 indexed tickers, 264 chart files, zero missing files, zero unindexed files, zero duplicate ticker keys.
- Index: 1,938 ordered session dates from 2019-01-02 to 2026-12-24; no date-order errors. Index SHA-256: `69bfbad8269077f761855f3fb499fb2b8b9e247b21f233f22355374d57742438`.
- Chart data: 396,838 rows across 13,147,897 bytes (12.539 MiB); all six required arrays have matching lengths in every file; no parse failures.
- One invalid OHLCV/index row was found, in BIDI; this agrees with the prior full-universe quality/discontinuity diagnostics.
- Coverage is uneven: 147 tickers cover at least 90% of the shared date index; 68 cover 50–90%; 32 cover 10–50%; 17 cover less than 10%. The median per-ticker coverage is 94.81%, while aggregate row coverage is 77.56%.
- Seven tickers end before the final five indexed sessions: RMTV (2021-12-16), MEGM (2022-04-28), BIDI (2026-07-20), EPPK (2026-09-09), NDRL (2026-10-07), SPHT (2026-11-02), and ICLE (2026-12-17). These are stale/coverage flags, not an explanation for why a security stopped trading.
- Nine files contain fewer than 20 rows. The shortest are RMTV (one row), six five-row series (AIH, EGS30AJ1C016-EGP, EGS3I0S1C019, EGS48271C018-EGP, EGS659O1C015, LKGP), MLIC (16 rows), and MEGM (five rows). These require instrument-identity and listing-history review before inclusion in any broad-universe study.
- 97 ticker files do not begin at the first shared index date. This is not automatically a defect: listing dates, instrument changes and data coverage must be distinguished.

The artifact contains a SHA-256 digest for every chart file, enabling an exact later comparison after a rights-cleared transfer. The digest proves byte identity only; it does not prove accuracy, source authority, adjustment basis, or permission to redistribute. The inventory builder/test/build/upload steps passed, but the full 108-step workflow was still running when this note was written. No data was copied into this repository, and `migrationDecision.eligible` remains false.


#### Additional per-ticker gap and invalid-row evidence from the SHA-256 inventory

The refined inventory artifact [17978520278](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52114013295) records **57,722 internal missing index slots** across ticker series. This is a count of absent shared-index positions between each ticker's observed bars; it is not a count of confirmed exchange trading suspensions or bad source records. Listing dates, delistings, no-trade sessions and source coverage can all contribute.

The one invalid BIDI row is now preserved as row-level evidence: index 627 / 2021-08-05, open 1.788, high and low absent, close 1.70, volume 207,550. It is an OHLCV-contract failure, not evidence of a corporate action. The artifact records the row and reason instead of only returning a count.

Fourteen tickers have fewer than 100 observations; 17 tickers have under 10% coverage of the shared index. The largest internal gaps include MISR (528 index positions), EITP (443), MEGM (424), WATP (372), and SNFI (351). These are prioritization flags for listing-history/source reconciliation, not automatic exclusions or proof of data error.

The refined builder/test/build/upload steps passed in run 553. Full-universe research steps in that run were still in progress at the time of this note; this does not claim an overall workflow pass.


#### OHLC validation refinement: open is a previous-close proxy (27 December 2026)

The first attempt to validate `open` against each bar's high/low produced a large false-positive count. That rule was removed after checking the repository's own historical-backtest contract: `scripts/run-historical-backtest.mjs` explicitly sets `openBasis: "previous_close"` and states that the field is a previous-close proxy, not an observed auction open. The source notes also say exchange bulletin bars do not carry an open. Therefore a proxy open outside the same day's high/low, or a null proxy open on an exchange bar, must not be classified as an invalid OHLCV bar.

The inventory now:
- Validates high, low, close and volume as the observed HLCV contract.
- Requires any present proxy-open value to be finite and positive, but does not require it to lie inside the day's high/low.
- Reports proxy-open range differences and unavailable proxy opens as separate diagnostics, not as invalid bars.
- Uses strict calendar-date validation (rejects impossible dates such as 2026-02-30).
- Reports the ten largest internal missing-index windows per ticker with exact start/end session dates.

The corrected artifact [17978276282](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52114704336) from run 565 confirms:
- 264/264 indexed files; no missing, unindexed or duplicate ticker files.
- 396,838 rows, 57,722 internal missing index slots, and no date-order errors.
- Exactly one invalid HLCV row remains: BIDI, 2021-08-05, with high/low absent.
- 70,898 proxy-open values lie outside the same bar's high/low; these are **not** counted as invalid because open is a prior-close proxy.
- 661 rows have no proxy-open value; this is expected for exchange-sourced bars and is separately reported.
- Largest exact internal gap windows include MISR (528 index slots, 2021-11-15 to 2024-01-14), EITP (443, 2020-07-28 to 2022-05-22), MEGM (424, 2020-08-11 to 2022-04-27), WATP (372, 2020-12-03 to 2022-06-12), and SNFI (351, 2021-07-15 to 2022-12-20).

The builder and regression test passed in both push and pull-request validation up through the artifact upload stage. The overall 108-step workflows were still running when this note was added. These gap windows remain investigation priorities, not proof of missing exchange sessions or trading suspensions. No raw data was changed or copied.

#### Full workflow completion and overlapping-panel consistency check (27 December 2026)

The corrected inventory and all existing research/audit steps completed in both validation events:
- Push run [52114784191](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52114784191): 109/109 steps passed.
- Pull-request run [52114788778](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52114788778): 109/109 steps passed.
- No failed workflow steps were reported in either run.

The completed push run's overlapping-market-data-audit artifact [17978666229](https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52114784191) reports:
- 264 tickers in both the 250-bar ohlc.json panel and full-history chart archive; no ticker-only differences, missing chart files or malformed series.
- 62,432 shared ticker/date pairs; 334,406 chart-only pairs and zero panel-only pairs.
- Across those shared pairs, H/L/C each had 62,432 comparable values and zero mismatches; volume had 62,432 comparable values and zero mismatches.
- The price comparison tolerance is EGP 0.0051; volume tolerance is zero.
- Open is explicitly excluded as a parity gate because the chart archive stores a previous-close proxy rather than a verified exchange open.

This is a useful internal consistency check between two published datasets, not an independent market-data source validation. Both datasets belong to the same legacy published repository and share unresolved provenance/rights questions. The parity pass must not be interpreted as proof that the underlying historical prices are exchange-authoritative, corporate-action-adjusted correctly, or licensed for redistribution.

#### BIDI invalid historical bar: source evidence and unresolved cause

The archived chart-data/BIDI.json still contains the previously identified row at index 627 / 2021-08-05: proxy open 1.788, high null, low null, close 1.70, volume 207,550. Neighboring archived rows exist on 2021-08-04 and 2021-08-08, so this is a single-row H/L omission in the stored series, not a gap in the shared date index.

The legacy SOURCE.md explains the source chain for the 2026-12-23 session build (exchange close/volume plus scanner high/low), but it does not provide row-level provenance for this 2021 observation. The 250-bar comparison panel is as of 2026-12-24 and does not include this 2021 date, so it cannot independently corroborate or repair the row. No historical correction has been applied. Keep BIDI's row flagged until a dated primary-source record or traceable historical vendor record can establish the missing high/low.

The full workflow is green, but archive migration remains ineligible: the repository has no declared license, row-level historical provenance is absent, and raw-versus-adjusted price basis remains unknown. No archive files were copied or modified.


### Low-coverage ticker listing and market-segment triage (27 December 2026)

This is an evidence-led classification pass for the largest archive gaps and stale series. It deliberately separates (a) EGX board classification, (b) whether a monthly EGX report records listed-market or OTC activity, and (c) the reason the legacy chart archive has missing dates. The first two can sometimes be evidenced; the third is **not inferred** from either one.

**Current EGX board classifications, using the exchange's published company-categories page:**

| Legacy ticker / candidate identity | EGX identifier | EGX classification evidence | Archive observation | Triage |
|---|---|---|---|---|
| MEGM — Middle East Glass Manufacturing | EGS3C001C012 | Most Active Board | Last archive row 2022-04-28; 424 internal index slots in the largest gap | The issuer is still listed in an active EGX board classification. This does not explain the historic archive gap; source coverage/no-trade history remains unresolved. |
| ICLE — International Company for Leasing (IncoLEASE) | EGS67001C015 | Most Active Board | Last archive row 2026-12-17 | Current board classification exists, while the archive is eight calendar days behind its final index date (2026-12-24). This is a stale-series flag, not evidence of suspension or delisting. |
| NDRL — National Drilling | EGS735N2C012 | Most Active Board | Last archive row 2026-10-07 | Current board classification exists. A historical suspension notice dated 2025-04-30 was found, but the present classification does not establish the exact resumption date or explain the archive's 55-row tail gap. |
| SPHT — El Shams Pyramids for Hotels & Touristic Projects | EGS70H02C014 | Medium Activity Board | Last archive row 2026-11-02 | The issuer appears in the current EGX medium-activity classification. This is compatible with a thinner trading history but does not prove that the archive omitted only no-trade sessions. |
| MISR — provisional mapping to MISR Intercontinental for Granite & Marble (EGY-STON) | EGS3C4P1C011 | Inactive Board and SME list | 528 internal index slots in the largest gap | EGX classifies this ISIN under Inactive Board and also lists it in SME. The mapping from the legacy ticker string MISR to this issuer is supported by a secondary company directory and remains provisional pending an EGX ticker-to-ISIN confirmation. Do not infer that every missing bar is caused by inactivity. |
| WATP — Modern Co. for Water Proofing | EGS3J041C011 | Not present in the retrieved main/active-board category extract; a secondary 2020 source reports voluntary delisting. EGX November 2026 Annex 9 records it in OTC Orders (64 trades / 16,765 shares). | 372 internal index slots in the largest gap | Do not label it inactive: EGX's November report confirms OTC trading. The secondary delisting report concerns the listed-board status; current OTC activity does not establish complete daily price coverage. |
| SNFI — Souhag National Food Industries | EGS30301C013 | EGX monthly reports record the security in OTC Orders in Sep, Oct and Nov 2026 | 351 internal index slots in the largest gap | Official EGX monthly reports confirm OTC transactions (Sep: 69 trades / 58,268 shares; Oct: 105 / 63,504; Nov: 61 / 44,612). Treat the security as having documented OTC activity during these periods; do not treat OTC activity as proof that the legacy daily chart series is complete. |
| EITP — Egyptian International Tourism Projects | EGS70011C019 | EGX monthly reports include it in the subsection titled “Listed Securities (continued)” inside Annex 9 — OTC Orders — in Sep, Oct and Nov 2026 | 443 internal index slots in the largest gap | The heading is a subsection within the OTC annex, not evidence of main-board listed-market trades. EGX reports confirm OTC activity (Sep: 19 trades / 4,761 shares; Oct: 30 / 5,419; Nov: 2 / 624). The 2020 suspension notice is historical; these 2026 OTC trades do not prove current main-board status or complete daily archive coverage. |
| RMTV — Rowad Misr Tourism Investment | EGS70131C015 | Secondary source reports final mandatory EGX delisting effective 2021-12-26 and transfer to OTC | Archive's final indexed observation is 2021-12-16; file contains one row | This is a strong candidate explanation for the short tail, but the delisting record located in this pass is secondary. Keep the classification provisional until the original EGX listing/delisting decision is obtained. |

**Primary EGX evidence used:**

- EGX Company Categories: https://beta.egx.com.eg/en/listed/company-categories — lists MEGM, ICLE and NDRL in the Most Active Board; SPHT in the Medium Activity Board; and EGY-STON (EGS3C4P1C011) in Inactive Board and SME.
- EGX September 2026 monthly report: https://beta.egx.com.eg/api/periodicals/reports/55539/file/en — Annex 9 (OTC Orders) records SNFI and EITP; EITP appears under the continuation subheading “Listed Securities”, which remains part of the OTC annex.
- EGX October 2026 monthly report: https://beta.egx.com.eg/api/periodicals/reports/55819/file/en — Annex 9 records both SNFI and EITP as OTC orders.
- EGX November 2026 monthly report: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en — Annex 9 records SNFI, WATP and EITP as OTC orders. WATP: 64 trades / 16,765 shares; SNFI: 61 / 44,612; EITP: 2 / 624.

**Secondary identity / event cross-checks (not used to override EGX records):**

- WATP identity and ISIN: https://www.tradingview.com/symbols/EGX-WATP/
- SNFI identity and ISIN: https://egx.foxera.net/stock/SNFI
- SPHT identity and ISIN: https://stockanalysis.com/quote/egx/SPHT/company/
- MEGM identity and ISIN: https://stockanalysis.com/quote/egx/MEGM/company/
- ICLE identity and ISIN: https://www.arabfinance.com/en/Home/CompanyProfile/ICLE
- RMTV delisting report: https://english-old.mubasher.info/news/3892037/Final-Mandatory-De-listing-for-the-shares-of-Rowad-Misr-Tourism-Investment/
- NDRL historical suspension notice (2025-04-30): https://www.sigma-capital.com/main/news_page_exact?newsId=45581312&newsType=EGX
- EITP historical suspension notice (2020-04-21): https://english-old.mubasher.info/news/3630467/Suspension-of-Trading-on-Egyptian-International-Tourism-Projects-EITP-CA-//news

**Disposition and next checks:**

1. Preserve all nine series and their raw observations. Do not delete or backfill dates based on a board label, OTC status, or a secondary profile.
2. Add a separate instrument-identity crosswalk only after EGX ticker/ISIN confirmation, especially for MISR and RMTV.
3. Retrieve the original EGX delisting decision for RMTV and the exact suspension/resumption decisions for NDRL and EITP.
4. For SNFI, confirm whether the legacy archive includes OTC prints and whether its data vendor's historical feed covers the OTC segment. For the other tickers, compare actual EGX daily trading bulletins / disclosures with the archived dates.
5. Continue to label the archive as mixed/unknown provenance and raw-versus-adjusted basis. These issuer/status findings do not clear data rights, corporate-action basis, or migration eligibility.

**Conclusion:** this pass explains part of the ticker-tail risk: SNFI, EITP and WATP all have documented OTC activity in EGX's November 2026 Annex 9. EITP's appearance under the subsection “Listed Securities (continued)” is within the OTC annex and must not be mistaken for main-board trading. RMTV has a secondary-reported 2021 delisting that aligns with its short archive tail. MEGM, ICLE and NDRL appear in EGX's Most Active Board, while SPHT appears in the Medium Activity Board, despite gaps in the legacy archive. None of these findings proves that missing archive rows are exchange no-trade sessions. No price data was changed, no ticker was excluded, and no data was migrated.


### Second low-coverage ticker identity and OTC pass (27 December 2026)

A follow-up against the EGX November 2026 monthly report and the current EGX issuer pages adds several explanations and identity cautions for the nine archive files with fewer than 20 rows. The report's Annex (9) is explicitly titled **OTC Orders**; its continuation table remains part of that annex. These records establish OTC activity, not continuous main-board price coverage and not completeness of the legacy chart archive.

**Direct EGX monthly-report matches in November 2026:**

| Archive short-series candidate | EGX identifier / issuer in report | November Annex (9) evidence | Disposition |
|---|---|---|---|
| EGS30AJ1C016-EGP (5 rows) | EGS30AJ1C016 — International Dry Ice Company-Difco 2 | 94 trades; 5,414 shares | Confirmed OTC activity. Do not interpret five archive bars as no trading or as complete OTC history. |
| EGS48271C018-EGP (5 rows) | EGS48271C018 — Egypt - South Africa for Communication | 121 trades; 2,246,213 shares | Confirmed OTC activity. Preserve separately from any main-board daily-series assumptions. |
| EGS659O1C015 (5 rows; archive key spelling to be checked) | EGS65901C015 — Misr Kuwait Investment & Trading Co. | 84 trades; 181,945 shares | The EGX report records OTC activity. Verify the exact archive key/ISIN characters before creating an instrument crosswalk; do not normalize a possible 0/O discrepancy by guesswork. |
| LKGP (5 rows) | EGS69071C016 — The Holding Company for Financial Investments (Lakah Group) | 665 trades; 3,247,844 shares | Confirmed OTC activity. Its short archive series is not evidence that the issuer had no transactions. |

The report places these entries under Annex (9), OTC Orders; the “Listed Securities (continued)” subheading above the latter rows does not move them into the main listed-market section. The same report records the earlier confirmed OTC observations for SNFI, EITP and WATP. See the EGX November 2026 report: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en (Annex 9, especially the OTC table and its continuation).

**New listing and identifier-history cautions:**

- **MLIC — Misr Life Insurance:** EGX's trading-debut announcement records the start of trading on 3 December 2026, and the company-categories page includes ISIN EGS632D1C010. The legacy archive has 16 rows through 24 December 2026. That short history is consistent with a newly listed security and should not be labelled a historical data gap or delisting. It still requires exact first-session/date coverage reconciliation before any completeness claim. EGX announcement: https://beta.egx.com.eg/en/news/299076 ; EGX company categories: https://beta.egx.com.eg/en/listed/company-categories.
- **AIH — Arabia Investments Holding:** the legacy archive has a five-row file under AIH, while a reproduced EGX listing-committee notice says the holding company's ticker was changed to AIHC effective 10 August 2025 after a demerger; EGX's current listed-stocks page displays AIHC. Treat this as a ticker-history / corporate-reorganisation identity issue, not a five-row issuer history. Do not join AIH, AIHC or the separately listed AIDC series without a dated EGX security-master crosswalk and continuity decision. Reproduced notice: https://www.sigma-cap.com/main/news_page_exact_ar?newsId=45690464 ; current EGX listed stocks: https://beta.egx.com.eg/en/listed/stocks.
- **EGS3I0S1C019 — Future Care for Medical Industries (FCMI):** the EGX company-categories page identifies this ISIN and issuer. The legacy archive has five rows. The available category/disclosure evidence does not establish the cause of the short history or the completeness of the archived series. Keep it unresolved; do not infer delisting, suspension, or no-trade dates.

**Research consequence:** short-series triage now distinguishes (1) new listing (MLIC), (2) confirmed OTC activity (Difco 2, Egypt-South Africa Communications, Misr Kuwait Investment & Trading, Lakah Group, plus SNFI/EITP/WATP), (3) a likely ticker-history/reorganisation issue requiring a formal crosswalk (AIH/AIHC), and (4) unresolved low-coverage history (Future Care). OTC trades may coexist with missing main-board daily bars. None of these findings authorizes filling missing bars, joining ambiguous ticker histories, excluding an issuer from the universe, or treating the archive as a complete EGX record. No price data was changed and no data was migrated.
