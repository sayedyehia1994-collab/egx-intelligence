# EGX Margin and Settlement Regulatory Contract Audit

**As of:** 2026-12-28  
**Status:** regulatory rules mapped; dated security eligibility and operational position histories remain unavailable.

## Margin buying — FRA Decision 76/2014, amended through 8 November 2023

- Only brokers/custodians approved by FRA may conduct margin buying, and only in securities meeting EGX/FRA eligibility criteria.
- The client must contribute at least 50% of the purchase price for equities (20% for government bonds), or provide qualifying collateral under the decision.
- Accepted securities collateral must have market value at least 100% of the purchase price; eligible securities and broker-specific collateral lists are separately maintained.
- The broker/custodian revalues margin positions at the end of every business day.
- For equities, debt reaching 60% of market value triggers a client notice to reduce leverage; at 70%, liquidation may be initiated. If the client does not cure after two working days from notice, liquidation can be used to reduce debt to 50% of market value. Government-bond thresholds are different (85% notice, 90% liquidation, 80% target).
- Client debt concentration is capped at 10% of the segregated margin funding pool; the client and related group cap is 15%.

These are regulatory thresholds, not observed client positions. The engine must not infer a margin call or forced sale from a price decline.

## Settlement cycles — MCDR public description

MCDR describes delivery-versus-payment settlement and the following cycles:
- **T+0:** same-day for appropriately licensed brokers and eligible securities under FRA/EGX conditions.
- **T+1:** sale of securities bought the previous day, subject to licensed broker and applicable conditions.
- **T+2:** centrally deposited listed securities and OTC block trades.
- **T+3:** OTC securities registered in the central depository.
- **T+4:** physical securities not yet registered in the central depository.

A settlement cycle is not the same thing as margin eligibility or a broker's financing permission.

## CCP member capacity

FRA Decree 68/2024 allows CCP members to request settlement obligations up to six times their subscription for transactions settling in periods shorter than the standard T+2 cycle. This is a member-level CCP settlement capacity rule, not retail-client leverage and not an automatic broker margin limit.

## Data gaps and engine controls

EGX currently displays a combined “Most Active Board (Eligible for T+0, T+1 & Margin Trading)” category containing 102 companies in the 2026-12-28 snapshot. This is a combined current category, not a separate per-mechanism eligibility ledger or broker-specific margin acceptance list. No historical versioned per-security eligibility history, broker/client margin balances, collateral haircuts, actual margin calls, forced-sale outcomes, failed settlements, or broker financing rates were verified in this source audit. The current eligibility list must never be backfilled into historical dates.

The portfolio research remains cash-only, long-only, unlevered, and does not simulate margin or forced sales. Any future margin research must use a dated eligibility universe and explicit financing/settlement costs, and must remain separate from user-facing trading signals until validated.

## Primary sources

- FRA, Decision 76/2014 on margin buying, amended through 2023-11-08 (the PDF filename contains “67” but its official document heading identifies it as Decision 76/2014): https://fra.gov.eg/wp-content/uploads/2021/04/%D9%82%D8%B1%D8%A7%D8%B1-%D9%85%D8%AC%D9%84%D8%B3-%D8%A7%D8%AF%D8%A7%D8%B1%D8%A9-%D8%A7%D9%84%D9%87%D9%8A%D8%A6%D8%A9-67-%D9%84%D8%B3%D9%86%D8%A9-2014-%D9%88%D9%81%D9%82%D8%A7%D9%8B-%D9%84%D8%A2%D8%AE%D8%B1-%D8%AA%D8%B9%D8%AF%D9%8A%D9%848-11-2023.pdf
- EGX current combined T+0/T+1/margin eligibility category (102 companies displayed on 2026-12-28; not a historical series): https://beta.egx.com.eg/en/listed/company-categories
- MCDR, Clearing & Settlement: https://mcdr.com.eg/en/activities-services/clearing-settlement
- FRA, CCP settlement mechanism update (23-Mar-2025): https://fra.gov.eg/en/fra_news/%D8%AA%D9%81%D8%B9%D9%8A%D9%84%D8%A7%D9%8B-%D9%84%D9%82%D8%B1%D8%A7%D8%B1%D8%A7%D8%AA-%D8%A7%D9%84%D8%B1%D9%82%D8%A7%D8%A8%D8%A9-%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9-%D8%A8%D8%B4%D8%A3%D9%86/

## Guardrails

Free official sources only. No inferred eligibility or client positions. Do not mix CCP member capacity, margin financing, T+0/T+1, and ordinary T+2 settlement. No leverage assumptions in the user's strategy engine.
