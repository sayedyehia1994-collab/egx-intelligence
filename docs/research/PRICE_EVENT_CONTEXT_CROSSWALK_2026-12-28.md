# Price Discontinuity Event-Context Crosswalk — 2026-12-28

## Purpose

The historical price-discontinuity ledger identifies large price moves, unusually wide intraday ranges, and long gaps between available ticker bars. A flagged transition is not, by itself, proof of a corporate action, a bad print, or a genuine market move.

This crosswalk joins each flagged transition to relevant context already recorded in three research registries:
- the corporate-actions register;
- the issuer-events register;
- the research exclusion-window register.

Its purpose is to prioritize source reconciliation work, not to resolve it automatically.

## Matching rules

1. Corporate-action effective-date matches require a verified ticker mapping and an exact match between the transition date and a registered price-effective date: listing/trading effective date, split effective date, price-adjustment date, or ex-dividend date.
2. Supporting corporate-action dates such as record, entitlement, due, distribution, or subscription dates are reported separately and are never labeled price-effective-date matches.
3. Issuer-event matches use exact study-date or announcement-date matches. They provide event context only.
4. Transient research exclusion windows may be reported as event context when the transition interval overlaps a registered ticker-specific window. The source classification and date range are preserved.
5. Hard-regime quarantine windows are not event context. This includes `reported_final_delisting` (post-delisting OTC or stale archive bars), `inactive_market_mandatory_delisting_process`, and `special_trading_mechanism_review`. They are reported separately because these observations belong to a nonstandard or non-EGX trading regime, not because a new event explains each price move.
6. Unverified ticker mappings are not used to create corporate-action matches.

## Interpretation safeguards

- A context match does not prove that an event caused the price move.
- A registered event window does not establish a corporate action or an adjustment ratio.
- Hard-regime quarantine overlap is not counted as event context and does not imply that the regime change caused each individual price discontinuity.
- 
## Second case study: SUCE post-delisting archive regime

The priority list initially surfaced a 194.63% SUCE close move between 2021-08-04 and 2021-08-09, with a 198.66% intraday range. The EGX Listing Committee's 2021-02-07 final-delisting decision, reproduced by Mubasher, states that SUCE's listing was finally delisted and the company's data removed from the EGX database effective 2021-02-08. A separate EGX notice reproduced by Mubasher on 2021-08-01 moved dealing from the unlisted-securities ownership-transfer mechanism to automated order acceptance for unlisted securities for three years beginning 2021-08-03.

Accordingly, post-2021-02-08 SUCE archive bars are classified as hard-regime quarantine, not ordinary EGX continuous-trading observations. The source quality is explicitly secondary because the original EGX PDFs were not retrieved. This classification does not establish the cause of any individual price jump and does not enable price adjustment or performance admission.

Evidence:
- EGX final-delisting decision reproduced by Mubasher: https://www.mubasher.info/news/3759818/
- EGX 2021-08-01 trading-mechanism notice reproduced by Mubasher: https://www.mubasher.info/news/3835894/

## Additional final-delisting cases: PACH and WATP

Two more high-priority archive jumps were traced to post-delisting records:

- **PACH:** the EGX Listing Committee's 15 November 2023 final-delisting decision, reproduced by Mubasher, states that company data would be removed from the EGX database by the end of 16 November and shares transferred to the OTC ownership-transfer system from 19 November. The 2025-07-07 price discontinuity is therefore post-delisting archive data, not a normal EGX session return.
- **WATP:** the EGX Listing Committee's 2 December 2020 final-delisting decision, reproduced by Mubasher, states that company data would be removed from the EGX database at the end of that session and shares transferred to the unlisted-securities ownership-transfer system. The 2024-12 price discontinuities are therefore post-delisting archive data.

Both records are explicitly marked as secondary reproductions because the original EGX PDFs were not retrieved. They are hard-regime quarantine classifications only; they do not establish price-adjustment factors or validate individual OTC prints.

Evidence:
- PACH final-delisting notice reproduced by Mubasher: https://www.mubasher.info/news/4215774/Final-De-Listing-of-Paint-Chemicals-Industries-Pachin-PACH-CA-Main-Market-/
- WATP final-delisting notice reproduced by Mubasher: https://www.mubasher.info/news/eg/now/announcements/1277216/

## OIH and ODIN: demerger-linked capital changes

