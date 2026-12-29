# Market Data Foundation and Source Policy

## Decision
EGID is the preferred primary-source candidate because it is EGX's market-data dissemination subsidiary and publicly lists historical prices, market trades, indices, announcements, listed-company financial statements and corporate-action reports. ICE is the preferred independent institutional cross-check candidate. Neither source is marked production-approved until commercial/display licensing, actual symbol coverage, history depth and adjustment rules are confirmed in writing.

## Source evidence
- EGID market-data catalogue: https://egidegypt.com/market-data.html
- EGID API documentation portal: https://ticker.egidegypt.com/index.html
- ICE EGX product specification: https://developer.ice.com/fixed-income-data-services/catalog/egyptian-exchange-egx
- Legacy research archive: https://github.com/sayedyehia1994-collab/egx-screener-site

## Mandatory admission contract
Every normalized batch must include source ID/name, retrieval timestamp, market session date, currency, adjustment basis, license status, canonical instrument IDs and daily OHLCV bars. The validator rejects unknown licensing, missing identifiers, duplicate symbols/dates, malformed OHLCV and unsupported adjustment labels. Stale sessions are warnings at the data-ingestion layer and must be blocked from signal eligibility by the production freshness gate.

## Corporate actions and history
Never splice adjusted and unadjusted prices silently. Keep raw vendor payloads immutable, store normalized bars separately, and record the vendor's adjustment method and corporate-action events. Cross-check split/dividend factors against official company/EGX notices. Preserve delisted instruments and historical membership when reconstructing point-in-time universes.

## Technical indicators
Indicators remain useful as measurements of price/volume behavior, not as substitutes for source quality. Recompute indicators from admitted normalized bars; expose formula, lookback, input coverage and calculation timestamp. A signal is ineligible if its underlying bars fail source, freshness, adjustment or identity gates.

## Current status
The source registry is a procurement/evaluation record, not a live EGID connection. No credentials or redistribution permission are assumed. Existing legacy files remain unchanged and research-only until verified.


## Historical overlap audit
The CI pipeline compares the 250-bar `ohlc.json` panel with the full-history `chart-data` archive on exact ticker/date intersections. High, low and close must match within an explicit 0.0051 absolute price tolerance to accommodate half-cent source-rounding differences; volume must match exactly; missing values, malformed arrays, missing ticker files or OHLCV mismatches fail the audit. The `open` field is reported separately and is not used as a parity gate because the chart archive's `o` field is a previous-close proxy, not a verified exchange open. The report is retained as a GitHub Actions artifact. A parity pass establishes internal agreement between these two repository datasets only; it does not establish vendor provenance, licensing, corporate-action adjustment basis or market-data accuracy.


## Price discontinuity review ledger
The validation workflow builds a full-universe transition ledger from adjacent traded bars. It records close-to-close moves at or above 20%, intraday ranges at or above 30% of the prior close, and gaps exceeding five EGX sessions. Each record remains explicitly unverified until reconciled to an official EGX/company corporate-action notice, its effective date and ratio, and the vendor's raw/adjusted price basis. The ledger does not automatically adjust prices or certify an event as an error. It is a review queue, not a trading signal.

EGX's published index methodology documents the need to adjust for stock splits, reverse splits and stock dividends when computing adjusted prices; this is methodological evidence, not proof that any particular flagged ticker had such an event. See:
- EGX Tamayuz All-Share EWI methodology, summary of corporate actions: https://beta.egx.com.eg/api/media/uploads/Tamayuz_All_Share_EWI_methodology_English_December_2026_d7b15412e2.pdf
- EGX monthly reports, which publish dated rights issues, stock dividends, capital increases and coupons: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en

A market-regime notice is kept separate from a corporate-action adjustment. For example, the SUCE notice dated 8 September 2026 moved trading to the automated order-acceptance system for three months; it does not validate or invalidate the 9 September 2026 price observation. WATP's 30 November 2026 extreme quote is a market-risk observation, not a confirmed corporate-action explanation. Both remain quarantined for review rather than silently corrected.


## Post-delisting history quarantine
A review of the legacy chart archive found bars after reported final EGX delisting dates for NCGC, SMPP and NBKE. These are now registered in `data/reference/research-exclusion-events.json` and removed from the primary portfolio research baseline from the reported effective dates. The untouched `rawUnscreened` variant remains available only to quantify the effect of the contamination. The dates are supported by reproduced EGX Listing Committee notices, but the original EGX notices and vendor instrument-status history still need primary-source reconciliation; this is not yet a complete point-in-time universe.

