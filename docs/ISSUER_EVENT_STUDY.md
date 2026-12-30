# Issuer event study — research-only v1

## Purpose

This module measures how a listed company's observed price and volume behave around explicitly dated issuer events, while separating the broad-market move using the EGX30 price index. It is intended to test the user's research hypothesis that company-specific events (for example, mergers, acquisitions, rights issues, tender offers, capital changes, IPOs, earnings releases and major contracts) can change a stock's behaviour independently of its chart pattern.

The first implementation is deliberately a measurement framework, not an event-driven trading strategy. It combines the corporate-actions register with a separate issuer-events register containing a small number of official EGX disclosures (acquisition announcements, acquisition-related share issuance, employee-incentive share issuance, IPO debuts, a market-segment transition, a mandatory-delisting notice and a 2025 cash capital increase, CIB's 2025 bonus/ESOP capital actions, Sidpec's board-approved bonus issue, Orascom Construction's proposed OCI combination approval and completion, Cairo Poultry's five-subsidiary merger/share issuance, Valu's April 2026 accelerated bookbuild secondary share sale, Al Baraka Bank's August–September 2026 mandatory tender offer/share-swap transaction for AT Lease, TMGH's ICON–Sovereign Fund strategic partnership, North Cairo Mills' CEO resignation/interim appointment, Orascom Development Egypt's subsidiary financing agreement, and GPI For Urban Growth's failed-quorum EGM). These records are a curated sample, not a complete census of issuer announcements, so the initial run cannot establish general event effects.

## Event-date admission

The event engine never treats a monthly-report `reportedDate` as an announcement date, ex-date or effective date. The source register now spans 2025–2026 events including the EGYTRANS/NOSCO acquisition completion, Valu's IPO debut/Amazon block trade and first listed-company earnings release, Fawry 1H25 and 9M25 and EFG Holding 2Q25 earnings releases, Bonyan cash capital increase, CIB's 12 May 2025 bonus-issue board approval, its 1 June ESOP 16th-tranche issuance and 17 December bonus-share capital increase, Sidpec's 7 May 2025 board-approved bonus-issue disclosure, Valu's 19 April 2026 secondary placement of 53.8 million shares (2.55% of its capital), Rameda/Art Pharma preliminary acquisition approval, and 2026 issuer events. The December 2026 additions explicitly distinguish after-close disclosures from the next exchange session (MILS, ORHD and GPIM) and pre-open disclosure after a prior-evening partnership signing (TMGH). ORHD and GPIM are retained with a lower, republished-disclosure evidence grade rather than represented as directly verified primary EGX pages. The AT Lease tender-offer approval and execution records are deliberately graded as republished exchange/FRA disclosures rather than directly verified primary documents; their overlapping windows are quarantined. This provides a broader cross-year descriptive sample while retaining strict share-count/price-basis quarantine.

It accepts:
- an explicit `studyDate` supplied by a future curated issuer-event record;
- `terms.exDividendDate` or `terms.priceAdjustmentDate` for stock dividends;
- `terms.exRightDate` for rights issues;
- `terms.splitEffectiveDate` for stock splits;
- `terms.listingAndTradingEffectiveDate` or `terms.effectiveDate` for unclassified capital increases.

A rights issue without an explicit ex-right date remains unavailable even if the register contains an entitlement cutoff or subscription dates. Do not infer the market-reaction date from those fields. Add exact dates only when the underlying official disclosure supports the date semantics.

For new event classes such as mergers/acquisitions, tender offers, IPOs, earnings releases, major contracts and management changes, add an explicit `studyDate`, separate `announcementDate`, `studyDateSemantics`, `announcementTiming` (`before_open`, `during_session`, `after_close` or `unknown`), evidence URL and evidence-quality label. If the issuer has no verified ticker/ISIN mapping in the legacy archive, keep ticker null and report the event as unmapped rather than guessing. Tender-offer approval and execution phases are separate registered events, but overlapping +/-20-session windows are quarantined rather than treated as independent reactions. Earnings releases without consensus estimates are event-date studies only; do not label them earnings surprises. Do not backfill dates from memory or from a secondary article's publication date without recording that limitation.

