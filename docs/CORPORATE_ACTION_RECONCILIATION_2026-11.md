# November 2026 Corporate-Action Reconciliation

**Status:** research-only; no historical prices are modified and no automatic adjustment is approved.

## Scope and controlling source

The EGX Information Center's November 2026 Monthly Report, page 8, lists:
- Wadi Kom Ombo Land Reclamation (ISIN EGS01071C017): stock dividend, ratio 1:0.5, report date 2026-11-04.
- Suez Canal Bank S.A.E. (ISIN EGS60231C015): stock dividend, ratio 1:0.5, report date 2026-11-12.
- Integrated Engineering Group S.A.E. (ISIN EGS3E3B1C014): rights issue, 400,000,000 shares increase, right-share price EGP 0.1025, report date 2026-11-22.
- Misr Life Insurance (ISIN EGS632D1C010): stock split, ratio 1:10, report date 2026-11-11.
- Orascom Construction PLC (ISIN EGS95001C011; ticker ORAS): capital increase from 110,243,935 to 207,445,294 shares, report date 2026-11-30; subsequent issuer and EGX listing-committee evidence identifies a share-for-share exchange with OCI N.V.

The report's Date column is retained as `reportedDate`. It is not a universal ex-date or price-adjustment date.

Primary source: [EGX November 2026 Monthly Report, page 8](https://beta.egx.com.eg/api/periodicals/reports/56142/file/en).

## Event-by-event evidence status

| Event | What is supported | Still unresolved | Safe system treatment |
|---|---|---|---|
| WKOL | EGX issuer notice identifies WKOL.CA and ISIN EGS01071C017. The monthly report records the 1:0.5 stock dividend on 2026-11-04. | An EGX Listing Committee decision dated 2026-10-20, reproduced by a market-information provider, states entitlement through the 2026-11-03 close and a reference price from the start of 2026-11-04. The original EGX circular and vendor adjustment basis still need reconciliation. | Keep 2026-11-04 as reported date; do not infer ex-date from distribution date. |
| CANA | Monthly report records a 1:0.5 stock dividend dated 2026-11-12. The existing register has an exDividendDate field for that date, based on a secondary-hosted EGX notice. | An issuer notice reproduced by a market-information provider states entitlement through 2026-11-11 and trading ex-right from 2026-11-12. The original EGX circular and vendor raw/adjusted-price convention have not been reconciled. The diagnostic close ratio is 1.021464 versus a mechanical theoretical ratio of 0.666667; this divergence is a review flag, not proof of bad data or an adjustment factor. | Keep adjustment blocked; investigate circular and vendor history before any transformation. |
| INEG | EGX's 7-Dec post-execution page and 21-Dec official EGX disclosure page identify INEG.CA / ISIN EGS3E3B1C014 and directly confirm the 400m-share rights issue at EGP 0.1025, 500m shares before / 900m after, entitlement through 19-Nov, subscription reopening 20-Dec and closing 22-Dec, 390,398,475 subscribed and 9,601,525 remaining. | The 23-Dec stage-two coverage disclosure is still available only as a secondary reproduction. The monthly report's 22-Nov date is consistent with the first session after the 19-Nov entitlement cutoff, but no explicit ex-right label or pre-right reference close has been independently confirmed. | No theoretical ex-right price or factor. Preserve 22-Nov as reported; do not infer a price adjustment. |
| MLIC | Monthly report records a 1:10 split dated 2026-11-11. The price archive used in the diagnostic begins on 2026-12-03 and therefore has no pre-event price window. | A reproduced EGX Listing Committee decision dated 2026-11-03 states database inclusion after the nominal-value split from the start of 2026-11-11. The available chart archive still begins on 2026-12-03, so there is no pre-event market-price window. Vendor price basis remains unverified. | No split adjustment from this archive; preserve the missing-window status. |
| Orascom Construction | Issuer announcement dated 2026-11-30 confirms 97,201,359 new shares admitted to EGX and ADX and total issued shares of 207,445,294. An EGX Listing Committee decision reproduced by a market-information provider identifies ISIN EGS95001C011, ticker ORAS, a share-for-share exchange ratio of 0.4634 Orascom shares per OCI N.V. share, and trading from 2026-11-30. The new shares were allocated to OCI shareholders. | Obtain the original EGX listing circular and reconcile licensed vendor price history and the appropriate treatment of the acquisition/share issuance. This is not a pro-rata bonus issue to existing ORAS shareholders. | Mapping is now verified; retain the action as capital-increase-unclassified for price-adjustment purposes and keep all automatic adjustments blocked. |

## Primary EGX pages reviewed

- [WKOL issuer identity notice](https://beta.egx.com.eg/ar/news/298632): confirms company name, WKOL.CA and ISIN. [Reproduced EGX Listing Committee decision](https://www.sigma-cap.com/main/news_page_exact_ar?newsId=46159507&newsType=EGX) gives the 2026-11-03 entitlement cutoff and 2026-11-04 reference-price session; the original circular is still required for primary-source certification.
- [INEG post-execution disclosure page](https://beta.egx.com.eg/ar/news/299201) confirms company name, INEG.CA and ISIN. More importantly, the [21-Dec official EGX disclosure page](https://beta.egx.com.eg/ar/news/299737) directly publishes the rights issue terms: entitlement through 19-Nov, subscription price EGP 0.1025, 500m shares before / 900m after, 400m new shares, 390,398,475 subscribed and 9,601,525 remaining, with subscription reopening 20-Dec and closing 22-Dec. The linked FRA PDF is not required to read those figures because the EGX page itself publishes them. The [23-Dec stage-two coverage disclosure](https://numbstr.com/disclosures/9e41ce25-598b-40d5-ad17-120b06e31975) remains a secondary reproduction.
- [EGX listed-stocks directory](https://beta.egx.com.eg/en/listed/stocks): current exchange directory; useful for instrument identity cross-checks, not historical event-date proof.
- [CANA issuer notice reproduction](https://openstockeg.com/news?page=84): states 2026-11-11 entitlement cutoff and 2026-11-12 ex-right trading/distribution; original EGX circular still required. [Suez Canal Bank 2026 press release](https://scbank.com.eg/Press_SCB_H3_2026.aspx) independently confirms the 500m bonus-share distribution and 1.5bn total effective 2026-11-12.
- [MLIC split decision reproduction](https://www.mubasher.info/news/eg/now/announcements/4187370/): states the 10-to-1 nominal-value split and database inclusion from 2026-11-11; the historical price archive has no pre-listing window.
- [Orascom Construction issuer announcement](https://orascom.com/updates/orascom-construction-confirms-admission-of-new-shares-to-listing-and-trading-on-adx-and-egx/): confirms admission of 97,201,359 new shares and total issued shares of 207,445,294. [Reproduced EGX Listing Committee decision](https://www.okazinvest.com/okaz/newDetails.aspx?id=1311690&nb=2) provides ISIN EGS95001C011, share-for-share exchange mechanics, 0.4634 exchange ratio and 2026-11-30 trading start; original circular still required for primary-source certification.
- [EGX November 2026 Monthly Report](https://beta.egx.com.eg/api/periodicals/reports/56142/file/en): controlling source for the five reported event rows and terms printed on page 8.

## Diagnostic result and safety gate

The latest price-window artifact (run 51995292884) contains 5 registered events, 5 verified ticker mappings, 5 available price series and 20 anchor windows, including ORAS. ORAS has 1,935 bars from 2019-01-03 through 2026-12-24. Its 2026-11-29 close was EGP 414.53 and its 2026-11-30 close was EGP 785.00, an observed +89.3711% close-to-close ratio of 1.893711. The price-discontinuity ledger independently flags this transition as an 89.37% extreme close move. The same date is the listing/trading effective date for 97,201,359 newly issued shares in the OCI N.V. share-for-share exchange. The event is now added to manual research quarantine for the 2026-11-30 date only; any portfolio signal path crossing that date is excluded from the event-window sensitivity variant, not from raw data or the main unadjusted historical series. This does not prove the price move invalid or determine the correct adjustment. The artifact still reports:
- `automaticAdjustmentEnabled: false`
- `adjustmentReadyEvents: 0`
- `rawVersusAdjustedVendorBasis: "unknown"`
- `tradeGate: "blocked_pending_primary_circular_and_vendor_reconciliation"`

For CANA, the underlying legacy chart archive records 34.01 on 2026-11-11 and 34.74 on 2026-11-12 (close ratio 1.021464). A mechanical 1:0.5 stock-dividend ratio implies 0.666667 before considering market movement; the observed +2.15% close-to-close move is therefore a large directional divergence from the mechanical ratio, not proof of a bad price. The bank itself later confirmed 500m bonus shares and a 1.5bn post-increase total effective 2026-11-12. Close-to-close movement may include ordinary market movement, liquidity effects, other disclosures, or vendor pre-adjustment. It must not be converted into an automatic price correction.

## Next evidence tasks

1. Obtain and inspect the original EGX/company corporate-action circular for WKOL and confirm the first ex-dividend session.
2. Obtain the original CANA circular and reconcile its event terms with the exact vendor price history around the event.
3. For INEG, retain the newly retrieved 21-Dec EGX page as primary evidence for subscription terms and covered/remaining share counts. Still obtain the original 23-Dec stage-two coverage notice and an explicit ex-right/reference-price circular before any theoretical adjustment.
4. Obtain the MLIC split implementation notice and a pre-event licensed price history; the current chart archive cannot supply the missing November comparison.
5. Obtain the original EGX listing circular for ORAS and reconcile the share-for-share acquisition issuance against licensed vendor price history; do not treat the new shares as a pro-rata bonus issue.

**Release rule:** no price-series mutation, factor approval, or BUY eligibility until instrument identity, primary event terms, effective session, and vendor adjustment basis are independently reconciled and covered by tests.


## Additional primary EGX notice links located on 2026-12-27

The following issuer/listing notices were located after the initial reconciliation. These improve the source trail, but do **not** establish the raw-versus-adjusted convention of the legacy chart archive:

- **WKOL:** [EGX issuer-release page, NewsID 296244](https://www.egx.com.eg/en/NewsDetails.aspx?NewsID=296244), published 2026-10-20, is the exchange source page for the release concerning distribution of stock dividends. The archived attachment copy is [available here](https://foudalens.com/disclosures/WKOL.CA/bonus_rights/2026-10-20_296244_1.pdf); it is an EGX-attributed copy, not a direct EGX-hosted download. The EGX November monthly report remains the controlling source for the 1:0.5 ratio and 2026-11-04 reported date. The original page's attachment and date semantics must still be reconciled against the vendor history.
- **CANA:** [EGX issuer-release page, NewsID 296625](https://www.egx.com.eg/en/NewsDetails.aspx?NewsID=296625), published 2026-10-27, links the bank's stock-dividend distribution release; the [EGX-hosted PDF attachment](https://www.egx.com.eg/downloads/Bulletins/346340_1.pdf) is directly referenced by that page. The browser retrieval of the PDF was unavailable during this review, so its contents were not independently transcribed. The bank's [official H2 2026 press release](https://scbank.com.eg/Press_SCB_H3_2026.aspx) independently confirms 500m bonus shares and a 1.5bn post-increase total effective 2026-11-12. The EGX monthly report confirms the 1:0.5 ratio and 2026-11-12 reported date. The close-ratio divergence and vendor basis remain unresolved.
- **ORAS:** official EGX pages now retained directly in the register: [29-Nov listing/capital-increase notice](https://beta.egx.com.eg/ar/news/298732) and [8-Dec new-share distribution notice](https://beta.egx.com.eg/ar/news/299232). These establish the official listing/distribution trail for the OCI share-exchange issuance; they do not determine a price-adjustment factor for the legacy vendor series.

These links are evidence-trail additions only. No reported date has been promoted to an inferred ex-date, no price has been altered, and the global adjustment gate remains closed pending vendor-basis reconciliation and any remaining event-specific implementation details.


## CIRA cash-dividend mechanical reference (28-Dec-2026)

The official EGX CIRA notice records EGP 0.5353554899 cash per share and a 22-Dec price-limit movement date. The price-window diagnostic now calculates a *theoretical mechanical reference ratio* for an eligible cash-dividend ex-date as (prior close - cash per share) / prior close. Using the 21-Dec close of EGP 36.95 gives a theoretical ratio of approximately 0.98551; the observed 22-Dec close ratio is 36.12 / 36.95 = 0.977537. The observed ratio is below the theoretical reference, but this difference is not evidence of an incorrect price series: ordinary market movement, vendor pre-adjustment, liquidity and other information can all contribute. The calculation is a comparison diagnostic only; it does not modify prices or approve a total-return adjustment.

## Historical price-window identity admission

The corporate-action price-window diagnostic does not select a price series from the register ticker. For every event anchor it requires a unique temporal identity record whose canonical Egyptian ISIN matches the event, whose effective interval covers the anchor session, whose knowledge-time interval covers the event's explicit `identityDecisionAt` timestamp, and whose retained original source bytes have passed `verify-temporal-identity-evidence.mjs`. The selected Reuters code determines the historical chart-series ticker. Missing ISIN, decision timestamp, effective/knowledge interval, byte verification, or a unique match blocks the join; ticker fallback is prohibited.

The optional verification report is supplied with `--identity-verification`; absent report means no identity records are byte-verified. The repository's identity-ledger template is currently empty, and no complete verified historical ledger is present. Therefore current production event records remain blocked from price-series identity resolution until original official evidence bytes and point-in-time mappings are captured and independently verified. Synthetic fixtures test ticker reuse, symbol changes, ambiguous mappings, missing knowledge bounds, late-known evidence, and missing byte verification. This is an admission control improvement, not evidence that the market-wide identity history is complete.

No corporate-action price adjustment is applied. Vendor raw/adjusted basis and primary circular reconciliation remain separate mandatory gates.