Observed archive evidence:
- NCGC: 283 bars, with the first observed post-delisting bar on 2022-04-18 and later records through 2026-12-24.
- SMPP: 238 bars after the reported 2021-12-09 delisting date, beginning 2022-05-30.
- NBKE: 394 bars on/after the reported 2022-02-10 removal date, through 2026-12-24.

The primary research baseline excludes these post-delisting paths. Do not interpret this partial quarantine as proof that every other ticker has correct historical listing status.


## Expanded post-delisting quarantine (ALEX and EITP)
A second pass of listing-status reconciliation found that ALEX (Alexandria Portland Cement) and EITP (Americana Egypt) also have post-delisting price bars in the legacy archive:
- ALEX: final delisting approved 2020-09-09; EGX database removal at the end of that session. The issuer's sustainability report also states that the shares were removed from the EGX database and traded OTC. The archive nevertheless contains 495 later bars, beginning 2020-09-23 and extending to 2026-12-24.
- EITP: final delisting reported effective after the 2020-10-06 session; later OPR dealing was limited, while the chart archive contains 283 bars beginning 2022-05-23 and extending to 2026-12-24.

These events are now registered as `reported_final_delisting` and are removed before feature construction and signal generation, not merely at portfolio-entry time. The prior NCGC/SMPP/NBKE filters remain. This adds 778 excluded post-delisting bars to the earlier 915, for 1,693 in total across these five tickers. The source notices are exchange announcements reproduced by market-information providers, with ALEX also corroborated by the issuer's sustainability report; primary EGX files and the vendor's instrument-status history remain required for formal certification.

ALEX's 2022-12-14 4,700 EGP high is separately linked to an EGX-reported violation sale whose effect was removed on 2023-01-09 (100 shares). This is a specific trade-removal event, not a corporate action. Preserve the raw source row for audit; quarantine the affected price path from validated performance pending confirmation of the exact correction applied to historical OHLC data.


## Additional 2026 final delisting evidence (MKIT)
A further EGX-sourced Listing Committee notice reports the final mandatory delisting of Misr Kuwait Investment & Trading Co. (MKIT.CA) on 2026-08-12 and explicitly states that its data would be removed from the EGX listed-companies database from the start of the 2026-08-13 session; subsequent dealing was moved to the OTC automated order-acceptance system for a limited period. The EGX quarterly report independently lists the company among delisted companies with a 2026-08-12 delisting date. The research ledger therefore uses 2026-08-13 as the first excluded EGX session. The reproduced notice and quarterly report are useful corroboration, but the original EGX notice and vendor instrument-status history remain required for certification.

Source notice: https://www.sigma-cap.com/main/news_page_exact?newsId=46064160&newsType=EGX
EGX quarterly report: https://ent.news/2026/10/25.pdf#page=10


## Corporate-action research register (November 2026)
A source-linked, fail-closed corporate-action register is maintained at `data/reference/corporate-actions-register.json`. It records five events printed in the EGX Information Center's November 2026 monthly report (page 8): stock dividends for Wadi Kom Ombo Land Reclamation and Suez Canal Bank, a rights issue for Integrated Engineering Group, a stock split for Misr Life Insurance, and an unclassified capital increase for Orascom Construction. The report provides identifiers for the five events. A second pass matched four instruments to WKOL, CANA, INEG and MLIC using EGX-sourced notices/calendar entries reproduced by market-information services; Orascom Construction remains unmapped because its event row only provides an issuer code. Each mapped identity now carries its own evidence URL.

The report's `Date` column is stored as `reportedDate`, not silently relabeled as an ex-date. Specific notices now confirm CANA's 2026-11-12 ex-date, WKOL's 2026-11-03 entitlement cutoff and 2026-11-04 distribution, MLIC's 10-for-1 split terms, and INEG's 500m-to-900m share count plus subscription dates. The precise price-adjustment session still requires reconciliation against the official circular and vendor history. Ratio direction and missing inputs (especially rights-issue reference close and share counts) must also be reconciled before theoretical prices can be calculated.

The EGX Tamayuz methodology distinguishes operating cash dividends (no open-price adjustment), extraordinary cash dividends, stock dividends, splits, rights issues, demergers and capital decreases, each with different treatment. This register therefore does not apply a generic adjustment factor. Automated price adjustment remains disabled until instrument mapping, event terms, effective date, and vendor history are independently reconciled.

