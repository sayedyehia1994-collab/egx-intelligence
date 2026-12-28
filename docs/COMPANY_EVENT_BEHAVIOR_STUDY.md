# Company-specific event behaviour study

## Research question

Estimate how each EGX-listed company has historically behaved around confirmed, first-publicly-timestamped corporate and operating events. The objective is not to assume that a merger, contract, IPO, offering, or earnings release is bullish. It is to measure the stock's abnormal reaction, persistence/reversal, and event-category-specific response while separating the company's own event history from broad-market movement.

## Why this is a separate research layer

Technical indicators describe price/volume behaviour. Corporate actions and issuer disclosures describe changes in the business, capital structure, ownership, expected cash flows, risk, and trading supply. A company-event layer should interact with technical research but must not be collapsed into a generic technical factor or a simple positive/negative news score.

The EGX official disclosures centre exposes issuer disclosures, financial statements, and exchange updates. FRA Listing Rule Article 34 requires immediate disclosure of material information for publication on EGX screens/site, ordinarily before the next trading session. This makes the first public timestamp and the first tradable session critical point-in-time fields. See:
- https://beta.egx.com.eg/ar/media-center?tab=disclosures
- https://fra.gov.eg/wp-content/uploads/2025/02/قواعد-القيد-وفقاً-لآخر-تعديل.pdf#page=32

## Event taxonomy

- Merger, acquisition, business combination, tender offer, change of control.
- IPO, secondary offering, rights issue, capital increase/decrease, share swap, treasury-share activity.
- Major contract award, cancellation, renewal, backlog/order-book change, concession.
- Production start/stop, capacity expansion, factory shutdown, supply disruption.
- Earnings release, guidance change, material profit warning, auditor qualification.
- Dividend initiation/cut/suspension, split, bonus shares.
- Management/board/control changes.
- Material litigation, arbitration, regulatory action, license, sanctions, tax dispute.
- Asset sale/purchase, restructuring, debt refinancing/default, credit event.
- Sector/regulatory/government events that materially affect the issuer.

Events have lifecycle stages (rumour, proposal, board approval, shareholder approval, regulatory approval, completion, effective/listing, cancellation/rejection). Stages in the same transaction share a transaction ID and are not treated as independent observations.

## Event study design

1. Capture the official disclosure and its original timestamp, timezone, URL, attachment, issuer ISIN, ticker mapping evidence, and exact event stage.
2. Determine the first EGX session at which the public could trade on the information. Do not infer this from a monthly-report date or an effective date without source support.
3. Anchor the event clock to the EGX30 benchmark's exchange-session calendar, not to the next available ticker bar. A +5 or +20 window means exactly five or twenty benchmark sessions after the first tradable session; missing stock closes block the affected abnormal-return window rather than silently stretching it across extra days. Estimate the market model on sessions -120 to -21, require at least 60 aligned returns and at least 80% coverage of that 100-session estimation interval:
   r(i,t) = alpha(i) + beta(i) * r(EGX30,t) + epsilon(i,t).
4. Calculate abnormal log returns and cumulative abnormal returns for [-1,+1], [-3,+3], [0,+5], and [0,+20] trading-session windows.
5. Add a reaction-path profile: realised price return through sessions +5/+20, incremental follow-through from +5 to +20, maximum favourable/adverse excursion, post-event realised volatility, and event-day volume relative to the median of the preceding 20 sessions (when volume coverage permits).
6. Flag other same-company events within 20 sessions. Do not treat overlapping windows as independent; exclude them from clean company/category summaries pending event-cluster treatment.
7. Build company × event-category response profiles from median CAR, positive-CAR frequency, distribution quantiles, median event-day relative volume, realised +20-session return, +5-to-+20 follow-through, favourable/adverse excursion, and post-event volatility. A profile is not considered estimable until at least five clean events exist; five is only a minimum screening threshold, not proof of robustness.
8. Validate out of sample, control for sector/index/size/liquidity and concurrent disclosures, and include costs/slippage before any strategy use.

## Non-negotiable data gates

- Only confirmed events with source evidence are eligible. Rumours and unverified media leads remain discovery-only.
- Preserve first-public timestamp separately from event date, approval date, completion date, and first tradable session.
- Do not use a later confirmation as if it had been known earlier. Do not backfill events into earlier model states.
- Require stable ISIN-to-ticker identity mapping.
- Require a reconciled split-adjusted or total-return-adjusted series. The legacy chart archive's raw-versus-adjusted convention is currently unknown for all seven registered tickers (ORAS, EFIH, TMGH, MILS, ORHD, GPIM and CIRA); all remain blocked from market-model return estimation until their price bases are reconciled.
- Corporate-action price adjustment remains a separate gate. Event studies do not repair or overwrite raw prices.
- Do not infer positive/negative impact from event category or headline wording. Estimate realised abnormal returns only after the event.
- A company/category profile with fewer than five clean, non-overlapping events is labelled insufficient history.
- This module is research-only: it cannot issue BUY/SELL signals, promote factors, or enable automatic sentiment scoring.

## Initial EGX source examples discovered

