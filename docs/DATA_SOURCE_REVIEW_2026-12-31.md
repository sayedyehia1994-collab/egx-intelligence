# EGX data-source rights and coverage revalidation

**Review date:** 2026-12-31  
**Scope:** no-cost sources for delayed/end-of-day EGX Intelligence ingestion  
**Decision:** no source is currently approved for production collection, durable storage, processing and platform publication. No credentials were requested or used, no provider API was called, and no live data was downloaded in this review.

## Executive finding

The existing collection, normalization, admission and immutable-archive pipeline is an engineering framework, not a live feed. A provider's free tier, public web page, delayed quote, or API availability does not by itself grant the project the rights needed to ingest, retain, process and display its data.

The revalidation found useful bounded research candidates, but no source that simultaneously demonstrates all of:
- complete current and historical EGX listed-equity coverage;
- daily OHLCV and required reference/corporate-action fields;
- automated collection rights;
- durable storage and processing rights for this project;
- display and redistribution rights for the intended platform audience;
- reliable correction, freshness, identity and adjustment-basis semantics.

## Source-by-source decision

| Source | Public/free capability observed | Rights / operational limit | Project decision |
|---|---|---|---|
| Egyptian Exchange (EGX) website/app | Official market pages, directory, notices, disclosures and price information. The official app listing says third-party trade-data display is delayed by default, typically about 15 minutes. | The delay statement is not a licence for automated retrieval, retention, processing or republication. Project-specific permissions for those uses remain unverified. | Manual primary evidence only; automated ingestion remains closed pending written, use-specific permission. |
| DataCedar Explorer | Free key/no card; one year of available daily bars, seven days of minute bars, up to three symbols per request and one request/second. Coverage varies by symbol; listing a symbol does not guarantee bars. It is historical research data, not an official exchange feed. | Terms permit reasonable bounded query results and derived analytics for internal research, but prohibit substantial archive mirroring/reconstruction and raw or substantially similar redistribution or third-party access. | Candidate only for a separately approved, bounded private internal-research experiment. Not a full-universe feed, not a bulk archive source and not a public/customer display feed. Current project rights remain closed; no key supplied and no API request made. |
| EGX MCP (unofficial) | Free service describes delayed quotes, EOD prices, indices, active-stock directory, NAVs and corporate-action/company information. | Its terms explicitly say it is unofficial, that EGX has not authorized redistribution, and prohibit bulk copying or resale. Its underlying data comes from other public/secondary sources. | Do not use as an ingestion or redistribution feed. Discovery/manual reference only; no connector. |
| EGXAPI | Advertises a free API with real-time quotes, trades and full-history bars. | Its public legal page labels the Terms of Service a design draft and says the body is placeholder text awaiting counsel. No completed API/data licence or verifiable upstream rights chain is established. | Blocked. Marketing claims and a working API are not rights evidence. |
| EGID | Official EGX market-data distribution route with market-data products. | Relevant products are commercial; project policy excludes paid subscriptions and no no-cost project licence is on file. | Excluded from current free-only path. |
| DirectFN Egypt | Public page advertises a free account for 15-minute-delayed quotes and displays OHLC, volume and turnover; its separate delayed-feed product lists bid/ask, VWAP, market summary, indices and announcements. | A free personal display account is not a machine-feed or platform licence. Published Arabic subscriber terms prohibit retransmission and reprocessing and limit organizational use to internal use; project storage, processing and external display rights are not granted. | Free delayed page may be used only as a manually viewed reference under its terms; no automated ingestion or platform feed. Written project-specific permission required. |
| MIST | Advertises 20-minute delayed market data plus financial news, corporate actions, insider trades, financial statements, announcements, audit reports, bonds and mutual funds; XML data feed is described. | Public product description does not establish price, automated collection rights, retention, processing or platform redistribution rights. | High-priority candidate for a written no-cost/limited-use rights inquiry; no connector until terms and permissions are documented. |
| EGX0 | Public EOD CSV pages. | Published terms prohibit automated scraping and republication. | No automated collection or platform ingestion. |
| Yahoo Finance / yfinance | Community tooling and symbol-dependent historical data. | Yahoo's terms restrict automated collection and creation of databases/archives/data feeds without express permission; the open-source wrapper licence does not license the underlying market data. | Blocked for ingestion. |
| TradingView | Public charts and symbol-dependent history. | Published terms restrict automated extraction and non-display machine processing without express written permission. | Not an ingestion source. |
| SikaFinance | Public EGX30 index CSV candidate. | No reuse/automation licence established; page states all rights reserved. Equity coverage is not established. | Not admitted. |
| Open-source GitHub aggregators / clients | Code can help understand schemas and connector architecture. | A software licence does not license upstream exchange/vendor data. Some projects wrap Yahoo or TradingView. | Code-reference only; never treat as an independent licensed source. |