- **OIH:** the EGX Listing Committee approved the OFH spin-off and the OIH capital reduction; OFH was listed and OIH trading resumed on 2021-02-17, matching the 89.64% OIH archive transition. The register records the nominal-value reduction from EGP 0.42 to EGP 0.11 and the transfer of Beltone/Sarwa investments to OFH. The original EGX adjusted-data notice is still missing, so the nominal-value ratio is not used as an adjustment factor.
- **ODIN:** the EGX Listing Committee approved reducing nominal value from EGP 2.50 to EGP 0.98 while retaining 104m shares on 2021-12-01. ODID, the separate demerged company, was registered on 2021-12-05. The 80.23% ODIN archive transition on 5 December overlaps this event window, but ODID's listing date is not evidence of ODIN's adjusted-data or trading-resumption date. It remains context-only; no exact price-basis match or pure split factor is inferred without the original EGX ODIN notice and vendor-series reconciliation.

Both records remain secondary-only for price-basis purposes and have automatic adjustment disabled.

## APPC: compulsory main-market delisting

The EGX Listing Committee decided on 2020-12-10 to compulsorily delist Advanced Pharmaceutical Packaging (APPC) from the main market. Its later chart archive is therefore excluded from ordinary main-market performance. The original EGX decision attachments and the subsequent OTC transfer details were not retrieved; the hard-regime label is explicitly secondary-source based.

## IEEC and CFGH: relisting and ticker-change windows

- **IEEC:** after its 2006 delisting and OTC period, the company received a new SME listing in December 2021. The database entry was effective 2021-12-06 after FRA disclosure approval, and EGX welcomed the relisted company on 2021-12-27. The 11-month gap transition is linked to this relisting context; the first executable session still requires the original Operations Committee notice.
- **CFGH:** Concrete Fashion Group's issuer release confirms the demerger conclusion and trading commencement under ticker CFGH on 2024-03-24; AIVC trading was suspended from 2024-03-17 pending the demerger. Mubasher records the AIVC-to-CFGH ticker change effective 2024-03-24. Pre-demerger AIVC bars are not assumed comparable to CFGH bars.

Neither event window enables a price adjustment or performance admission.

## ASPI: horizontal demerger and capital reduction

The priority list also surfaced a 99.71% ASPI transition ending 2021-10-11. The EGX Listing Committee notice reproduced by Mubasher states that adjusted ASPI data would be registered from 2021-10-11 after issued capital was reduced from EGP 5.274bn to EGP 210.96m and nominal value from EGP 5 to EGP 0.20 as part of a horizontal demerger into the continuing financial-services company and two separately listed entities.

The event is registered as secondary-only context because the original EGX listing-committee price-basis bulletin was not retrieved. The issuer's June 2021 press release corroborates the demerger plan but is not the missing listing-committee price-basis notice. No 0.04 adjustment factor is inferred from the nominal-value ratio: the spin-off distribution and vendor adjusted-series basis must be reconciled first.

Evidence:
- EGX listing-committee approval reproduced by Mubasher: https://english.mubasher.info/news/21257545/Pioneers-Holding-gets-EGX-s-approval-for-capital-cut-name-change
- Issuer demerger-plan press release (corroboration only): https://s3.amazonaws.com/resources.inktankir.com/pioh/Press-Release-english-version-3.edited.docx.pdf

## Additional post-delisting archive cases: IRAX, GTHE, and DCRC

Three more high-priority archive jumps are now classified as non-EGX trading-regime observations:

- **IRAX:** the EGX Listing Committee's 4 October 2023 final-delisting notice states that data would be removed after the 8 October session and shares transferred to OTC order acceptance from 9 October. Ezz Steel's 1H 2024 interim report independently corroborates the delisting and Orders Market inclusion date. The 2024-12 archive jump is post-delisting.
- **GTHE:** VEON's 9 September 2019 parent-company release states that EGX published the final delisting decree and the shares were to be delisted at that session's end. The earlier 28 August notice was a suspension pending the final decree, not the final-delisting date. The 2020 and 2021 archive jumps are post-delisting.
- **DCRC:** the EGX Listing Committee's 29 November 2023 final-delisting notice states that data would be removed after 30 November and shares moved to OTC order acceptance from 3 December. An EGX Information Center monthly report copy for October 2026 still lists DCRC in OTC Orders. The 2025 and 2026 archive jumps are therefore OTC-regime observations.

These records carry explicit secondary-source quality labels; the original EGX delisting decrees were not retrieved. They are hard-regime quarantines only.

## COSG and REAC: EGX auction-based price discovery

