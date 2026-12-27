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

The same audit identified nine series with fewer than 20 observations:

- RMTV
- AIH
- EGS30AJ1C016-EGP
- EGS3I0S1C019
- EGS48271C018-EGP
- EGS659O1C015
- LKGP
- MEGM
- MLIC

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
| MLIC | Misr Life Insurance | EGX classification page lists Misr Life Insurance, ISIN `EGS632D1C010` | **Issuer-name candidate; identity bridge pending.** Do not create a symbol alias from name similarity alone. |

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
