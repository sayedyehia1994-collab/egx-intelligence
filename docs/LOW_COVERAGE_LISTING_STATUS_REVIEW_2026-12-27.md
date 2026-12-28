# Low-Coverage Ticker Listing-Status Review — 2026-12-27

## Purpose and decision

This review separates three questions that must not be conflated:

1. **Archive coverage:** how many usable observations exist in the legacy OHLCV series?
2. **Issuer/security identity:** does the scanner ticker map to the exact EGX instrument / ISIN?
3. **Listing and trading regime:** what does the exchange say about the instrument's status, and when did that status apply?

A short or stale price series does not prove that a company is delisted, inactive, suspended, or not traded. Conversely, a current EGX classification does not prove that the legacy archive contains a complete historical series.

No raw prices, ticker aliases, listing-status events, or trade-eligibility flags are changed by this review.

## Scope

The 2026-12-24 legacy archive audit identified seven tickers whose series ended before the final five indexed sessions:

- RMTV
- MEGM
- BIDI
- EPPK
- NDRL
- SPHT
- ICLE

The initial audit identified nine series with fewer than 20 observations. A fresh read-only reconciliation of the archive files on 27 December 2026 confirms that MLIC now has 16 observations and is not in the fewer-than-20 group. The eight currently confirmed short series are:

- RMTV
- AIH
- EGS30AJ1C016-EGP
- EGS3I0S1C019
- EGS48271C018-EGP
- EGS659O1C015
- LKGP
- MEGM

These are archive diagnostics, not a delisting list. In particular, the 2026-12-24 ticker master is a TradingView scanner snapshot and marks source symbols as unverified; its company-name fields are not an authoritative identifier crosswalk.

## Evidence reviewed

### Official EGX listed-company classification page

URL: https://beta.egx.com.eg/en/listed/company-categories

The page exposes separate Most Active, Medium Activity and Inactive boards, as well as SME lists. The live page currently displays a dynamic classification and its page-level “Last Updated” field is not populated in the browser-rendered capture. The classification should therefore be treated as a current-state lead, not a historical point-in-time record.

The current page's extracted content includes:
- An Inactive Board entry for **El Badr Investment and Development BID**, ISIN `EGS3A2Z1C015`.
- An Inactive Board entry for **El Ahram Co. for Printing and Packing**, ISIN `EGS360A1C011`.
- A listed-company entry for **National Drilling**, ISIN `EGS735N2C012`.
- A listed-company entry for **Misr Life Insurance**, ISIN `EGS632D1C010`.
- A listed-company entry for **Rowad Tourism (Al Rowad)**, ISIN `EGS70281C018`.

The displayed names and ISINs are useful evidence leads. They do not, by themselves, prove that the scanner symbols BIDI, EPPK, NDRL, MLIC or RMTV are exact Reuters-code aliases for those ISINs. Do not create aliases from name similarity alone.

### EGX November 2026 monthly report

URL: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en

The report distinguishes listed-stock trading from unlisted-stock OTC trading and includes separate board / activity annexes. For November 2026 it reports 5,357,181 trades in listed stocks including SME and 3,439 trades in unlisted OTC stocks. This is market-wide context only; aggregate totals cannot classify an individual ticker.

The report's OTC section and board tables must be read in their correct annex context. A company appearing in an OTC annex is not evidence that it is currently a normally listed security, and OTC activity must not be treated as ordinary listed-board liquidity.

### MEGM issuer disclosures

- Issuer website: https://www.meg.com.eg/investorrelations/
- Nine-month 2026 interim financial statements: https://www.meg.com.eg/investorrelations/consolidated-fs/cons-sep-2026-en.pdf
- Announcement archive: https://english.mubasher.info/markets/EGX/stocks/MEGM/announcements

The issuer published nine-month 2026 interim financial statements, and the announcement archive identifies MEGM.CA with ISIN `EGS3C001C012`. This is strong evidence that the issuer remained an active reporting entity during 2026. It does not prove the legacy OHLCV series is complete, nor does it independently establish the exact current EGX board classification. The five-observation archive series must remain a data-coverage issue until the series-to-instrument join and market-data feed are reconciled.

## Case register