## Key source evidence

- EGX official app listing: https://play.google.com/store/apps/details?id=com.egx.egxgate
- DataCedar EGX coverage: https://datacedar.com/markets/egx
- DataCedar API documentation: https://datacedar.com/docs
- DataCedar pricing: https://datacedar.com/pricing
- DataCedar Terms of Service (updated 2026-12-23): https://datacedar.com/terms
- EGX MCP source and coverage disclosure: https://egx-mcp.essawy.workers.dev/data
- EGX MCP Terms of Use (updated 2026-10-28): https://egx-mcp.essawy.workers.dev/terms
- EGXAPI pricing claims: https://www.egxapi.com/pricing/
- EGXAPI legal page; Terms of Service are explicitly marked design draft: https://www.egxapi.com/legal/
- EGID market-data service: https://www.egidegypt.com/market-data.html
- DirectFN Egypt free 15-minute-delayed quote page: https://directfn.com.eg/tradingData.aspx
- DirectFN Egypt delayed-data field specification: https://www.directfn.com.eg/AR/delayed.aspx
- DirectFN Egypt Arabic subscriber terms, including no retransmission/reprocessing and internal-use limits: https://www.directfn.com.eg/ar/EUTC.aspx
- MIST EGX Information Products and XML feed description: https://www.mist-net.com/EGX-Information-Products.aspx
- EGX0 terms: https://www.egx0.com/terms

## Implications for the current pipeline

1. Keep the source permission registry fail-closed. Do not set any `collect`, `store`, `process`, `display` or `redistribute` key to approved based solely on a free tier or public visibility.
2. Keep the existing adapter interface and rights-gated admission/archive handoff. A provider adapter may only be enabled after its exact uses, audience, retention, coverage and source lineage have been evidenced.
3. If the owner later authorizes a bounded private DataCedar experiment, first obtain the API key through the owner's explicit action, confirm the use is internal and non-redistributive, then test a small predeclared sample. Measure exact first/last daily bar, session completeness, missing dates, raw/adjusted basis, volume semantics and symbol identity. Do not enumerate/paginate in a way that replicates a substantial archive.
4. Do not connect EGX MCP or EGXAPI as a shortcut around source rights. EGX MCP expressly prohibits bulk copying/resale; EGXAPI's legal terms are still draft placeholders.
5. Keep public/customer data display disabled for all of these candidates until redistribution/display rights are independently established.

## Acceptance criteria for a future real-source adapter

A source-specific adapter is eligible for implementation only when the repository retains verifiable evidence for:
- publisher/operator identity and canonical source domain;
- exact documented endpoint or authorized file-delivery method;
- written/authoritative terms for collection, storage, processing, intended audience, display and redistribution as separate uses;
- credentials and rate-limit policy, where applicable;
- complete expected instrument universe and measured per-symbol/session coverage;
- raw/adjusted price basis, timezone, currency, volume semantics and corporate-action handling;
- original payload retention rules, SHA-256 provenance and correction/replay behavior.

Until these criteria pass, the pipeline must report `blocked` or `not_configured`, not fabricate completeness or mark a session published.
