# Price-basis reconciliation research: ORAS, EFIH and CIRA

As of 2026-12-28. Research only; no source prices are changed by this note.

## ORAS: a strong candidate historical scaling factor, not yet an approved adjustment

The EGX listing-committee notice for 2026-11-29 confirms the issued share count increased from 110,243,935 to 207,445,294 shares through the OCI share exchange, with the increased shares included in the EGX database from the 2026-11-30 session:
- Official EGX notice: https://beta.egx.com.eg/ar/news/298732
- Issuer confirmation of new-share admission: https://orascom.com/updates/orascom-construction-confirms-admission-of-new-shares-to-listing-and-trading-on-adx-and-egx/

The current legacy chart archive contains pre-listing closes that differ from independent historical quote sources by a nearly constant multiplier. Four date-aligned observations:

| Session | Legacy chart close | Independent quote close | Quote / legacy |
|---|---:|---:|---:|
| 2026-11-24 | 417.18 | 785.01 | 1.8817057 |
| 2026-11-25 | 405.49 | 763.00 | 1.8816740 |
| 2026-11-26 | 419.83 | 790.00 | 1.8817140 |
| 2026-11-29 | 414.53 | 780.02 | 1.8816973 |

Independent quote references:
- https://www.investing.com/equities/orascom-construction-ltd-historical-data
- https://6ix.com/stock/egx-oras/orascom-construction-plc

The official share-count ratio is:

207,445,294 / 110,243,935 = 1.8816934827

The observed quote/legacy multipliers match that ratio to approximately 0.0011% or better in all four observations. This is strong evidence that the legacy pre-event ORAS price history is on a different per-share basis from the post-listing history, and that the external quote history applies a normalization consistent with the share-count ratio.

**Do not treat this as a verified EGX adjustment factor yet.** The EGX notice confirms the share-count change but does not, in the cited text, explicitly prescribe a historical-price multiplier or total-return methodology. The external quote providers are corroborating market-data sources, not the official price-basis authority. The candidate factor must remain quarantined until checked against official EGX reference-price/history data or another authoritative corporate-action price adjustment record. No automatic multiplication, volume adjustment, or priceBasisByTicker promotion is permitted from this research alone.

A practical implication: the legacy series' 2026-11-30 opening price (780.02) is consistent with the external series, while the legacy prior close (414.53) is not. An event study that used those two raw adjacent closes would manufacture an approximately +89.37% return. That return must not be interpreted as a market reaction.

## EFIH: no comparable one-day discontinuity observed at the registered listing stage

The legacy series and independent quote data agree around the 2026-12-14 session: 2026-12-13 close 23.10, 2026-12-14 open 23.10 and close 23.59. MarketScreener reports the same 23.10 to 23.59 move. This is a useful cross-check, not proof that the entire historical EFIH series is split-adjusted or total-return-adjusted.

- EGX formal share-issuance/listing notice: https://beta.egx.com.eg/ar/news/299392
- Independent quote reference: https://www.marketscreener.com/quote/stock/E-FINANCE-FOR-DIGITAL-AND-127926342/

Keep EFIH priceBasisByTicker as unknown until the complete corporate-action history and historical price convention are reconciled. Do not infer a clean basis from one event window.

## CIRA: cash-dividend ex-date has a measurable price discontinuity, but no approved adjustment

The official EGX disclosure for coupon 30 was published during the 2026-12-09 session and records EGP 0.5353554899 per share, entitlement through 2026-12-21, the ex-dividend/price-limit move date 2026-12-22 and payment on 2026-12-24:
- Official EGX issuer disclosure: https://beta.egx.com.eg/ar/news/299299

The corporate-action price-window diagnostic compares the 2026-12-21 close of EGP 36.95 with the 2026-12-22 close of EGP 36.12:
- Observed close ratio: 0.977537
- Theoretical cash-dividend ratio: (36.95 - 0.5353554899) / 36.95 = 0.985511
- Difference: -0.007974

The observed move is directionally larger than the theoretical dividend-only move. That difference can also include market movement, the exchange price-limit mechanism, liquidity and other information; it does not establish the archive's raw-versus-adjusted convention. CIRA's price basis remains `unknown`, the event is quarantined from clean abnormal-return aggregates, `adjustmentReadyEvents=0`, and `automaticAdjustmentEnabled=false`. No historical price or volume is modified.

## Required closure evidence

1. Obtain a dated official EGX reference-price / historical-price record covering the sessions immediately before and after each capital event.
2. Confirm the exact price basis and whether the event changes the share unit, issued capital, or only the listed share count.
3. Reconcile OHLC and volume independently; price-only scaling is insufficient for volume-sensitive reaction metrics.
4. Verify the factor across the full available pre-event history and against additional independent observations.
5. Record source, effective session, factor, derivation, approval state, and uncertainty in a versioned reconciliation ledger.
6. Only then change the ticker price-basis declaration. Keep all transformations explicit and reversible.

Current decision: ORAS has a high-confidence candidate multiplier requiring official confirmation; EFIH has no obvious event-day discontinuity in the checked window but remains unreconciled; CIRA has a dividend-only theoretical ratio that does not reconcile to the observed close ratio. All seven registered company events remain blocked from market-model return estimation.