| Legacy source ticker | Scanner-master issuer label | Evidence lead | Current determination |
|---|---|---|---|
| RMTV | Rowad Misr Tourism Investment | EGX page lists Rowad Tourism (Al Rowad), ISIN `EGS70281C018`; names are not identical | **Unresolved identity.** Do not map RMTV to Rowad Tourism or infer delisting without a verified Reuters-code/ISIN bridge and effective-dated notice. |
| MEGM | Middle East Glass Manufacturing SAE | Issuer's 2026 interim statements and MEGM.CA announcement archive; ISIN `EGS3C001C012` | **Issuer active / archive coverage unresolved.** Five rows are not evidence of delisting or inactivity. |
| BIDI | El Badr Investment and Development - BID | EGX Inactive Board contains El Badr Investment and Development BID, ISIN `EGS3A2Z1C015` | **Inactive-board candidate; identity bridge pending.** Do not set a formal delisting date or add alias until the source ticker is tied to the exact ISIN by authoritative evidence. |
| EPPK | El Ahram Co. for Printing & Packing | EGX Inactive Board contains El Ahram Co. for Printing and Packing, ISIN `EGS360A1C011` | **Inactive-board candidate; identity bridge pending.** Inactive classification is not the same as delisting. |
| NDRL | National Drilling Co. | EGX classification page lists National Drilling, ISIN `EGS735N2C012`; 2026 monthly market material also shows activity | **Listed-instrument lead; archive coverage unresolved.** A historical same-day suspension/resumption is not a permanent suspension. |
| SPHT | El Shams Pyramids Co. for Hotels & Touristic Projects SAE | Prior November 2026 activity review identified a Medium Activity Board reference; exact current ISIN crosswalk not captured here | **Board-status lead only.** Reconfirm from a dated official EGX capture and exact ISIN before changing any status field. |
| ICLE | International Co. for Leasing SAE | Prior November 2026 activity review identified a Most Active Board reference; exact current ISIN crosswalk not captured here | **Board-status lead only.** Short archive coverage must not be interpreted as inactive or delisted. |
| AIH | Arabia Investments Holding SAE | No authoritative exact Reuters-code/ISIN bridge captured in this review | **Unresolved.** Keep source symbol unverified. |
| LKGP | The Holding Company for Financial Investment - The Lakah Group | No authoritative exact Reuters-code/ISIN bridge captured in this review | **Unresolved.** Keep source symbol unverified. |
| MLIC | Misr Life Insurance | EGX trading-debut disclosure identifies MLIC.CA and ISIN `EGS632D1C010` | **Identity confirmed by direct EGX disclosure.** Do not create a duplicate alias; use the exact issuer/security key only where needed. |

## Required evidence before status changes

For any ticker in this register, a status or alias change requires:

1. Exact instrument identity: Reuters code / EGX code / ISIN mapping, not company-name similarity.
2. An official EGX listing, delisting, suspension, resumption, transfer-to-OTC or board-classification record.
3. Effective date and effective session, including whether the record refers to listed-board trading, OTC order-market trading, or deals/ownership transfers.
4. Historical status timeline where the archive spans more than one regime. Current status must not be backfilled over the entire history.
5. A reproducible archive-series reconciliation showing which source file and dates belong to the instrument.

## Data and model handling

- Keep all raw observations unchanged.
- Do not forward-fill missing sessions or manufacture OHLCV bars.
- Do not remove an issuer solely because its history is short.
- Do not treat an Inactive Board classification as a delisting event.
- Do not treat OTC trades as normal listed-board liquidity or merge OTC and listed price histories without an explicit market-regime field.
- Do not infer that a missing date is a non-trading day; it may be a feed gap, suspension, board transition, or identity mismatch.
- Keep unresolved identities out of any identity-dependent automated decision path, while preserving them for research and manual review.
- Any status timeline must be effective-dated and immutable once sourced; corrections should append evidence rather than rewrite raw market history.

## Next work

1. Obtain a complete, dated official EGX classification export with instrument codes and ISINs, preserving all board lists and retrieval timestamp.
2. Reconcile each short-history source ticker to the exact instrument identifier.
3. Retrieve primary EGX notices for BIDI and EPPK status histories, and for any proposed delisting / transfer-to-OTC date.
4. Reconfirm ICLE and SPHT board status from the official exchange's dated records.
5. Investigate the RMTV / Rowad Tourism naming and code discrepancy without assuming they are the same security.
6. Rebuild per-ticker coverage only after identity reconciliation; compare the archive's last date with official market activity by venue.
7. Keep all changes research-only until primary-source evidence and historical effective dates are complete.

## Limitations

This document records research leads, not a complete point-in-time EGX universe. The EGX classification page is dynamic and its visible update timestamp was unavailable in the captured page. Secondary announcement mirrors and issuer disclosures can corroborate issuer activity but do not replace original EGX listing-status notices. No ticker master, market data, production universe, or trade gate is changed by this document.


## Follow-up identity checks — 2026-12-27

A second targeted source pass materially narrows several identity questions. This addendum supersedes any earlier wording in the case table where it was more tentative or implied a possible RMTV / Rowad Tourism match.

### RMTV is not Rowad Tourism (Al Rowad)

- TradingView's EGX:RMTV instrument profile identifies **Rowad Misr Tourism Investment**, ticker `RMTV`, ISIN `EGS70131C015`: https://www.tradingview.com/symbols/EGX-RMTV/
- A Mubasher company announcement dated 26 May 2021 independently states Reuters code `RMTV.CA` and ISIN `EGS70131C015`: https://english-old.mubasher.info/news/3812292/Release-from-Rowad-Misr-Tourism-Investment-RMTV-CA-Regarding-The-AGM//news
- The current EGX classification page lists **Rowad Tourism (Al Rowad)** under a different ISIN, `EGS70281C018`.

**Determination:** the two instruments have different ISINs. Do not map RMTV to Rowad Tourism (Al Rowad). RMTV's current listing / delisting status and effective date remain unresolved; a secondary report of delisting is not sufficient to create a production exclusion event.

### ICLE exact identity corroborated

- Mubasher's EGX profile identifies International Company for Leasing (IncoLEASE), ticker `ICLE`, ISIN `EGS67001C015`, listed on EGX since 13 June 2002: https://english.mubasher.info/markets/EGX/stocks/ICLE/profile
- A 15 December 2026 announcement record repeats the ISIN and Reuters code `ICLE.CA`: https://analystbro.net/markets/EGX/announcements

**Determination:** issuer identity is strongly corroborated, and late-2026 corporate announcements demonstrate continuing issuer disclosures. This does not prove a complete daily OHLCV history or a specific board classification on every historical date.