Sources:
- EGX November 2026 Monthly Report, Corporate Actions, page 8: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en
- EGX Tamayuz All-Share methodology, Summary of Corporate Actions, page 14: https://beta.egx.com.eg/api/media/uploads/Tamayuz_All_Share_EWI_methodology_English_December_2026_d7b15412e2.pdf


## Data-quality status versus trade eligibility

The per-ticker quality report uses three distinct research statuses:
- `pass`: the available OHLCV bars meet the technical checks and no historical review flags were detected.
- `review`: current technical/freshness checks pass, but the ticker has historical gaps, extreme moves or ranges that need source/corporate-action review.
- `blocked`: current technical/freshness checks fail, including stale last trades, recent gaps, invalid bars or recent extreme moves.

A `pass` is not a trading approval. `tradeEligible` remains false while the global gate is closed for unverified corporate-action basis, point-in-time universe, licensing/redistribution rights and model validation. A technically clean series must not bypass those independent gates.


## Free-first source policy — 2026-12-29
The active source strategy is now free-first and is documented in `docs/FREE_EGX_DATA_SOURCE_STRATEGY.md`, with a machine-readable registry at `data/reference/free-market-data-sources.json`. This policy supersedes the earlier EGID/ICE-first procurement recommendation above: paid EGID and ICE products are excluded from the initial implementation path. EGX, FRA, MCDR and issuer IR are the official public-document evidence lane; EGX0 and DataCedar are comparison candidates subject to terms and coverage checks; yfinance and Arab Finance are diagnostic/discovery only; EGXAPI remains blocked pending independent operator, data-lineage and rights review. No source is production-approved by the registry alone, and no live collector is claimed.


## Rights, provenance and canonical identity admission gate

The `scripts/market-data-admission-gate.mjs` module evaluates a market-data snapshot against the registered source policy, explicit terms review, raw-byte provenance, point-in-time timestamps, a caller-declared freshness budget, same-session coverage evidence and the canonical identity reconciliation report.

The gate is deliberately fail-closed:
- `research` mode can only return `ELIGIBLE_FOR_BOUNDED_INTERNAL_RESEARCH` for sources explicitly marked as bounded research-only, after a versioned terms review and a bounded-query-only attestation. It never enables display or redistribution.
- `production` mode requires a source registry status of `production_approved`, explicit storage/display/redistribution permissions, point-in-time identity and data evidence, and complete same-session coverage. No source in the current registry is production-approved, so production admission remains blocked.
- A production review state is not a production approval; `productionApprovalGranted` is always false.
- A missing or stale snapshot, future-known observation, incomplete coverage, invalid source hash, unresolved/duplicate canonical identity, or unverified rights blocks admission.

The gate is a policy evaluator, not a feed downloader, legal opinion, exchange-data license, trading signal, or order-execution system. It cannot override a restrictive source-registry entry with a local terms-review attestation. A successful bounded research admission does not authorize customer display or redistribution.


## Bitemporal identity is a mandatory admission dependency

The market-data admission gate now requires three independent identity inputs for every requested ticker and market session:

1. An official evidence-backed bitemporal identity ledger (`data/reference/temporal-instrument-identity-ledger.template.json` is intentionally empty until original official evidence is captured). The resolver checks both the effective session interval and what was knowable at the decision timestamp.
2. A retained-original-byte verification report produced by `scripts/verify-temporal-identity-evidence.mjs`. Each record must match its ledger source URL, SHA-256 and byte length; missing captures, mismatches or verification timestamps after the decision block admission.
3. The existing official-directory reconciliation result. Its canonical instrument ID must equal the bitemporal resolution for the same ticker/session/decision timestamp.

The gate also requires an explicit `marketSessionDate` matching the snapshot's observation date. A current ticker/ISIN snapshot cannot substitute for historical effective-time identity. Missing or ambiguous identity, a later-known correction, unverified source bytes, or any disagreement returns `BLOCKED`.

Example evidence verification:

```sh
node scripts/verify-temporal-identity-evidence.mjs --ledger data/reference/temporal-instrument-identity-ledger.json --captures data/reference/temporal-identity-captures.json --verified-at 2026-12-29T10:00:00+02:00 --out /tmp/identity-byte-verification.json
```

The captures manifest maps each `record_id` to the retained original file path and exact source URL. It is an operator-supplied manifest, not evidence by itself; the verifier reads the actual bytes and recomputes SHA-256. The gate does not treat metadata-only resolution as byte verification. The current official ledger remains empty, so real instrument admission remains blocked until official effective-dated evidence and retained bytes are acquired. Unit-test fixtures validate contracts only and do not populate production evidence.