## Announcement-to-session mapping\n\nAnnouncement reaction sessions are resolved separately from corporate-action effective/ex-dates. The resolver accepts only the supplied exchange session calendar and never invents weekdays or holidays. `before_open` and `during_session` map to the same session only when the announcement date is present in that calendar; `after_close` maps to the next listed session. `unknown` is conservatively mapped to the next listed session with low timing confidence and must not be interpreted as an intraday reaction. If the date or next session is absent from the calendar, the mapping is unavailable. This mapping does not replace an event-type-specific ex-date/effective date used for mechanical corporate-action studies.\n\n## Calculations

The study maps every event to the exact legacy archive session calendar and requires exact ticker and EGX30 observations. It never forward-fills, interpolates, selects a nearest trading day or synthesizes a missing ticker bar.

Reported cumulative windows:
- `-20` and `-5`: from that pre-event session close through the close of session `-1`;
- `-1`: zero baseline;
- `0`, `+1`, `+5`, `+20`: from the close of session `-1` through the exact offset session close.

Market-adjusted return is the ticker close-to-close return minus the EGX30 price-index close-to-close return. The benchmark excludes dividends; this is not a total-return abnormal-return model.

The report also measures event-session volume against the median volume in the preceding 20 calendar sessions and compares the standard deviation of daily returns in the 20 sessions before and after the event. Volatility is reported only when at least 15 exact daily return observations are available in each window.

For IPO debuts or merger-related share issuances without a prior ticker close, the engine may compare the first tradable close with a separately verified offer or block-trade reference price and report exact +1/+5/+20-session post-debut returns from the debut close. This is labelled `reference_price_only` (or quarantined if another issuer event overlaps), is not a market-adjusted pre-event return, and is excluded from the ordinary event-type aggregates. It is a distinct IPO reference-price diagnostic, not a substitute for a missing prior close.

## Confounder handling

