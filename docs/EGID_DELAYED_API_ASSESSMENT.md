# EGID Delayed Market-Data API Assessment — 2026-12-30

## Executive decision

EGID is the strongest authoritative distribution route identified for EGX market data, but it is **not admitted as a free or permission-cleared source**. The source registry now records its public delayed-feed API documentation while keeping collect, store, process, display and redistribute permissions denied.

No API endpoint was called. No token was requested. No credentials were supplied or used. No data was collected, stored or processed.

## Source identity and authority

EGID's public website identifies it as a fully owned subsidiary of the Egyptian Exchange and describes it as the sole authorized provider of EGX market data. Its market-data page states that EGID distributes market data directly or through licensed vendors.

Evidence:
- https://www.egidegypt.com/
- https://egidegypt.com/who-we-are.html
- https://egidegypt.com/market-data.html

This establishes EGID as an authoritative distribution route, not an automatic licence for this project.

## Documented delayed API surface

A publicly indexed OpenAPI 3 Swagger UI is available at:
- https://ticker.egidegypt.com/index.html
- https://ticker.egidegypt.com/swagger/v1/swagger.json

The Swagger index lists a `DelayedFeed` controller with endpoints including:

### Delayed market snapshot
- `GET /api/DelayedFeed/getEGXMarketWatch`
- `GET /api/DelayedFeed/getAllMarketWatch`
- `GET /api/DelayedFeed/getMarketSummary`
- `GET /api/DelayedFeed/getMarketStatus`
- `GET /api/DelayedFeed/getTodayMarketWatch`

### Delayed historical data
- `POST /api/DelayedFeed/getSymbolHistory`
- `GET /api/DelayedFeed/GetSymbolHistories`
- `GET /api/DelayedFeed/getIndexHistory`
- `GET /api/DelayedFeed/getAllSectorsIndexHist`

### Reference data and indicators
- `GET /api/DelayedFeed/getTickerInfo`
- `GET /api/DelayedFeed/GetCATEGORYSYMBOLS`
- `GET /api/DelayedFeed/GetSymbolStatistics`
- `GET /api/DelayedFeed/GetIndexStatistics`
- `GET /api/DelayedFeed/GetSectorStatistics`
- `GET /api/DelayedFeed/GetMARKETCAPVALUEBYSECTOR`
- `GET /api/DelayedFeed/GetEGXINDICESDETAILS`

The Swagger page also lists a separate `Feed` controller and a `Settings/GetToken` endpoint. The request/response schemas, authentication flow, access prerequisites, historical depth, rate limits and exact universe coverage were not independently verified. The existence of a token endpoint does not establish that credentials are free or available to this project.

## Published product and delay boundary

EGID's market-data page describes:
- real-time Level 1 and Level 2 services;
- a delayed feed with a 15-minute delay, excluding order-book data, described as a service for subscribers;
- EOD data products including daily, index, sector, newspaper, bonds/bills and intraday reports.

The reviewed pages do not establish a free licence or publish a no-cost entitlement for automated research-platform use. No public price list was verified in this assessment.

## Rights decision

All five project use permissions remain denied:

| Use | Decision | Reason |
|---|---|---|
| Collect | denied | Public Swagger documentation is not permission to call the service. |
| Store | denied | No retention or archival rights are documented. |
| Process | denied | No non-display research or derived analytics rights are documented. |
| Display | denied | No platform display, user-count or delay obligations are confirmed. |
| Redistribute | denied | No redistribution or downstream user rights are confirmed. |

Paid EGID products remain excluded by the project's free/open-source-only operating constraint. A free or anonymous delayed API entitlement must not be assumed from the public Swagger UI.

## What would be needed before reconsideration

The source may be reconsidered only if the project receives verifiable written confirmation covering:
1. Whether a no-cost entitlement exists for the documented delayed API.
2. Whether project credentials can be issued without a paid subscription or commercial commitment.
3. Permitted automated request methods, endpoints, rate limits and coverage.
4. Rights to collect and retain raw records, including retention period and deletion obligations.
5. Rights to process records for non-display research and create derived metrics.
6. Rights to display raw or derived information on a public or private platform, including user limits and required delay.
7. Rights to redistribute, export or expose records to users and downstream systems.
8. Historical depth, corporate-action adjustment basis, symbol identity, delisted coverage and correction policy.

No outreach, signup, token request or contract acceptance was initiated. This document is a desk assessment only.

## Project integration status

- Source registry: EGID delayed API documentation recorded.
- Permission registry: all five uses remain denied.
- Data-centre admission: blocked.
- Automated ingestion: not implemented.
- API token: not requested.
- Market data: none fetched or processed.
- Production or research approval: none.

The EGID candidate must not be treated as a working source until each independent permission key is explicitly approved with evidence under the existing fail-closed source-permission contract.