### SPHT exact identity corroborated

- Mubasher's EGX profile identifies El Shams Pyramids for Hotels and Touristic Projects, ticker `SPHT`, ISIN `EGS70H02C014`, listed on EGX since 24 September 2008: https://english.mubasher.info/markets/EGX/stocks/SPHT/profile
- Announcement records dated 12 and 21 October 2026 identify Reuters code `SPHT.CA` and the same ISIN: https://english-old.mubasher.info/news/4685198/El-Shams-Pyramids-For-Hotels-Touristic-Projects-SPHT-CA-Disclosure-Form-for-the-BoD-the-Shareholders-Structure/ and https://english-old.mubasher.info/news/4688351/correction-from-El-Shams-Pyramids-For-Hotels-Touristic-Projects-SPHT-CA-Concerning-the-Disclosure-Form-for-the-BoD-Shareholder-Structure//news

**Determination:** issuer identity is strongly corroborated and 2026 disclosures are present. Keep archive coverage separate from board classification and liquidity; do not treat a recent disclosure as proof of daily trading on every session.

### MEGM exact identity corroborated

The MEGM announcement archive identifies `MEGM.CA` and ISIN `EGS3C001C012`, while the issuer's own nine-month 2026 statements are published on its website. This strengthens the instrument join but does not repair or validate the five-row chart series.

### Identity status after this pass

- **RMTV:** exact identity identified as ISIN `EGS70131C015`; explicitly distinct from Rowad Tourism (Al Rowad), ISIN `EGS70281C018`. Current listing status unresolved.
- **ICLE:** identity corroborated as ISIN `EGS67001C015`; daily archive completeness and historical board timeline unresolved.
- **SPHT:** identity corroborated as ISIN `EGS70H02C014`; daily archive completeness and historical board timeline unresolved.
- **MEGM:** identity corroborated as ISIN `EGS3C001C012`; daily archive completeness unresolved.
- **BIDI / EPPK:** official EGX inactive-board name and ISIN leads remain, but the Reuters-code-to-ISIN bridge and effective historical status still require primary records.
- **MLIC:** direct EGX trading-debut disclosure confirms MLIC.CA / ISIN `EGS632D1C010`; it began trading 3 Dec 2026.
- **NDRL:** reproduced EGX committee notices identify NDRL.CA / ISIN `EGS735N2C012`; current EGX directory also lists that ISIN. Historical board timeline and daily-price continuity remain unresolved.
- **AIH / LKGP:** no authoritative crosswalk added.

No ticker master aliases, listing-status events, archive rows, or trading eligibility fields were changed.


## Primary EGX announcement cross-check — 2026-12-27

A further direct check of EGX's own news pages resolves the Reuters-code / ISIN joins for BIDI and EPPK. It also confirms that the archive-status question must remain separate from issuer disclosure activity.

### BIDI — exact code/ISIN bridge confirmed; status is not a delisting

- EGX's 2 December 2026 company announcement identifies **BIDI.CA**, company **El Badr Investment and Development**, and ISIN **EGS3A2Z1C015** on the same official page: https://beta.egx.com.eg/ar/news/298964
- The same official EGX page records a company disclosure concerning a court case, not a delisting decision.
- The live EGX classification page previously showed El Badr under the Inactive Board, but its current page extraction is dynamic and no dated historical status record was retrieved in this pass.

**Updated determination:** exact BIDI / EGS3A2Z1C015 identity bridge is now primary-source confirmed. The available evidence supports an inactive-board classification lead, but does not establish a formal delisting or its effective date. Company disclosures can continue while the share's trading classification is inactive; do not equate disclosure activity with normal listed-board trading. No exclusion event is created.

### EPPK — exact code/ISIN bridge confirmed; do not call it delisted

- EGX's 30 November 2026 official announcement identifies **EPPK.CA**, El Ahram Co. for Printing and Packing, and ISIN **EGS360A1C011** on the same page: https://beta.egx.com.eg/ar/news/298881
- The announcement is a company disclosure concerning a court case. It is not a delisting notice.
- A separate 12 November 2026 announcement reproduction reports that the Listing Committee required compliance with an earlier decision under Article 53 and warned that failure could lead to resubmission for a delisting-procedure decision. That is a warning / possible future procedure, not evidence that delisting had already taken effect: https://eac-finance.com/en/news-en/?egid_news_page=93
- The live EGX classification page previously exposed an Inactive Board entry for El Ahram with the same ISIN, but a dated official status timeline has not been retrieved.

**Updated determination:** exact EPPK / EGS360A1C011 identity bridge is now primary-source confirmed. The evidence does not support assigning a delisting effective date. Keep any inactive-board label distinct from formal delisting, and do not create an exclusion event.

### Official EGX live classification cross-check

The current EGX company-categories page was re-read on 27 December 2026: https://beta.egx.com.eg/en/listed/company-categories

Its current extracted Medium Activity Board includes the following exact ISIN/name pairs:
- El Shams Pyramids for Hotels & Touristic Projects — EGS70H02C014 (SPHT identity corroborated by the separate Reuters-code/ISIN announcement records already cited above).
- International Company for Leasing (IncoLEASE) — EGS67001C015 (ICLE).
- Middle East Glass Manufacturing — EGS3C001C012 (MEGM).
- National Drilling — EGS735N2C012 (NDRL).
- Misr Life Insurance — EGS632D1C010 (MLIC).
- Rowad Tourism (Al Rowad) — EGS70281C018.