Research exclusions and registered issuer-event windows are now matched by stable Egyptian ISIN whenever both records carry one. This prevents a reused ticker from conflating two distinct securities and allows the same security to remain linked across a ticker change. If either record lacks a valid ISIN, same-ticker matching is retained conservatively and explicitly labelled `ticker_fallback_identity_unverified`; missing identity is never treated as proof that two records are different. A same-instrument exclusion (excluding the current event's own linked study-window record and avoiding duplicate links when that same event is already in the issuer register) or another registered event overlapping the event's +/-20-session window quarantines the event from clean descriptive aggregation. Corporate-action records whose `adjustmentStatus` contains pending, unclassified, research-only or unverified price-basis language are also quarantined. This prevents mechanical ex-dividend/split/capital-change price discontinuities from being misread as ordinary announcement reactions. The confounder IDs and classifications are retained.

## Source-verification audit snapshot (29-Dec-2026)

The current 31-record issuer-event register contains 31 unique IDs and 23 mapped tickers. The 29-Dec-2026 HALN reconciliation maps the MNT-Halan IPO debut to the official EGX identity `HALN.CA` / ISIN `EGS59231C018`, with a separate ticker-evidence URL; this identity mapping does not imply that legacy HALN price history is available. The audit flags 7 republished/mediated records, 0 unmapped issuer events, 19 events with unknown or insufficiently resolved announcement timing, and 4 events with pending corporate-action price basis. **All 31 records currently lack a valid `sourceVerification` record**, so none is eligible for clean event-type aggregation, even where a legacy boolean says `primarySourceVerified=true`. This is intentional quarantine, not a claim that the underlying disclosures are false; the original source documents still need to be retrieved, hashed and passed through the admission verifier before the evidence records are attached.

## Statistical and production boundaries

- No p-values, confidence intervals, category rankings or predictive claims are produced.
- Event-type aggregates are descriptive only. The current register is too small, selectively curated and concentrated in corporate actions for inferential claims.
- Events remain visible for audit but are quarantined from clean event-type aggregates unless they carry a valid `sourceVerification` record emitted by the byte-level verifier (SHA-256, byte length, source ID/URL and timezone-aware publication/retrieval timestamps). A legacy `primarySourceVerified=true` boolean alone is not sufficient. Original document bytes must be passed to `validate-corporate-event.mjs` before the verifier record is stored; the event-study module checks the recorded attestation shape and matching URL but does not independently possess or re-fetch every original document.
- Corporate-action event dates use explicit term fields such as `exDividendDate`, `priceAdjustmentDate`, `exRightDate` or `splitEffectiveDate`; generic monthly-report `reportedDate` and subscription deadlines are not substituted for an ex-date.
- A category should not be considered for inferential research until a preregistered, source-complete event sample covers multiple issuers and years, with event overlap, announcement timing, sector effects, liquidity and price-basis controls.
- The EGX30 is a price-index benchmark, not a total-return or sector-adjusted benchmark.
- The legacy universe is not certified point-in-time; survivorship and ticker-identity bias remain.
- Daily bars cannot resolve intraday announcement timing or prove causality.
- IPO or merger-adjusted reference price versus the first tradable close is not a market-adjusted close-to-close return; post-debut windows are reported separately and excluded from event-type aggregates.
- The engine is not connected to the decision engine, scanner, portfolio rules or BUY logic. Production eligibility is always false.

## Run

```sh
node --check scripts/issuer-event-study.mjs
node scripts/test-issuer-event-study.mjs
node scripts/issuer-event-study.mjs \
  --input-dir legacy-data \
  --events data/reference/corporate-actions-register.json \
  --additional-events data/reference/issuer-events-register.json \
  --exclusions data/reference/research-exclusion-events.json \
  --benchmark legacy-data/index_series.json \
  --out /tmp/issuer-event-study.json
```

CI validates the curated event register separately from the event-study calculation and uploads the resulting JSON as `issuer-event-study-report`. Inspect each event's admission status, event-date field, evidence quality, exact-session availability and confounders before interpreting the descriptive output.


## CIRA cash-dividend event and ex-date quarantine (28-Dec-2026)

EGX's official 9-Dec disclosure for CIRA (ISIN EGS65541C012) announces coupon 30 of EGP 0.5353554899 per share, entitlement through 21-Dec, price-limit movement from 22-Dec and payment on 24-Dec. The announcement is recorded as a during-session issuer event on 9-Dec. The 22-Dec ex-dividend price event is separately recorded in the corporate-actions register and as a one-session research exclusion. This deliberately quarantines the 9-Dec announcement window from clean event aggregation because the later ex-dividend discontinuity overlaps its +/-20-session window. The price history is not adjusted; cash-dividend/total-return basis remains pending reconciliation.

Official source: https://beta.egx.com.eg/ar/news/299299

In the full-universe diagnostic artifact from run #903, the CIRA announcement's event-session market-adjusted return was +1.5259 percentage points, the +1-session value was +1.2227 points and the +5-session value was -0.2659 points. Event-session volume was 0.3296x the preceding 20-session median. The +20-session window was unavailable because only 12 post-event exchange sessions were present before the 2026-12-27 archive cutoff. These numbers are displayed as quarantined diagnostics only; they are not included in clean event aggregates and cannot establish causality.

The separate ex-date price-window report measured a 0.977537 observed close ratio against a 0.985511 theoretical cash-dividend ratio (difference -0.007974). The directional divergence is a review flag, not evidence of raw/adjusted vendor basis. The report retains `adjustmentReadyEvents=0` and `automaticAdjustmentEnabled=false`; no historical price is modified.


## Additional corporate-action candidates — pending exact date verification

The October and November 2026 EGX Monthly Reports record nine further paid equity coupons, three stock dividends and one rights issue. These are useful candidates for the company-event and price-basis research, but the report's `Div Date` / `Date` fields are not explicitly labelled as ex-date in these tables. They are **not admitted** to the event study or the corporate-action price-adjustment engine until the exact ex-date, announcement timing and ticker mapping are confirmed from the relevant issuer/EGX disclosure.

### Paid-coupon candidates

| Issuer | ISIN | Coupon | EGX Div Date | Pay Date | Amount per share |
|---|---|---:|---|---|---:|
| Misr Duty Free Shops | EGS53051C016 | 30 | 30-Sep-2026 | 05-Oct-2026 | EGP 2.895 |
| Ibnsina Pharma | EGS512O1C012 | 15 | 11-Oct-2026 | 14-Oct-2026 | EGP 0.13 |
| Middle & West Delta Flour Mills | EGS30421C019 | 31 | 12-Oct-2026 | 15-Oct-2026 | EGP 38.00 |
| Misr Hotels | EGS70081C012 | 60 | 12-Oct-2026 | 15-Oct-2026 | EGP 1.20 |
| Misr Chemical Industries | EGS38211C016 | 64 | 13-Oct-2026 | 18-Oct-2026 | EGP 3.25 |
| Delta Sugar | EGS30201C015 | 44 | 26-Oct-2026 | 29-Oct-2026 | EGP 3.50 |
| Middle Egypt Flour Mills | EGS30351C018 | 29 | 28-Oct-2026 | 02-Nov-2026 | EGP 5.00 |
| East Delta Flour Mills | EGS30411C018 | 31 | 29-Oct-2026 | 03-Nov-2026 | EGP 25.00 |
| North Cairo Mills | EGS30581C017 | 30 | 02-Nov-2026 | 05-Nov-2026 | EGP 2.25 |

### Stock-dividend and rights-issue candidates

| Issuer | ISIN | EGX Date | Terms in EGX report | Status |
|---|---|---|---|---|
| Export Development Bank of Egypt | EGS60241C014 | 07-Oct-2026 | 1 share : 0.3235 bonus shares | Date semantics / ex-date pending |
| Orascom Development Egypt | EGS70321C012 | 07-Oct-2026 | 1 share : 2.2288 bonus shares | Date semantics / ex-date pending; relevant to ORHD's December subsidiary-financing event estimation window |
| Delta for Printing & Packaging | EGS370W1C013 | 22-Oct-2026 | 1 share : 3 bonus shares | Date semantics / ex-date pending |
| KORRA | EGS07911C018 | 14-Oct-2026 | Rights issue; share increase 2,025,000,000; right-share price EGP 0.205 | Exact ex-right date / subscription window pending |

The EGX October report also records the six October coupon rows and the stock-dividend/right-issue terms; the November report records the three later flour-mill coupons. These reports are primary evidence for the printed ISINs, coupon numbers, dates and amounts, but the date-column semantics still require a direct corporate-action notice before they can be used as ex-dates:
- [EGX Monthly Report — October 2026, Corporate Actions](https://beta.egx.com.eg/api/periodicals/reports/55819/file/en#page=8)
- [EGX Monthly Report — November 2026, Paid Coupons](https://beta.egx.com.eg/api/periodicals/reports/56142/file/en#page=10)

**Research implication:** the North Cairo Mills coupon is close to the 2-Dec-2026 MILS management event's estimation window; ORHD's 7-Oct stock-dividend entry falls inside the estimation window for its December subsidiary-financing event. Both are reasons to keep those company-event price bases blocked until the exact ex-date and adjustment methodology are reconciled.

No inferred date is used as a clean event date, no signal window is created from these candidates, and no historical OHLCV adjustment is applied.
