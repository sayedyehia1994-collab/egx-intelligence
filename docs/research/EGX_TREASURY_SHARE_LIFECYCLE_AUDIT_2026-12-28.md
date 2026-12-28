# EGX Treasury Shares and Capital-Reduction Lifecycle Audit

**As of:** 2026-12-28  
**Status:** regulatory contract verified; EGX execution notices are metadata-only; capital-reduction event census remains unavailable.

## Regulatory contract

The FRA consolidated EGX Listing and Delisting Rules (August 2026 version) provide an explicit lifecycle:

- **Article 51 — Treasury shares:** prior EGX notice with the board resolution; domestic shares only; holding period at least three months and no more than one calendar year; treasury shares may not exceed 10% of the company's listed shares; purchases must not reduce free float below the applicable minimum.
- **Funding:** the company must use its own resources; borrowing to fund treasury-share purchases is prohibited.
- **Execution disclosure:** the company discloses the percentage bought or sold at the end of every trading day on which execution occurs.
- **Open-market route:** execution window no longer than one month; if less than 50% of the requested quantity is executed, a new purchase request is generally barred for three months unless EGX accepts the company's reasons. Treasury-share orders are restricted to the main trading session, excluding discovery and closing auction sessions; insider selling is restricted during the execution window subject to stated exceptions.
- **Special-deal route:** execution within five business days, with extension possible on reasons accepted by EGX.
- **Subsidiaries:** purchases by subsidiaries or entities under actual control are treated as treasury shares; disposal to a third party is required within one year.
- **Overdue holdings:** if not disposed of within one calendar year, the company must reduce capital by the nominal value of those shares and follow the applicable legal procedures.
- **Quarterly monitoring:** Article 30 requires a quarterly disclosure of shareholder structure and treasury-share position within ten days after each period end.
- **Capital reduction:** Article 48 sets the FRA disclosure/approval and general-assembly sequence; Article 26 requires completion of listing registration of a capital reduction within three months after the extraordinary general assembly decision.
- **Free-share transfer:** a separate route permits qualifying treasury shares held for less than one year to be transferred to shareholders as free shares, subject to FRA/general-assembly approval and timing/procedural controls.

The rules are state transitions, not one generic "buyback" event. The engine must distinguish board approval, prior notice, execution sessions, daily execution disclosures, accumulated holdings, disposal/free-share transfer, expiry, and resulting capital reduction.

## EGX disclosure sample

Twelve EGX news pages in the sample identify treasury-share purchase execution disclosures for AJWA, MASR, BONY, GPIM, ISPH and TALM between October and December 2026. Each record preserves the issuer Reuters code, ISIN, publication date/time as displayed, execution session date, and official EGX page URL.

The linked attachments were not accessible for quantity/value extraction in this audit. Therefore **quantity, price, total value, cumulative holding and percentage of listed shares remain null**. The notices prove that execution-disclosure pages exist; they do not establish the amount purchased or the issuer's aggregate treasury-share position.

## Implementation controls

- Treat each execution session as an append-only event, not a replacement of the prior holding.
- Never calculate cumulative holdings without a verified opening balance and all purchases/disposals/transfers.
- Enforce the 10% cap and free-float floor only when a point-in-time share-count denominator and float denominator are verified.
- Start the three-month minimum and one-year maximum clocks from each verified acquisition lot/date, not from a board announcement.
- If one-year expiry is reached without verified disposal, raise a compliance review for nominal-value capital reduction; do not auto-adjust price history.
- Reconcile daily execution notices against quarterly Article 30 disclosures and issuer capital/share-count statements.
- Keep capital-reduction events separate from treasury-share purchases; an intention, EGM resolution, FRA approval, and completed listing registration are distinct states.

## Current coverage decision

This establishes a verified regulatory contract and a metadata-only sample of execution notices. It does **not** complete the capital-reduction/buyback family. Missing attachment quantities, opening balances, disposals, and quarterly position reconciliations prevent a reliable position ledger. No automatic corporate-action price adjustment or trading signal is authorized.

## Primary sources

- FRA, EGX Listing and Delisting Rules, consolidated August 2026: https://fra.gov.eg/wp-content/uploads/2026/11/النسخة-النهائية-لقواعد-القيد-اغسطس-2026-.pdf
- EGX treasury-share execution disclosure — AJWA (30-Nov-2026 session): https://beta.egx.com.eg/ar/news/298909
- EGX treasury-share execution disclosure — MASR (30-Nov-2026 session): https://beta.egx.com.eg/ar/news/298907
- EGX treasury-share execution disclosure — BONY (26-Oct-2026 session): https://beta.egx.com.eg/ar/news/296544
- EGX treasury-share execution disclosure — GPIM (01-Dec-2026 session): https://beta.egx.com.eg/ar/news/298955
- EGX treasury-share execution disclosure — ISPH (30-Nov-2026 session): https://beta.egx.com.eg/ar/news/298906
- EGX treasury-share execution disclosure — TALM (01-Dec-2026 session): https://beta.egx.com.eg/ar/news/298953

## Guardrails

Free official sources only. Do not infer quantity or holdings from announcement titles. No price adjustment, causal inference, production signal, or automatic execution.