This is a current-state exchange classification, not a historical point-in-time status series. It supports the current board leads for those exact ISINs, but it must not be backfilled across prior dates or treated as proof that the legacy chart archive is complete. RMTV remains a different instrument (EGS70131C015), not the Rowad Tourism instrument.

### RMTV — delisting evidence strengthened, primary notice still missing

- A secondary instrument/announcement record identifies a **Final Mandatory De-listing** for Rowad Misr Tourism Investment on 22 December 2021 and a later May 2022 notice referring to continued dealing through the automated order-acceptance system: https://www.decypha.com/en/stock-overview/public/----Rowad-Misr-Tourism-Investment---690
- The record identifies RMTV / ISIN EGS70131C015, which is distinct from Rowad Tourism (Al Rowad) / EGS70281C018.
- The original dated EGX delisting notice has still not been independently retrieved from the exchange.

**Updated determination:** RMTV's exact identity is established, and secondary evidence strongly indicates final mandatory delisting in December 2021 followed by a separate order-acceptance regime. Do not treat this as a verified primary-source event for automated exclusions until the original EGX notice and effective session are obtained. Do not alias it to Rowad Tourism.

### Revised next steps

1. Retrieve the original EGX notices and dated board-status records for BIDI and EPPK, including any later change from inactive-board status.
2. Retrieve the original EGX final mandatory-delisting notice for RMTV and verify the effective session and subsequent OTC / order-acceptance regime.
3. Preserve the current EGX classification snapshot with retrieval timestamp and exact ISINs; do not infer historical status from it.
4. Reconcile all seven short-coverage series against official activity by exact instrument and venue before considering any data-quality or status changes.

No ticker master aliases, listing-status events, raw archive rows, or trade-eligibility flags were changed by this research addendum.


## Classification snapshot correction and RMTV effective-date evidence — 2026-12-27

This correction is important because the EGX company-categories page is live and can change independently of this document.

### Current EGX page re-check

A fresh extraction of the official page at https://beta.egx.com.eg/en/listed/company-categories on 27 December 2026 returned:
- Most Active Board: 102 instruments.
- Medium Activity Board: 0 instruments.
- Inactive Board: 21 instruments.
- Inactive entries include El Ahram Co. for Printing and Packing — ISIN `EGS360A1C011` (EPPK identity bridge already confirmed from EGX announcement), and El Badr Investment and Development BID — ISIN `EGS3A2Z1C015` (BIDI identity bridge already confirmed from EGX announcement).

**Correction to the earlier addendum above:** the earlier extracted Medium Activity Board list naming SPHT, ICLE, MEGM, NDRL and MLIC is not the current result of this latest live-page read. Do not rely on that list as the present classification. The current page reports zero Medium Activity Board instruments. Because the page is dynamic and does not provide a dated historical classification export in this retrieval, this snapshot cannot be projected backward or treated as proof of the exact status on earlier sessions.

The latest page extraction is a point-in-time web observation, not a preserved official dated classification file. Preserve the retrieval date and re-fetch the source before any future status decision.

### RMTV — effective date corroborated by a reproduced exchange announcement

A more complete announcement record is now available from Mubasher:
https://english-old.mubasher.info/news/3892037/Final-Mandatory-De-listing-for-the-shares-of-Rowad-Misr-Tourism-Investment/

The record reproduces the Listing Committee decision dated 22 December 2021 and states:
- Final mandatory delisting of Rowad Misr Tourism Investment.
- Deletion from the EGX listed-company database effective from the beginning of the trading session on 26 December 2021.
- Subsequent dealing through the Automated Order Acceptance System for unlisted OTC securities.

This is stronger than an undated secondary status label because it specifies the instrument and effective session. However, the announcement is hosted by a secondary publisher, not retrieved from the original EGX notice archive in this pass.

**Determination:** RMTV / ISIN `EGS70131C015` has a well-specified reported delisting effective date of 2021-12-26, supported by a reproduced exchange announcement. Keep the evidence provenance explicitly marked as secondary reproduction pending retrieval of the original EGX-hosted notice. Do not alias RMTV to Rowad Tourism (Al Rowad), ISIN `EGS70281C018`. Any automated exclusion must retain this evidence-grade limitation and should not silently label the mirror as a primary source.

### MKIT source-evidence distinction

The MKIT decision reproduced by Sigma Capital states that the final mandatory delisting was approved on 12 August 2026, that the company was removed from the EGX listed-company database from the start of the 13 August 2026 session, and that its shares were admitted to the automated order-acceptance system for one month. Mubasher's announcement archive also reproduces the same decision and ISIN `EGS659O1C015`.

Sources:
- https://sigma-cap.com/main/news_page_exact?newsId=46064160&newsType=EGX
- https://www.mubasher.info/markets/EGX/stocks/MKIT/announcements

This corroborates the already-coded effective date and explicit ISIN alias in PR44, but neither page is the original EGX-hosted notice. PR44 therefore remains a technically validated research change with an outstanding primary-source provenance limitation.

### No production changes

This correction changes documentation only. It does not change raw OHLCV, ticker aliases, listing-status event JSON, signal eligibility, or trade gates.


## Legacy chart-series reconciliation after identity review — archive snapshot 2026-12-24

