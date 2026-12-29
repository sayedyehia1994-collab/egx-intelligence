# EGX Derivatives — Free Market-Data and Contract Audit

**As of:** 2026-12-28  
**Status:** partial contract specifications and volatile current futures monitor; historical contract series and open interest remain unverified.

## Findings

1. **Live EGX derivatives monitor:** the public page lists futures-monitor fields including contract code, initial margin per contract, previous settlement, best bid/ask and quantities, close/settlement, change, turnover, volume and trade count. Search-index capture returned six contracts, while a later direct page retrieval returned zero. This confirms the page is dynamic and retrieval-sensitive, not a reproducible archive. No open-interest field or historical series was verified.
2. **Official contract specifications:** EGX publishes index and single-stock futures specifications. EGX30 index futures use a 1× index-point multiplier, cash T+1 settlement and a 10,000-contract client open-position limit. COMI and TMGH single-stock futures specify 100 shares per contract, cash T+1 settlement and a 20,000-contract client open-position limit. The PDF also specifies expiry, price limits, temporary halts, tick sizes, order caps, settlement methodology and corporate-action handling.
3. **Exchange service fee:** the official specifications PDF states EGP 10 per EGP 100,000 of transaction value, capped at EGP 5,000. This is an exchange service fee only, not a complete transaction-cost schedule.
4. **Regulatory framework:** FRA decisions 6/2026, 7/2026, 8/2026 and 477/2026 establish exchange, brokerage, capital-adequacy and account/knowledge requirements. Regulatory requirements do not create a public historical margin or client-position series.
5. **Options:** no live options contracts or historical options dataset was verified in the current futures monitor.

## Engine controls

- Keep derivatives in a separate instrument/contract master; never merge futures rows into cash-equity OHLCV.
- Version contract specifications by effective date and preserve multiplier, expiry, settlement, tick, price limits and position caps.
- Do not infer open interest from volume, turnover or trade count.
- Do not reconstruct historical settlement, margin calls, forced liquidation or basis from cash-equity daily bars.
- Treat the current page as a volatile snapshot, not an archive.
- This audit authorizes no user-facing derivatives recommendations, positions or automated execution.
- No paid data or subscriptions; no short-selling strategy.

## Primary references

- EGX derivatives monitor: https://beta.egx.com.eg/ar/market/derivatives
- EGX contract specifications PDF: https://beta.egx.com.eg/api/media/by-name/EGX-Derivatives-Contract_ar.pdf
- EGX futures trading rules: https://beta.egx.com.eg/api/media/by-name/derivatives_trading_rules_english-ENG---Ar.pdf
- FRA Decision 7/2026: https://fra.gov.eg/regulations/قرار-مجلس-إدارة-الهيئة-رقم-7-لسنة-2026/

## Coverage interpretation

This is partial regulatory-contract and current-monitor coverage only. Historical contract prices/settlements, open interest, depth, margin and options data remain unavailable or unverified. No production signal or trading permission is created by this audit.