- ORAS / OCI combination: EGX's 29-Nov-2026 listing committee notice records a 97.2m-share capital increase via share exchange and says the new shares enter the EGX database from 30-Nov-2026. The issuer separately announced completion on 25-Nov and admission on 30-Nov. These are stages of one transaction, not three independent bullish events:
  - https://beta.egx.com.eg/ar/news/298732
  - https://orascom.com/updates/orascom-construction-announces-closing-of-the-combination-with-oci-n-v/
  - https://orascom.com/updates/orascom-construction-confirms-admission-of-new-shares-to-listing-and-trading-on-adx-and-egx/
- EFIH / Tamweely: EGX's 13-Dec-2026 notice records a 146.08m-share issuance as consideration for the subsidiary's acquisition of 99.32% of Tamweely, with listing from 14-Dec. This is a formal transaction stage; earlier first-public disclosure must still be researched:
  - https://beta.egx.com.eg/ar/news/299392
- The Egyptian acquisition-event study by Elhakeem & Elgiziry (2016) used 31 listed acquiring companies from 2005–2014 and found no significant overall CAAR in the [-20,+20] short window for the full sample, while long-term results differed. This is a warning against assuming a universal positive acquisition effect:
  - https://doi.org/10.5430/afr.v5n4p115

## Current status

The event register now contains seven source-traceable events across acquisition/listing, strategic partnership, management change, subsidiary financing, governance and cash-dividend categories. Five have directly verified primary sources; ORHD and GPIM remain explicitly unverified at source level. All seven ticker price bases remain unknown, so the engine correctly reports zero eligible market-model events and blocks every abnormal-return estimate. The first implementation is a transparent diagnostic engine and guarded data contract, not a finished prediction factor.


## Multi-stage event chronology research (28-Dec-2026)

A deeper source search shows why one headline cannot represent an entire transaction:
- **ORAS / OCI**: shareholder approval is recorded as 22-Jan-2026; an updated timetable was published 01-Nov; transaction completion was announced 25-Nov; the EGX listing committee's notice was published 29-Nov at 15:38 and specifies listing from the 30-Nov session. The last stage is the currently registered event. Earlier date-only stages are preserved in transactionTimelines but are not backdated into the event-study engine because exact first-public timestamps and first tradable sessions were not reconstructed.
- **EFIH / Tamweely**: EFG Hermes publicly announced the proposed acquisition on 13-Aug-2026; a secondary report described FRA approval on 20-Aug; issuer Q3 statements record EGM approval on 17-Sep; the 9M results release on 12-Nov said closing was near; the EGX's formal share-issuance/listing notice was published 13-Dec at 16:01 and specified 14-Dec listing. Thus 13-Dec is a formal capital/listing milestone, not the first known public mention of the acquisition. The earliest adviser announcement is retained as a timeline lead, not treated as a verified EGX issuer disclosure.
- These multiple milestones share one transaction ID. They must be treated as a transaction path and event cluster, not as independent samples of a repeatable "acquisition rally".

Sources:
- ORAS timetable: https://orascom.com/updates/forecast-timetable-for-completion-of-the-proposed-combination-with-oci-n-v/
- ORAS completion: https://orascom.com/updates/orascom-construction-announces-closing-of-the-combination-with-oci-n-v/
- ORAS EGX listing notice: https://beta.egx.com.eg/ar/news/298732
- EFIH transaction-adviser announcement: https://efgholding.com/en/media/news/EFGHermesxeFinance
- EFIH Q3 statements: https://irfiles.technologyverse.com/ef/EFIG-Consolidated-FS-Q3-2026.pdf
- EFIH 9M release: https://irfiles.technologyverse.com/ef/eFinance-9M2026-ER-v8.pdf
- EFIH EGX listing notice: https://beta.egx.com.eg/ar/news/299392


## December 2026 issuer disclosures added

The register now includes four dated events with first-public timestamps and first tradable sessions:
- TMGH / ICON–Sovereign Fund partnership: official government announcement after the 2-Dec session; first EGX tradable session 3-Dec.
- MILS / CEO resignation and interim assignment: official EGX disclosure at 18:43 on 2-Dec; first tradable session 3-Dec.
- ORHD / Makadi Heights EGP 500m loan facility: EGX-distributed issuer disclosure at 18:51 on 20-Dec; first tradable session 21-Dec. The underlying EGX page is represented through a disclosure provider and is not marked as directly verified.
- GPIM / failed-quorum EGM: EGX-distributed issuer disclosure at 19:03 on 20-Dec about the 19-Dec meeting; first tradable session 21-Dec. The underlying EGX page is not marked as directly verified.
- CIRA / cash dividend coupon 30: official EGX disclosure at 12:37 on 9-Dec during the trading session; first tradable session is 9-Dec. The coupon is EGP 0.5353554899/share, entitlement runs through 21-Dec, the ex-dividend/price-limit date is 22-Dec and payment is 24-Dec. The separate ex-date price window is recorded, but the ticker price basis remains unknown and the event is blocked from market-model estimation.

All four ticker price bases remain `unknown`. The two republished disclosures (ORHD and GPIM) also fail the direct-primary-source gate. They are therefore retained as source-traceable research records but cannot generate abnormal-return estimates or company profiles. No historical price adjustment is inferred from their event descriptions.