The EGX Annual Report 2022 states that on 6 November 2022 the Exchange applied auction-session criteria for the first time to COSG and REAC, both low-liquidity securities, to establish prices more representative of value where liquidity and turnover were weak. COSG's 81.98% transition ending 10 November overlaps this special price-discovery regime. It is classified as a trading-mechanism quarantine, not a corporate action or a conventional continuous-market return. No price factor is inferred.

Evidence: EGX Annual Report 2022, page 10: https://enterprise.press/wp-content/uploads/2023/02/EGX-annual-report-2022.pdf#page=10

## MAAL: bonus-share context around the January 2022 discontinuity

The MAAL 109.88% transition ending 2022-01-12 falls immediately before a secondary-vendor split-history date of 2022-01-13. Marseilia's financial statements confirm a bonus issue of two shares for every five existing shares, with the FRA approval and commercial-register steps recorded in late 2021. This is a 1.4x share-count event, but that ratio alone does not explain a 109.88% price jump. The event is therefore linked only as context; no price factor is inferred pending the original EGX adjusted-data notice and vendor-series reconciliation.

Evidence:
- Marseilia issuer financial statements: https://marseilia.com/wp-content/uploads/2024/12/%D9%85%D8%B1%D8%B3%D9%8A%D9%84%D9%8A%D8%A7-%D8%A7%D9%84%D9%85%D8%B3%D8%AA%D9%82%D9%84%D9%87-31-3-2022.pdf#page=40
- Secondary 7-for-5 split-history date: https://6ix.com/stock/egx-maal/marseilla-al-masreia-al-khalegeya-for-holding-investment

## FTNS: proposed rights issue later rejected

The priority list also surfaced a 109.56% FTNS transition on 2025-08-31. The board's 2025-08-03 proposal, reported on 2025-08-04, sought to increase paid capital from EGP 82.15 million to EGP 232.15 million through a cash rights issue of approximately 1.82 new shares per existing share. The FRA later rejected publication of the capital-increase disclosure report on 2025-10-15; the EGX then moved FTNS to the inactive market effective 2025-10-16.

The 2025-08-31 move is therefore linked only to the proposal window as event context. The proposed increase was not treated as executed, no share-issuance factor is inferred, and no automatic adjustment is enabled.

Evidence:
- Proposed rights issue reported by Arab Finance: https://www.arabfinance.com/en/news/newdetails/27093
- FRA rejection and inactive-market transfer reproduced by Mubasher: https://old.mubasher.info/news/4509515/

This crosswalk never upgrades the source ledger's corporate-action status or disposition.
- No price adjustment, performance admission, BUY/SELL signal, or production eligibility is authorized.
- Unmatched transitions remain quarantined until primary-source and vendor-methodology reconciliation.

## Output

The report separates per-transition event-context links from hard-regime quarantine overlaps. Aggregate counts distinguish transient exclusion-window context, final-delisting quarantine, inactive-market mandatory-delisting quarantine, special trading-mechanism quarantine, corporate-action matches, issuer-event matches, transitions without event context (including quarantined rows), and transitions with no registered disposition at all. The priority list excludes observations already covered by hard-regime quarantine and selects the 100 highest-impact remaining unmatched transitions, sorted by absolute close move and then missing sessions.

This is a research triage artifact. It does not replace the official EGX circular, issuer disclosure, vendor raw-versus-adjusted methodology, or independent price-series reconciliation required before a transition can enter validated performance research.

## Initial case study: FERC merger/resumption transition

The 2025-09-10 FERC transition is now linked to a registered merger-related capital increase and trading resumption. The EGX listing-committee notice reproduced by Sigma states that issued capital increased from EGP 35.1 million to EGP 800 million, with 382.45 million new shares added from 2025-06-22. A separate Operations Committee notice reproduced by Okaz Invest states that trading resumed on 2025-09-10 and that the opening reference price was EGP 45.61.

The historical discontinuity ledger flags the 2025-09-10 transition as a 493.60% close-to-close move after a 109-session gap. This is consistent with a structural price-basis break across the merger suspension and reference-price reset, not a comparable ordinary-session return. The original EGX Operations Committee notice and vendor raw-versus-adjusted methodology have not yet been retrieved, so the event remains pending reconciliation and adjustment-ineligible.

Evidence:
- EGX listing-committee notice reproduced by Sigma: https://www.sigma-cap.com/main/news_page_exact?newsId=45643015&newsType=EGX
- Operations Committee notice reproduced by Okaz Invest: https://okazinvest.com/okaz/newDetails.aspx?id=1129247&nb=2
- Ferchem company profile confirming EGX:FERC: https://ferchem.com.eg/corporate-profile/
