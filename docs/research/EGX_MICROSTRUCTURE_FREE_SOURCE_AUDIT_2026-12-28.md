# EGX Microstructure and Execution Data — Free-Source Availability Audit

**As of:** 2026-12-28  
**Status:** partial public top-of-book and aggregate market statistics; full order-book depth and historical depth series are not verified as freely accessible.

## Findings

1. **DirectFN public delayed page:** documents best bid/ask prices and quantities, last trade price/quantity, open/high/low, volume, turnover and VWAP. The public page does not state a precise delay duration, provide a verified historical depth archive, or establish redistribution rights. Treat this only as source-discovery evidence for delayed top-of-book snapshots.
2. **EGX Market Watch:** publicly displays aggregate listed-market volume, value, trade counts, market capitalization and breadth (gainers/decliners/unchanged). These are market-level context measures, not per-security order-book data.
3. **EGID product specification:** Level 1 includes best bids/asks but not full depth; Level 2 includes full order-book depth. EGID explicitly says its delayed feed excludes the order book. Free public Level 2 access is not verified.
4. **ICE EGX catalog:** documents Level 2 and market-by-order coverage, but this is a vendor product and no free access was verified. It is excluded from the project's data acquisition plan.

## What the engine may and may not infer

- Top-of-book spread can be computed only from a timestamped, contemporaneous bid/ask pair with valid positive prices and known freshness. The public page does not establish historical capture or rights for automated reuse.
- Do not infer depth beyond best bid/ask, queue position, cancellation rates, order-flow imbalance, hidden liquidity, or market impact from top-of-book fields.
- Do not construct historical spread, depth imbalance, queue dynamics, or order-flow toxicity without timestamped historical snapshots at the required granularity.
- Aggregate EGX market totals can inform broad market activity and breadth only. They cannot estimate a particular stock's executable capacity.
- No paid data source, subscription, API key purchase, or licensed feed has been introduced.

## Primary references

- DirectFN delayed EGX feed: https://www.directfn.com.eg/delayed.aspx
- EGX Market Watch totals: https://beta.egx.com.eg/en/market/market-watch/totals
- EGID market data levels and delayed-feed exclusions: https://egidegypt.com/market-data.html
- ICE EGX catalog (commercial source discovery only): https://developer.ice.com/fixed-income-data-services/catalog/egyptian-exchange-egx

## Research status

This audit justifies **partial source coverage**, not full microstructure coverage. It does not authorize production signals, automated execution, or a change to the long-only, cash-only strategy constraints. Short selling remains excluded from all user-facing strategy logic.