The legacy archive was inspected read-only in the separate historical repository `egx-screener-site`, using `chart-data-index.json` (as-of `2026-12-24`) and the exact `chart-data/{ticker}.json` files. Dates below are resolved from each file's integer `i` indices against the shared date index. No source file was copied or modified.

| Archive key | Observations | First observation | Last observation | Reconciliation note |
|---|---:|---|---|---|
| RMTV | 1 | 2021-12-16 | 2021-12-16 | The sole bar predates the reported delisting effective session 2021-12-26. No post-delisting RMTV bar is present in this archive. The 1-bar series is not a usable history, but there is no post-effective bar to remove. |
| MEGM | 5 | 2019-09-25 | 2022-04-28 | Extremely sparse; issuer disclosures in 2026 do not establish daily price coverage. Feed/series reconciliation remains open. |
| BIDI | 1,315 | 2019-01-03 | 2026-07-20 | The archive ends well before the 2026-12-24 index end. Current EGX inactive-board classification is consistent with a regime/coverage question but does not establish the date or cause of the last bar. |
| EPPK | 1,395 | 2019-01-02 | 2026-09-09 | The archive ends before the index end; current EGX inactive-board classification does not prove the exact effective date or explain all missing later observations. |
| NDRL | 55 | 2019-02-03 | 2026-10-07 | Sparse observations over a long span; not evidence of a continuous daily series or a permanent suspension. |
| SPHT | 44 | 2019-05-26 | 2026-11-02 | Sparse observations over a long span; continue source-feed and venue reconciliation. |
| ICLE | 158 | 2020-01-27 | 2026-12-17 | Latest of these seven, but still sparse relative to the full index; no claim of complete coverage. |
| EGS659O1C015 (MKIT ISIN-keyed series) | 5 | 2026-12-20 | 2026-12-24 | All five bars are after the reported 2026-08-13 delisting effective session and are within the OTC transition / unlisted period. PR44's explicit ISIN alias is therefore material: it excludes these five post-effective-date bars from the research listed-universe simulation while leaving the raw source file unchanged. |

### Interpretation and handling

- RMTV: the one archived bar is dated 2021-12-16, ten calendar days before the reported 2021-12-26 effective session. Do not apply an after-effective-date bar deletion to this single pre-effective observation. The symbol remains unsuitable for daily model use because one observation cannot support a time series.
- MKIT: all five ISIN-keyed bars occur after the reported effective delisting date. PR44 correctly quarantines them from the listed-security research universe; this is not a deletion from the archive and does not imply the OTC observations are invalid for a separately modeled OTC dataset.
- BIDI and EPPK: their archive last dates are 20 July and 9 September 2026 respectively. Current inactive-board status is not enough to infer when their listed-board trading ended. Obtain the dated board transition / trading notice and compare it with the last archive observation.
- MEGM, NDRL, SPHT and ICLE: low counts or long gaps may reflect source selection, feed omissions, market regime or trading frequency. Do not convert missing bars into zero-volume bars, forward-fill, or infer suspension/delisting without official evidence.
- This reconciliation establishes what is present in the legacy archive, not the completeness or licensing of that feed. The archive remains a research input only; it is not promoted into the production repository.



## Latest CI and issuer-status follow-up — 2026-12-27

### Current-head validation

