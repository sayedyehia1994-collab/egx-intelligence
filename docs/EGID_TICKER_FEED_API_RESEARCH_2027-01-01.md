# EGID ticker Feed API discovery — 2027-01-01

**Status:** public documentation discovery only; no API call, credential, token, live market data, or permission has been obtained.

## Material discovery

A public Swagger UI is indexed at:

- https://ticker.egidegypt.com/index.html
- OpenAPI document advertised by the UI: https://ticker.egidegypt.com/swagger/v1/swagger.json

The Swagger page is titled **Feed API v1** and exposes both `Feed` and `DelayedFeed` route groups. This is a materially broader public API surface than the previously recorded `indx.egidegypt.com` page, which indexed only an index-details route and token route.

The search-indexed Swagger page lists these routes (method and path copied from the public documentation index):

### Feed routes

- GET `/api/Feed/GetAllMarketWatch`
- GET `/api/Feed/GetAllMarketWatchNames`
- GET `/api/Feed/GetMarketWatchForSymbol`
- GET `/api/Feed/GetMarketStatus`
- GET `/api/Feed/GetMarketSummary`
- GET `/api/Feed/GetSymbolChart`
- POST `/api/Feed/GetSymbolsChart`
- POST `/api/Feed/GetSymbolsChartByDateRange`
- POST `/api/Feed/GetAllSymbolsChartByDateRange`
- POST `/api/Feed/GetSymbolsChartWithValues`
- GET `/api/Feed/GetEGXMarketWatch`
- GET `/api/Feed/GetEGXMarketWatchByMarket`
- GET `/api/Feed/GetEGXMarketWatchBySectorId`
- GET `/api/Feed/GetAllSectors`
- GET `/api/Feed/GetAllSectorsIndex`
- GET `/api/Feed/GetAllSectorsIndexHist`
- GET `/api/Feed/GetTodayMarketWatch`
- GET `/api/Feed/GetMarketDepth`
- GET `/api/Feed/GetSymbolGraphData`
- GET `/api/Feed/GetMarketDepthPerPrice`
- GET `/api/Feed/GetMarketWatchSplited`
- GET `/api/Feed/GetSymbolTrades`
- GET `/api/Feed/GetSymbolTradesByTime`
- GET `/api/Feed/GetTodaySymbolTrades`
- GET `/api/Feed/GetTodayTrades`
- POST `/api/Feed/GetSymbolHistory`
- GET `/api/Feed/GetSymbolHistories`
- POST `/api/Feed/GetMarketWatchForSymbolList`
- GET `/api/Feed/GetIndexHistory`
- GET `/api/Feed/GetAllInvestors`
- GET `/api/Feed/GetEGXStatistics`
- GET `/api/Feed/GetSymbolStatistics`
- GET `/api/Feed/GetIndexStatistics`
- GET `/api/Feed/GetSectorStatistics`
- GET `/api/Feed/GetTOP100CASEDETAIL`
- GET `/api/Feed/GetMARKETCAPVALUEBYSECTOR`
- GET `/api/Feed/GetEGXINDICESDETAILS`
- GET `/api/Feed/GetCATEGORYSYMBOLS`
- GET `/api/Feed/GetFreeFloats`
- GET `/api/Feed/GetFreeFloat`
- GET `/api/Feed/GetSYMBOLSTATISTICSNORM`
- GET `/api/Feed/GetAllCASEINDEXSP`

### DelayedFeed routes

The UI separately lists delayed-data variants including:

- GET `/api/DelayedFeed/getAllMarketWatch`
- GET `/api/DelayedFeed/getEGXMarketWatch`
- GET `/api/DelayedFeed/getEGXMarketWatchByMarket`
- GET `/api/DelayedFeed/getMarketWatchForSymbol`
- GET `/api/DelayedFeed/getSymbolGraphData`
- GET `/api/DelayedFeed/getSymbolTrades`
- POST `/api/DelayedFeed/getSymbolHistory`
- GET `/api/DelayedFeed/GetSymbolHistories`
- GET `/api/DelayedFeed/getIndexHistory`
- GET `/api/DelayedFeed/getEGXStatistics`
- GET `/api/DelayedFeed/GetEGXINDICESDETAILS`
- GET `/api/DelayedFeed/GetCATEGORYSYMBOLS`
- GET `/api/DelayedFeed/GetSYMBOLSTATISTICSNORM`

Other delayed routes in the index cover market depth, market status/summary, investor types, news and top-market summaries.

### Authentication and schemas advertised

The UI also lists:

- POST `/api/Settings/GetToken`
- GET `/api/Settings/getMyIP`
- Schema `AuthenticationParameterReqDto`
- Schema `HistoryReqDto`
- Schema `SymbolChartRequest`
- Schema `SymbolChartByDateRequest`

The public Swagger UI itself was discoverable, but its page body was not readable through the current browser retrieval and the advertised OpenAPI JSON could not be retrieved. Therefore request fields, response schemas, token flow, credential requirements, expiry, rate limits, error handling and exact route semantics remain **unverified**.

## What this changes

