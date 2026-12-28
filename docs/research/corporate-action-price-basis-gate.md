# Corporate-action price-basis gate

## Purpose

This gate consolidates the corporate-action register with the existing event-window diagnostics. It records, per event, whether an official EGX source reference, an explicit adjustment anchor, and pre-event price history are available. It does **not** adjust prices, infer a vendor's raw/adjusted basis, or approve a trading signal.

## Critical interpretation rule

The close on the first session on/after an event divided by the prior close is an **event-session price-movement ratio**, not a test of whether a vendor series is raw, backward-adjusted, or total-return adjusted. The observed move includes market movement and can also reflect liquidity, other disclosures, and the vendor's historical adjustment policy. Comparing it directly with a theoretical mechanical ratio cannot certify the vendor's price basis.

For that reason, the report preserves the existing mechanical comparison only as a diagnostic and labels its interpretation explicitly. Even a strong indicator-parity match against a scanner is research evidence, not a formal vendor methodology certificate.

## Run #1027 evidence snapshot

As of 2026-12-27, the register contains six events. The price-window report has a price series for all six, but MLIC's series begins on 2026-12-03, after the recorded 2026-11-11 split effective date, so there is no pre-event market-price history for that event.

| Ticker | Event | Evidence / date status | Price-window observation | Remaining blocker |
|---|---|---|---|---|
| WKOL | 1-for-0.5 stock dividend | EGX reference page recorded; exact ex-date still awaits circular confirmation | Event-session ratio 1.127179 vs mechanical ratio 0.666667 | Vendor basis and original circular reconciliation |
| CANA | 1-for-0.5 stock dividend | EGX issuer-release reference and attachment recorded; ex-date 2026-11-12 | Event-session ratio 1.021464 vs mechanical ratio 0.666667 | Vendor basis / historical adjustment methodology |
| INEG | Rights issue | Official EGX disclosure records entitlement and subscription terms; no explicit ex-right reference price in the register | No comparable mechanical ratio | Ex-right date/reference price and vendor basis |
| MLIC | 1-for-10 split | Monthly-report/secondary evidence; no event-specific official circular recorded | Price series starts after the split date | Original circular and pre-event market-price history |
| ORAS | Share-for-share capital increase | Official EGX listing decision records 97,201,359 new shares and 2026-11-30 effective listing | Separate scanner parity is strong research-only evidence | Formal vendor price/volume methodology |
| CIRA | Cash dividend | Official EGX disclosure records EGP 0.5353554899 and 2026-12-22 ex-date | Event-session ratio 0.977537 vs mechanical cash-dividend ratio 0.985511 | Total-return treatment and vendor basis |

## Official source references

- EGX November 2026 monthly report, corporate-actions tables: https://beta.egx.com.eg/api/periodicals/reports/56142/file/en
- INEG rights-issue disclosure: https://beta.egx.com.eg/ar/news/299737
- ORAS capital increase / listing decision: https://beta.egx.com.eg/ar/news/298732
- CIRA cash-dividend disclosure: https://beta.egx.com.eg/ar/news/299299
- EGX MLIC trading-debut notice: https://beta.egx.com.eg/en/news/299076

## Fail-closed policy

- `adjustmentReadyEvents` remains zero.
- `automaticAdjustmentEnabled` remains false.
- No historical price or volume is rewritten.
- No event-session ratio is treated as proof of a vendor price basis.
- Rights issues require an explicit ex-right date and verified reference-price terms before any theoretical adjustment calculation.
- A price series that starts after an event cannot be used to reconstruct the missing pre-event basis.
- Production strategy use remains blocked until primary terms, vendor methodology, total-return treatment, and independent history reconciliation are complete.
