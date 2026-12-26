# November 2026 Corporate-Action Reconciliation

**Status:** research-only; no historical prices are modified and no automatic adjustment is approved.

## Scope and controlling source

The EGX Information Center's November 2026 Monthly Report, page 8, lists:
- Wadi Kom Ombo Land Reclamation (ISIN EGS01071C017): stock dividend, ratio 1:0.5, report date 2026-11-04.
- Suez Canal Bank S.A.E. (ISIN EGS60231C015): stock dividend, ratio 1:0.5, report date 2026-11-12.
- Integrated Engineering Group S.A.E. (ISIN EGS3E3B1C014): rights issue, 400,000,000 shares increase, right-share price EGP 0.1025, report date 2026-11-22.
- Misr Life Insurance (ISIN EGS632D1C010): stock split, ratio 1:10, report date 2026-11-11.
- Orascom Construction PLC (issuer code EGS9500): capital increase from 110,243,935 to 207,445,294 shares, report date 2026-11-30; the report does not specify the transaction mechanism.

The report's Date column is retained as `reportedDate`. It is not a universal ex-date or price-adjustment date.

Primary source: [EGX November 2026 Monthly Report, page 8](https://beta.egx.com.eg/api/periodicals/reports/56142/file/en).

## Event-by-event evidence status

| Event | What is supported | Still unresolved | Safe system treatment |
|---|---|---|---|
| WKOL | EGX issuer notice identifies WKOL.CA and ISIN EGS01071C017. The monthly report records the 1:0.5 stock dividend on 2026-11-04. | The issuer notice located in this review is a later extraordinary-general-assembly invitation, not the corporate-action circular. It does not establish the exact ex-date or vendor adjustment basis. | Keep 2026-11-04 as reported date; do not infer ex-date from distribution date. |
| CANA | Monthly report records a 1:0.5 stock dividend dated 2026-11-12. The existing register has an exDividendDate field for that date, based on a secondary-hosted EGX notice. | The original EGX circular and vendor raw/adjusted-price convention have not been reconciled. The diagnostic close ratio is 1.021464 versus a mechanical theoretical ratio of 0.666667; this divergence is a review flag, not proof of bad data or an adjustment factor. | Keep adjustment blocked; investigate circular and vendor history before any transformation. |
| INEG | EGX's 2026-12-07 post-execution disclosure page identifies INEG.CA and ISIN EGS3E3B1C014. The monthly report records a rights issue of 400m shares at EGP 0.1025. | The post-execution page links a PDF attachment that must be reviewed for final executed terms. The ex-right date and the required pre-right reference close are not established in the register. | No theoretical ex-right price or factor. Preserve reported date only. |
| MLIC | Monthly report records a 1:10 split dated 2026-11-11. The price archive used in the diagnostic begins on 2026-12-03 and therefore has no pre-event price window. | Exact effective/price-adjustment session and vendor price basis remain unverified. The absence of a November price window cannot be repaired by inference. | No split adjustment from this archive; preserve the missing-window status. |
| Orascom Construction | Monthly report provides issuer code EGS9500 and before/after share counts. | No verified ticker/ISIN mapping or transaction mechanism in the reviewed primary report. | Keep unmapped and unclassified; do not guess a ticker or factor. |

## Primary EGX pages reviewed

- [WKOL issuer notice](https://beta.egx.com.eg/ar/news/298632): confirms company name, WKOL.CA and ISIN; the page describes an extraordinary-general-assembly invitation, not the required corporate-action circular.
- [INEG post-execution disclosure page](https://beta.egx.com.eg/ar/news/299201): confirms company name, INEG.CA and ISIN; links a PDF that remains to be examined for final execution details.
- [EGX listed-stocks directory](https://beta.egx.com.eg/en/listed/stocks): current exchange directory; useful for instrument identity cross-checks, not historical event-date proof.
- [EGX November 2026 Monthly Report](https://beta.egx.com.eg/api/periodicals/reports/56142/file/en): controlling source for the five reported event rows and terms printed on page 8.

## Diagnostic result and safety gate

The latest price-window artifact contains 5 registered events, 4 ticker mappings, 4 available price series, 1 unavailable series and 13 anchor windows. It reports:
- `automaticAdjustmentEnabled: false`
- `adjustmentReadyEvents: 0`
- `rawVersusAdjustedVendorBasis: "unknown"`
- `tradeGate: "blocked_pending_primary_circular_and_vendor_reconciliation"`

The CANA close-ratio divergence is not a pass/fail test. Close-to-close movement can include ordinary market movement, liquidity effects, other disclosures, or vendor pre-adjustment. It must not be converted into an automatic price correction.

## Next evidence tasks

1. Obtain and inspect the original EGX/company corporate-action circular for WKOL and confirm the first ex-dividend session.
2. Obtain the original CANA circular and reconcile its event terms with the exact vendor price history around the event.
3. Download and inspect the PDF linked from the EGX INEG post-execution disclosure; record the confirmed ex-right date, final issued shares and reference-price inputs only if explicitly documented.
4. Obtain the MLIC split implementation notice and a pre-event licensed price history; the current chart archive cannot supply the missing November comparison.
5. Identify Orascom Construction's instrument using a primary EGX identifier source and determine whether the capital increase was a bonus issue, rights issue, or another mechanism.

**Release rule:** no price-series mutation, factor approval, or BUY eligibility until instrument identity, primary event terms, effective session, and vendor adjustment basis are independently reconciled and covered by tests.