The EGID route is now a stronger official API investigation target. In particular, the presence of `GetAllMarketWatch`, `GetAllSymbolsChartByDateRange`, `GetSymbolHistory`, `GetSymbolHistories` and delayed equivalents suggests candidate paths for:
- a market-wide current/delayed snapshot;
- per-symbol historical series;
- potentially batched multi-symbol chart/history retrieval.

These names are leads only. They do not prove that endpoints return OHLCV bars, cover every active EGX instrument, support EOD history, or are accessible without a paid subscription.

EGID's market-data product page describes real-time Level 1/Level 2, delayed feeds, historical prices and EOD reports. It does not publish a free personal-use entitlement on the cited page. No entitlement or permission for automated private collection, retention and processing has been established.

## EGID product-page cross-check

EGID's current market-data page distinguishes:
- **Real-time Level 1:** prices, trades, news, statistics, announcements, best bid/ask, indices and historical prices, excluding full order-book depth.
- **Real-time Level 2:** the Level 1 set plus full market depth.
- **Delayed feed:** described as a 15-minute delay and excluding order-book data.
- **EOD products:** daily report, index reports, sector report, bonds/bills report and intraday data report are listed separately as packaged products.

This distinction matters: the existence of delayed endpoints in the Swagger UI does not mean the delayed service is a free public API. The product page describes tailored services for customers and licensed vendors; it does not state that anonymous access or free private automation is included. Nor does the page prove that every listed EOD report is available through the Swagger routes. Treat feed tier, EOD report access and API access as separate entitlement questions.

Official source: https://egidegypt.com/market-data.html

## Next verification gates

1. Retrieve the OpenAPI document through an allowed, documented path or obtain its schema from EGID's public documentation/support channel without bypassing controls.
2. Confirm authentication inputs and token lifecycle from the actual schema.
3. Establish whether the relevant routes are available to an unauthenticated user, an entitled customer, or only a licensed subscriber. Do not probe protected endpoints or obtain tokens without authorization.
4. Map the response schema to canonical ticker identity, timestamps, currency, OHLCV, volume and adjustment basis.
5. Determine whether a batch route covers the complete point-in-time EGX universe and whether historical responses include corporate-action adjustments.
6. Verify the exact private-use scope: automated retrieval, private storage, processing and owner-only display, plus rate limits and retention terms.
7. Only after those gates, test a small permitted sample and independently reconcile it. Do not connect the provider to production ingestion before admission tests pass.

## Decision

**Promote EGID ticker Feed API to priority research candidate; do not yet enable it as a source adapter.** This discovery improves the technical lead but does not resolve access rights, free entitlement, authentication, full-universe coverage or actual OHLCV schema.


## EOD-only technical priority — 2027-01-01

The owner has confirmed that the project needs daily prices after the session closes, not live/intraday quotes. Accordingly, the routes below are relevant only if they provide daily historical/EOD bars under an authorized access entitlement:

- First inspect the response contract for POST /api/Feed/GetAllSymbolsChartByDateRange as a possible batch historical route.
- Then inspect POST /api/Feed/GetSymbolsChartByDateRange, POST /api/Feed/GetSymbolHistory, and GET /api/Feed/GetSymbolHistories for per-symbol or smaller-batch daily history.
- Treat the DelayedFeed variants as optional fallback only if they expose the same daily bar schema; their existence is not required by the EOD use case.

Do not prioritize market depth, trades, real-time market watch, streaming or minute charts. The exact schemas, authentication and entitlement remain unverified because the OpenAPI document was not retrievable through the current review channel. No route has been called and no token has been requested.

The target data contract is daily session date + canonical instrument ID + OHLCV + currency + adjustment basis + source timestamp/provenance. A route that returns only a latest quote or close-only snapshot is insufficient for historical technical research. The decisive next evidence is the official EOD file/API specification and the exact personal-use permission, not a successful anonymous endpoint probe.

## Public policy and escalation evidence — 2027-01-01

EGID's own "Who We Are" page records two historical market-data governance milestones:
- In 2015, EGID changed its Market Data Policies to align with FISD international market-data standards and practices.
- In 2016, EGID applied a "prior approval Data Feed Policy".

This is historical policy evidence, not a substitute for the current policy text and not proof of the exact approval required for this personal project. It does, however, reinforce that API visibility must not be treated as permission to automate collection or retain data. Obtain the current policy/terms and written scope confirmation before any provider integration.

Official policy-history page: https://www.egidegypt.com/who-we-are.html

EGID's public contact page identifies:
- Market Data Department: marketdata@egidegypt.com
- Commercial Department: commercial@egidegypt.com
- Main telephone: (+2) 02 2614 5000

Official contact page: https://www.egidegypt.com/contact-us.html

No email, phone call, form submission or other contact has been made. External outreach remains gated on the owner's explicit approval. If approved later, the request should be narrowly scoped to: one-owner private research; EOD-only after session close; daily OHLCV and historical backfill; automated retrieval, private storage, internal processing and owner-only display; no redistribution, resale, customer access, live feed or order-book data; applicable fees (including whether zero-cost personal access exists); authentication/rate limits; retention and derived-data conditions.