The validation workflow for the exact PR head `9d35c1ebd92b77e7394d2d689c1514d797126de8` (Run 586: https://github.com/sayedyehia1994-collab/egx-intelligence/actions/runs/52120413413) has now completed successfully. Its validation job completed with conclusion `success`; all listed validation steps, including market-data quality, research diagnostics, financial statement contracts and source-grounded accounting samples, completed successfully. Earlier runs 584 and 585 also completed successfully. This is CI evidence for the repository contracts and research jobs, not evidence that the legacy price archive is complete or that the research strategies are investment-validated.

### BIDI — continued EGX issuer notices, but no proven status transition

- EGX's live company-categories page, re-read on 27 December 2026, currently places El Badr Investment and Development BID (ISIN `EGS3A2Z1C015`) in the Inactive Board. The page is dynamic and is not an effective-dated status history: https://beta.egx.com.eg/en/listed/company-categories
- A market-announcement reproduction dated 3 December 2026 records a Listing Committee decision imposing an EGP 40,000 financial penalty for financial-statement filing violations, with a further reporting deadline: https://eac-finance.com/en/news-en/?egid_news_page=39
- A further 16 December 2026 reproduction records another EGP 40,000 penalty and an additional 15-day period for filing the 30 September 2026 quarterly statements: https://eac-finance.com/en/news-en/?egid_news_page=15
- These notices confirm continuing listing-rule oversight and issuer reporting obligations, but they do not establish a delisting decision, the effective date of an Inactive Board transition, or normal listed-board trading.

**Determination:** keep BIDI's exact Reuters-code/ISIN identity bridge, preserve the current Inactive Board observation with retrieval date, and do not create a delisting event or infer the reason/date of the last archived price bar.

### EPPK — Article 53 warning, trading resumption, and later suspension are separate events

- A reproduced Listing Committee notice dated 12 November 2026 states that the company was required to comply with an earlier Listing Committee resolution under Article 53 and respond to EGX inquiries; failure could lead to the company's case being resubmitted for a decision to proceed with delisting procedures. This is a warning and possible future procedure, not a final delisting: https://eac-finance.com/en/news-en/?egid_news_page=93
- Mubasher's announcement archive records a resumption of trading on 7 September 2026 following an FRA release, with trading to resume from 10:50 AM that session: https://english.mubasher.info/markets/EGX/stocks/EPPK/announcements
- A report published 9 December 2026 states that EGX, the Ministry of Investment and FRA intervened to settle the company's QNB debt and halt bankruptcy proceedings, but that trading remained suspended pending an official EGX announcement on the settlement developments and required disclosures: https://manassa.news/en/news/35415
- The official EGX page continues to identify EPPK.CA with ISIN `EGS360A1C011` in its 30 November 2026 issuer disclosure: https://beta.egx.com.eg/ar/news/298881

**Determination:** the evidence supports a sequence of distinct regulatory and trading events (Article 53 compliance warning, a September resumption, and a later reported suspension pending disclosure). It does not establish a final delisting or a definitive effective date for the current inactive-board classification. Do not collapse these into one delisting event. Retrieve the underlying dated EGX/FRA notices and attachments before changing any status timeline or exclusion logic.

### Required next evidence

1. Obtain the underlying EGX/FRA source documents for EPPK's 7 September resumption and subsequent suspension, including effective session/time and reason.
2. Obtain a dated EGX board-status history for BIDI and EPPK; current Inactive Board membership alone is insufficient.
3. For BIDI, retrieve any notice that defines when and why its market classification changed, and distinguish inactive-board status from formal delisting.
4. Keep raw OHLCV, ticker aliases, listing-status event data and trade gates unchanged until primary notices and effective dates are verified.

No production code, raw market data, aliases, status events or trade eligibility were changed by this follow-up.


## EPPK / BIDI chronology refinement — 2026-12-27

This addendum records additional dated announcement entries found after the previous follow-up. The announcement archives below reproduce EGX / FRA notices and issuer releases; where the original EGX-hosted notice or attachment was not directly retrieved, the provenance remains secondary.

### EPPK chronology (do not collapse into a delisting flag)

- **7 Sep 2026:** the announcement archive records that trading was to resume from 10:50 AM on the same session following an FRA release. This is a resumption event, not evidence of permanent reinstatement or of uninterrupted trading afterward: https://english.mubasher.info/markets/EGX/stocks/EPPK/announcements
- **7 Sep 2026 committee / 8 Sep publication:** a reproduced Listing Committee decision records an EGP 25,000 penalty for violation of Article 34 of the Listing Rules: https://eac-finance.com/en/news-en/?egid_news_page=230
- **22 Sep 2026 committee / 23 Sep publication:** a further reproduced decision records an EGP 20,000 penalty for violation of Article 46 and an additional period to provide financial statements: https://eac-finance.com/en/news-en/?egid_news_page=202
- **11 Nov 2026 committee / 12 Nov publication:** Article 53 compliance warning and possible referral for a decision to proceed with delisting procedures if the company failed to comply: https://eac-finance.com/en/news-en/?egid_news_page=93
- **26 Nov 2026:** Mubasher's announcement archive lists a company release concerning a settlement contract with QNB: https://english.mubasher.info/markets/EGX/stocks/EPPK/announcements
- **9 Dec 2026:** the same archive lists a company update concerning a lawsuit; separately, Al Manassa reported the settlement of QNB debt and that trading remained suspended pending an official EGX announcement and required disclosures: https://english.mubasher.info/markets/EGX/stocks/EPPK/announcements and https://manassa.news/en/news/35415

**Determination:** available records show multiple distinct legal, disclosure, listing-compliance and trading-status events. They do not establish a final mandatory delisting. The September resumption does not prove current trading; the December reported suspension does not by itself prove formal delisting. Require the original EGX/FRA notices and exact effective sessions before modeling the sequence.

### BIDI chronology refinement

- The reproduced 3 December notice records the 2 December Listing Committee decision imposing an EGP 40,000 penalty for Article 46 financial-statement filing violations and granting an additional period: https://eac-finance.com/en/news-en/?egid_news_page=39
- The reproduced 16 December notice records a further EGP 40,000 penalty and an additional 15-day period: https://eac-finance.com/en/news-en/?egid_news_page=15
- The issuer announcement archive also contains later 2026 company disclosures and board / investor-relations updates, including 26 November and 2 December items: https://foudalens.com/ar/disclosures/BIDI.CA

**Determination:** ongoing disclosure and listing-rule enforcement do not establish normal daily trading, nor do they prove formal delisting. Preserve the current Inactive Board observation as a dated live-page snapshot only. No historical status transition or delisting event is inferred.

No production code, raw market data, ticker aliases, listing-status event records, or trade gates were changed.


## Direct EGX / announcement-archive evidence update — 2026-12-27

### BIDI — documented trading halt, later listing-rule enforcement

The BIDI announcement archive identifies the issuer as BIDI.CA / ISIN `EGS3A2Z1C015` and records:
- **20 July 2026:** a notice that dealings in BIDI shares were suspended until a statement was received from the company.
- **20 October 2026:** Listing Committee financial-statement compliance penalty under Article 46.
- **3 November 2026:** a further Article 46 penalty and deadline.
- **2 December 2026:** a further Article 46 penalty and additional deadline, with the issuer's position to be resubmitted to the Listing Committee if it failed to comply.

Source archive: https://www.mubasher.info/markets/EGX/stocks/BIDI/announcements

**Determination:** the dated suspension notice is stronger evidence than the current dynamic Inactive Board category for explaining why BIDI's archive ends on 20 July 2026. However, a trading suspension pending a company statement is not a final delisting. Later Article 46 penalties do not prove that trading resumed or that the issuer was delisted. Preserve the event as a suspension notice with its own effective date; do not create a delisting event.

### EPPK — EGX-hosted settlement disclosure and separate resumption record

- **7 September 2026:** the announcement archive records an FRA release and resumption of trading in EPPK shares during that session at 10:50 AM. Source: https://english.mubasher.info/markets/EGX/stocks/EPPK/announcements
- **14 December 2026:** the EGX-hosted company disclosure identifies EPPK.CA / ISIN `EGS360A1C011` and specifically concerns the settlement contract dated 26 November 2026 between QNB and El Ahram Printing and Packing. EGX page: https://beta.egx.com.eg/ar/news/299424
- **30 November 2026:** EGX-hosted disclosure identifies the same issuer and ISIN in relation to a court case, with a hearing adjourned to 27 December 2026. EGX page: https://beta.egx.com.eg/ar/news/298881
- **11 November 2026 committee decision, published 12 November:** Article 53 notice to comply with an earlier Listing Committee resolution and respond to EGX inquiries; failure could result in the status being resubmitted for a decision to proceed with delisting procedures. This is a procedural warning, not a final delisting. Reproduced notice: https://eac-finance.com/en/news-en/?egid_news_page=93

**Determination:** EGX's own 14 December disclosure confirms the settlement contract existed and identifies its date and parties. It does not, by itself, prove that trading resumed after the September event or that a later suspension ended. The Article 53 notice is not a final delisting decision. Keep the events separate and do not mark EPPK finally delisted without the final Listing Committee decision and its effective session.

### Regulatory-rule interpretation

The FRA's 2026 listing-rules PDF distinguishes mandatory delisting procedures and other listing-status outcomes; an Article 53 warning or a trading halt is not interchangeable with a final delisting decision. The applicable rule text must be read together with the issuer-specific final EGX decision and effective date: https://www.fra.gov.eg/wp-content/uploads/2026/09/النسخة-النهائية-لقواعد-القيد-اغسطس-2026.pdf

No production code, raw market data, ticker aliases, listing-status event records, or trade gates were changed in this documentation update.


### FRA rule text — evidence standard for recording a delisting event

The FRA's official rules updated August 2026 state in Article 53 that delisting is carried out by a reasoned decision of the EGX Listing Committee, and that the delisting decision takes effect from the date specified in that committee decision. The same rules require EGX to disclose the correspondence and decisions relating to the application of Article 53. Article 53 bis separately describes the process for companies failing continuing-listing requirements, including a step to refer the case to the Listing Committee for a decision to proceed with delisting procedures.

Official FRA rules, August 2026, Article 53 and Article 53 bis, PDF pages 55–56: https://www.fra.gov.eg/wp-content/uploads/2026/09/النسخة-النهائية-لقواعد-القيد-اغسطس-2026.pdf

**Research control derived from the rule:** do not encode a final delisting merely from an Article 53 warning, a referral for consideration, a trading suspension, or an Inactive Board category. Require the reasoned Listing Committee delisting decision and its specified effective date. A decision to "proceed with delisting procedures" is a procedural stage, not necessarily the final delisting decision itself.


## Additional issuer-specific evidence — SPHT, MLIC, MEGM (27 Dec 2026)

### MLIC — short history is explained by a new trading debut, not missing legacy history

EGX's own 3 December 2026 announcement records the trading debut ceremony for Misr Life Insurance. The EGX notice confirms the shares began trading on 3 December 2026 following the public offering of 750 million shares (15% of capital) at EGP 12.80. EGX source: https://beta.egx.com.eg/ar/news/299076

The 23 November 2026 EGX/FRA prospectus disclosure identifies MLIC.CA and ISIN `EGS632D1C010`: https://beta.egx.com.eg/ar/news/298419

**Determination:** the very short daily-price series for MLIC is consistent with a newly trading security whose first trading session was 3 December 2026. Do not classify its short history as a feed failure, suspension or delisting. Do not backfill pre-listing prices. Its limited sample remains unsuitable for long-window technical or strategy validation.

### SPHT — current issuer disclosure, but no proof of daily trading continuity

EGX's 8 December 2026 disclosure identifies Al Shams Pyramids Hotels and Tourist Projects, Reuters code `SPHT.CA`, ISIN `EGS70H02C014`, and records the company's explanation for delayed submission of its financial statements for the period ended 30 September 2026: https://beta.egx.com.eg/ar/news/299206

EGX also published a 29 November 2026 disclosure concerning use of proceeds from the capital increase for the period ended 30 September 2026: https://beta.egx.com.eg/ar/news/298736

**Determination:** issuer identity and continuing disclosure activity are supported by direct EGX records. These disclosures do not establish that the security traded on each session or explain why the legacy price archive ends on 2 November 2026. Retain the short series as research-only; do not infer delisting or suspension without an effective-dated trading notice.

### MEGM — recent company disclosure despite extremely sparse legacy price history

A 6 October 2026 reproduced issuer disclosure identifies Middle East Glass Manufacturing as `MEGM.CA`, ISIN `EGS3C001C012`, and records submission of a board/shareholder-structure disclosure for the period ended 30 September 2026 under Article 30: https://eac-finance.com/en/news-en/?egid_news_page=179

**Determination:** this is evidence of a recent issuer disclosure, not evidence of daily trading continuity or a listing-status change. The legacy archive still contains only five observations (2019-09-25 to 2022-04-28). Preserve all five raw observations, flag the series as severely incomplete for price-based research, and do not infer delisting from the data gap alone.

### Secondary status feeds — conflicting labels are not sufficient for automated action

A third-party coverage page currently labels some EGX securities (including BIDI, ICLE, MEGM and NDRL) as delisted or withdrawn. This conflicts with direct EGX disclosures and/or the EGX live category/issuer records for some names, and the provider's methodology and source timestamps do not establish the effective legal event. Treat these labels as investigation leads only. They must not override dated EGX/FRA decisions or drive automatic exclusion events: https://sahmmena.com/coverage

No production code, raw market data, ticker aliases, listing-status event records, or trade gates were changed.


## Additional issuer-specific evidence — ICLE and NDRL (27 Dec 2026)

### ICLE — continuing issuer / regulatory activity

- EGX's live company-categories page includes International Company For Leasing (IncoLEASE), ISIN `EGS67001C015`, in its current company directory: https://beta.egx.com.eg/en/listed/company-categories
- A 15 December 2026 announcement reproduced with source attribution to EGX identifies ICLE.CA / ISIN `EGS67001C015` and concerns the Board of Directors and Executive Managers: https://english.mubasher.info/news/eg/now/announcements/4198359/Release-from-International-Company-For-Leasing-IncoLEASE-ICLE-CA-Concerning-the-Board-of-Directors-the-Executive-Managers
- The same date has a separate Board decisions disclosure: https://sigma-cap.com/main/news_page_exact?newsId=46213990&newsType=EGX
- FRA Decision 3670/2026 dated 10 November 2026 grants IncoLEASE a real-estate-finance activity license: https://fra.gov.eg/wp-content/uploads/2026/11/3670.pdf

**Determination:** company identity and ongoing issuer/regulatory activity are corroborated. These records do not establish the reason the legacy daily-price archive ends on 17 December 2026 or prove that every session traded. No suspension/delisting event is inferred from the sparse archive.

### NDRL — current EGX directory identity and continuing filings; compliance notices are not delisting

- EGX's live company-categories page includes National Drilling, ISIN `EGS735N2C012`: https://beta.egx.com.eg/en/listed/company-categories
- 2026 filings include 9M 2026 financial results (12 November), H1 2026 results (13 August), and board/shareholder disclosure forms (including 11 October and 16 July): https://financialfilings.com/companies/national-drilling/2026/
- Listing Committee decisions dated 22 July and 29 July 2026, reproduced with issuer identity `NDRL.CA.` / ISIN `EGS735N2C012`, record warnings to comply with Articles 31, 6, 18, 34 and 47 bis of the Listing Rules / executive regulations: https://eac-finance.com/news/?egid_news_page=348 and https://eac-finance.com/news/?egid_news_page=322

**Determination:** NDRL has current directory presence and 2026 filing/compliance activity. The cited committee notices are compliance warnings, not final delisting decisions. The archive's 55 observations ending 7 October 2026 remain a price-feed coverage issue; do not infer suspension or delisting without a dated EGX trading-status decision.

No production code, raw market data, ticker aliases, listing-status event records, or trade gates were changed.


## Exact legacy-series slot reconciliation for five low-coverage issuers — 27 Dec 2026

Read-only inspection of `egx-screener-site/chart-data-index.json` (snapshot as of 24 Dec 2026) and the exact per-ticker `chart-data/*.json` arrays produced the following counts. The denominator is the number of dates in the legacy shared index between each series' first and last observed date. These are **shared archive index slots**, not an independently verified EGX trading calendar; an absent slot does not prove that the security traded and the feed missed a print.

| Ticker | Observations | First | Last | Shared index slots in span | Absent slots |
|---|---:|---|---|---:|---:|
| MLIC | 16 | 2026-12-03 | 2026-12-24 | 16 | 0 |
| NDRL | 55 | 2019-02-03 | 2026-10-07 | 1,863 | 1,808 |
| ICLE | 158 | 2020-01-27 | 2026-12-17 | 1,674 | 1,516 |
| SPHT | 44 | 2019-05-26 | 2026-11-02 | 1,804 | 1,760 |
| MEGM | 5 | 2019-09-25 | 2022-04-28 | 636 | 631 |

### Interpretation

- **MLIC:** all 16 shared index slots from its first trading session (3 Dec) through the archive snapshot (24 Dec) are present. Its short series is explained by the recent trading debut and is complete relative to this archive index window. This does not validate prices against an independent licensed source.
- **NDRL:** only 55 of 1,863 shared index slots are present (2.95%). This is an extreme sparse-history condition; no inference of delisting or suspension is justified by the missing slots.
- **ICLE:** 158 of 1,674 slots are present (9.44%). Its latest bar is 17 Dec, immediately after a 15 Dec issuer disclosure; this does not establish whether later sessions traded or whether the archive missed prints.
- **SPHT:** 44 of 1,804 slots are present (2.44%). Its 8 Dec EGX disclosure post-dates the last archive bar (2 Nov), but disclosure activity is not evidence of daily trading continuity.
- **MEGM:** 5 of 636 slots are present (0.79%). Its October 2026 issuer disclosure post-dates the last archive bar by years; retain the raw sparse observations but block price-based historical conclusions until a reliable series is obtained.

No observations were added, removed, forward-filled or altered. No ticker alias, listing-status event, trade eligibility or production code was changed by this audit.
