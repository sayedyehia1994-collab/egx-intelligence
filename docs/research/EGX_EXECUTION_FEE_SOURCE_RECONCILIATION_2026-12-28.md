# EGX Execution Fee Sources — Reconciliation Audit

**As of:** 2026-12-28  
**Status:** partial published fee components; schedule-basis reconciliation and full broker tariffs remain unverified.

## Key finding: two MCDR publications do not currently reconcile

- MCDR's services-fees PDF states a DVP service fee of **0.00010 (0.01%)** of each transaction, capped at EGP 5,000, collected separately from seller and buyer.
- MCDR's official clearing/settlement services page states **125 per million (0.0125%)**, capped at EGP 5,000, paid by the brokerage firm through deduction from its settlement account.
- These are not the same rate or payer description. The available pages do not establish whether they represent distinct services, revised schedules or different fee bases/effective dates. **Do not add both, substitute one for the other, or hard-code a single universal MCDR charge** until MCDR confirms the relationship.

## Broker tariff example — not a market-wide rate

Thndr's dated 18-Aug-2026 disclosure lists EGP 2 fixed plus 0.1% variable brokerage fees for its Egypt stock orders, alongside third-party EGX, MCDR, FRA, risk-insurance and stamp-duty charges. It also explains that FRA charges may be transaction-based while other components are order-based, so partial fills can alter total fees. This is a Thndr-specific disclosure, subject to plan discounts and updates; it is not a universal Egyptian broker tariff.

## Execution mechanics and data limitations

A broker educational explainer describes market orders sweeping available price levels, limit orders constraining price but not guaranteeing fills, queue priority and auctions. It is not an EGX primary rulebook and does not provide historical order-book, queue, partial-fill or slippage observations. These descriptions must not be turned into measured execution performance.

MCDR publishes T+0 through T+4 settlement cases under delivery-versus-payment. Settlement timing is distinct from execution price and does not supply market microstructure history.

## Engine controls

- Preserve each fee component separately: stamp duty, EGX, MCDR, FRA, risk insurance, broker commission and slippage.
- Record fee basis explicitly: per order, per executed transaction, per side, annual portfolio custody or broker-paid.
- Do not combine the two MCDR schedules until their scope/effective dates are reconciled.
- Do not generalize a single broker's tariff.
- Do not estimate historic spread, market impact, queue position, partial-fill probability or slippage without time-stamped order/trade data.
- No automated execution, paid feed or production trading-cost claim.

## Sources

- MCDR services-fees PDF: https://mcdr.com.eg/backend/uploads/file-1768484976621-946721556.pdf
- MCDR clearing and settlement services: https://www.mcdr.com.eg/en/activities-services/in-exchange-egypt-clearing-services
- Thndr order fees (18-Aug-2026): https://support.thndr.app/en/articles/638558-thndr-order-fees
- Thndr execution explainer (13-Sep-2026): https://support.thndr.app/en/articles/638561-what-determines-the-execution-price-of-a-stock-order-in-egx
- MCDR settlement process: https://www.mcdr.com.eg/en/activities-services/clearing-settlement
