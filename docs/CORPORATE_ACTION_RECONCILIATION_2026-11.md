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
| INEG | EGX's 2026-12-07 post-execution disclosure page identifies INEG.CA and ISIN EGS3E3B1C014. The monthly report records a rights issue of 400m shares at EGP 0.1025. | The EGX post-execution page identifies the instrument. A 21 December EGX disclosure reproduced by a market-information provider reports 390,398,475 subscribed shares out of 400,000,000 (97.59961875%), leaving 9,601,525 shares; a 23 December disclosure reports the stage-two coverage statement. The linked original PDFs could not be downloaded for direct inspection in this review. The ex-right date and required pre-right reference close remain unestablished. | No theoretical ex-right price or factor. Preserve reported date only. |
| MLIC | Monthly report records a 1:10 nominal-value split dated 2026-11-11. EGX's 3 December 2026 trading-debut announcement confirms public trading began after this event; the price archive begins on 2026-12-03. | There is no pre-listing market-price series in this archive. A close-to-close ratio cannot be computed around the split, and no vendor pre/post basis exists for this ticker before listing. | Treat as a pre-listing capitalization/nominal-value event. Mark the event `blocked_insufficient_pre_event_history`; do not attempt historical market-price adjustment from this archive. |
| Orascom Construction | Issuer announcement dated 2026-11-30 confirms 97,201,359 new shares admitted to EGX and ADX and total issued shares of 207,445,294. An EGX Listing Committee decision reproduced by a market-information provider identifies ISIN EGS95001C011, ticker ORAS, a share-for-share exchange ratio of 0.4634 Orascom shares per OCI N.V. share, and trading from 2026-11-30. The new shares were allocated to OCI shareholders. | Obtain the original EGX listing circular and reconcile licensed vendor price history and the appropriate treatment of the acquisition/share issuance. This is not a pro-rata bonus issue to existing ORAS shareholders. | Mapping is now verified; retain the action as capital-increase-unclassified for price-adjustment purposes and keep all automatic adjustments blocked. |

## Primary EGX pages reviewed

- [WKOL issuer notice PDF](https://foudalens.com/disclosures/WKOL.CA/bonus_rights/2026-10-20_296244_1.pdf), archived from the EGX disclosure, states entitlement for shareholders through the 2026-11-03 close and distribution from 2026-11-04. The original EGX news page is [here](https://www.egx.com.eg/en/NewsDetails.aspx?NewsID=296244). The EGX monthly report independently records the 1:0.5 action. The original attachment is available as an archived copy, but the licensed vendor price basis still requires reconciliation.
- [INEG post-execution disclosure page](https://beta.egx.com.eg/ar/news/299201): confirms company name, INEG.CA and ISIN; PDF attachment remains inaccessible for direct inspection. [21 December EGX disclosure reproduction](https://numbstr.com/disclosures/4a5614a7-f24a-4484-9e7b-d87da36a4074) reports covered and remaining shares, and [23 December coverage disclosure](https://numbstr.com/disclosures/9e41ce25-598b-40d5-ad17-120b06e31975) records the second-stage coverage announcement.
- [EGX listed-stocks directory](https://beta.egx.com.eg/en/listed/stocks): current exchange directory; useful for instrument identity cross-checks, not historical event-date proof.
- [Suez Canal Bank's official 16 November 2026 press release](https://scbank.com.eg/Press_SCB_H3_2026.aspx) confirms 500m bonus shares at 0.5 per existing share and 1.5bn total shares effective 2026-11-12. This independently confirms the key action terms. The original EGX event circular and vendor raw/adjusted-price basis still need reconciliation.
- [MLIC split decision reproduction](https://www.mubasher.info/news/eg/now/announcements/4187370/) states the 10-to-1 nominal-value split and database inclusion from 2026-11-11. EGX's [3 December trading-debut announcement](https://beta.egx.com.eg/en/news/299076) confirms that public trading began only on 2026-12-03. Therefore, the split predates the first listed-market price series in this archive; it is a pre-listing nominal-value event, not an event for which this archive can calculate a historical market-price adjustment.
- [Official EGX Listing Committee decision for ORAS](https://beta.egx.com.eg/ar/news/298732) confirms the increase from 110,243,935 to 207,445,294 shares, the 0.4634 Orascom share-for-one OCI share exchange ratio, allocation of all new shares to OCI N.V. shareholders, and database inclusion from 2026-11-30. This is primary EGX evidence for the event mechanics; the licensed vendor raw/adjusted-price basis still requires reconciliation. The [8 December EGX company announcement](https://beta.egx.com.eg/ar/news/299232) separately refers to distribution of the new shares to eligible OCI shareholders.
- [EGX November 2026 Monthly Report](https://beta.egx.com.eg/api/periodicals/reports/56142/file/en): controlling source for the five reported event rows and terms printed on page 8.

## Diagnostic result and safety gate

The latest price-window artifact (run 51995292884) contains 5 registered events, 5 verified ticker mappings, 5 available price series and 20 anchor windows, including ORAS. ORAS has 1,935 bars from 2019-01-03 through 2026-12-24. Its 2026-11-29 close was EGP 414.53 and its 2026-11-30 close was EGP 785.00, an observed +89.3711% close-to-close ratio of 1.893711. The price-discontinuity ledger independently flags this transition as an 89.37% extreme close move. The same date is the listing/trading effective date for 97,201,359 newly issued shares in the OCI N.V. share-for-share exchange. The event is now added to manual research quarantine for the 2026-11-30 date only; any portfolio signal path crossing that date is excluded from the event-window sensitivity variant, not from raw data or the main unadjusted historical series. This does not prove the price move invalid or determine the correct adjustment. The MLIC event now has an explicit event-level status of `blocked_insufficient_pre_event_history` when rebuilt from this branch, rather than the generic `review_required` label. The artifact still reports:
- `automaticAdjustmentEnabled: false`
- `adjustmentReadyEvents: 0`
- `rawVersusAdjustedVendorBasis: "unknown"`
- `tradeGate: "blocked_pending_primary_circular_and_vendor_reconciliation"`

For CANA, the underlying legacy chart archive records 34.01 on 2026-11-11 and 34.74 on 2026-11-12 (close ratio 1.021464). A mechanical 1:0.5 stock-dividend ratio implies 0.666667 before considering market movement; the observed +2.15% close-to-close move is therefore a large directional divergence from the mechanical ratio, not proof of a bad price. The bank itself later confirmed 500m bonus shares and a 1.5bn post-increase total effective 2026-11-12. Close-to-close movement may include ordinary market movement, liquidity effects, other disclosures, or vendor pre-adjustment. It must not be converted into an automatic price correction.

## Next evidence tasks

1. Obtain and inspect the original EGX/company corporate-action circular for WKOL and confirm the first ex-dividend session.
2. Obtain the original CANA circular and reconcile its event terms with the exact vendor price history around the event.
3. Obtain the original EGX/FRA INEG attachments (7, 21 and 23 December disclosures) through a directly accessible source; the coverage totals are now recorded, but the confirmed ex-right date and pre-right reference close remain outstanding.
4. Obtain the MLIC split implementation notice and a pre-event licensed price history; the current chart archive cannot supply the missing November comparison.
5. Obtain the original EGX listing circular for ORAS and reconcile the share-for-share acquisition issuance against licensed vendor price history; do not treat the new shares as a pro-rata bonus issue.

**Release rule:** no price-series mutation, factor approval, or BUY eligibility until instrument identity, primary event terms, effective session, and vendor adjustment basis are independently reconciled and covered by tests.
