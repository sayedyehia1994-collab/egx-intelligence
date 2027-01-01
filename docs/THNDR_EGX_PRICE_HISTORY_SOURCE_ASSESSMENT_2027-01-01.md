# Thndr EGX price-history source assessment

**Review date:** 2027-01-01  
**Scope:** one-owner private EGX Intelligence; daily EOD OHLCV after the session; no redistribution, public display, or paid subscription without explicit approval.  
**Decision:** official Thndr MCP is a legitimate read-only research lead, but is **not admitted as an unattended production collector**. The unofficial community client is excluded.

## 1. Official Thndr MCP — verified public capabilities

Thndr publishes an official MCP server at https://mcp.thndr.app/mcp with public documentation at https://docs.thndr.app/ .

The official tools reference lists:
- `search_assets` for instrument lookup;
- `get_assets_info` for instrument details and delayed price;
- `get_price_history` for historical prices;
- `get_market_watch` for today's EGX snapshot;
- dividends, top movers and market news.

The official connection flow requires the user to sign in on a Thndr page, select individual tools, and approve the connection in the Thndr mobile app. The docs say each request is made to Thndr with the user's own permissions. The docs also warn that prices and market data may be delayed.

Sources:
- https://docs.thndr.app/tools
- https://docs.thndr.app/how-it-works
- https://docs.thndr.app/

## 2. Fit against EGX Intelligence's actual requirement

| Requirement | Public evidence | Assessment |
|---|---|---|
| EGX historical prices | Official `get_price_history` tool documented | Candidate capability |
| Daily OHLCV | Official tool page says "price history" but does not expose field-level response schema in the public tool catalogue | Unverified |
| Completed EOD bar / finalization time | Not documented in reviewed pages | Unverified |
| All active EGX instruments | No full-universe coverage guarantee found | Unverified |
| Historical backfill depth | No official depth guarantee found in reviewed official docs | Unverified |
| Automated scheduled retrieval outside an interactive assistant session | Not documented | Not established |
| Private durable retention and processing in an external research database | Not expressly authorized in reviewed pages | Not established |
| Owner-only display | Assistant access is scoped to tools the account owner approves; this does not by itself grant external archival rights | Narrow interactive use only |
| Rate limits and bulk-use limits | FAQ says accounts have short-window limits shared across connected clients; no numeric quota published | Unverified |

**Conclusion:** the official MCP may support interactive, owner-approved market research and spot checks. Its public documentation does not establish a supported unattended API, systematic full-universe EOD download, or the right to retain a durable private price archive. Do not build a collector against it or treat tool access as a data licence.

## 3. Unofficial community client — excluded

The public `armaaar/thndr-mcp` repository explicitly says:
- it is unofficial and not affiliated with Thndr;
- Thndr publishes no public API beyond its official MCP server;
- the project uses ThndrX's private, undocumented API reverse-engineered from public JavaScript;
- access requires a Thndr account and currently a Thndr Trader subscription;
- its disclaimer warns use may breach broker terms and may be blocked or break.

This project must not use the unofficial reverse-engineered client, private endpoints, session cookies, or credentials. The Apache-2.0 licence covers that repository's code, not Thndr market data or permission to automate extraction.

Source: https://github.com/armaaar/thndr-mcp

## 4. Admission gates before reconsideration

Reconsider only if Thndr publishes or confirms in writing:
1. the exact OHLCV response schema and whether bars are final EOD values;
2. full point-in-time EGX universe coverage and historical depth;
3. an official machine-to-machine or scheduled integration method suitable for the project;
4. permission for automated retrieval, private storage, internal processing and owner-only display in an external personal application;
5. rate limits, retention, correction and corporate-action adjustment semantics.

Until then:
- keep all operational permissions denied;
- do not connect a Thndr account or request account access for this project;
- do not install or run the unofficial client;
- do not store Thndr-sourced price records;
- if the owner independently uses the official MCP interactively, do not imply that this constitutes production ingestion.

## 5. Project decision

Thndr official MCP is retained as a **secondary interactive research lead**, not a source adapter. EGID remains the first priority for an expressly licensed EOD feed and automated personal-use scope. No credentials were requested, no connection was made, no API call was issued, and no data was collected.

## Thndr Terms & Conditions recheck — 2027-01-01

The official Thndr Terms & Conditions PDF (Version 1.2, dated 15 March 2025) was reviewed directly:
- https://thndr.app/wp-content/uploads/2025/03/Thndr-Terms-Conditions-V1.2.pdf

The published restrictions are materially stronger than the MCP tool catalogue alone suggests:
- Section "User Requirements, Conduct, and Restrictions" prohibits introducing software, automated agents or scripts to generate automated searches, requests and queries, or to strip, scrape or mine data from the Services (PDF page 5).
- Section "Restrictions" prohibits scraping, indexing, surveying or data-mining scripts; accessing or using the Services to build a similar or competitive service; and copying, reproducing, downloading, displaying or transmitting Services content except as expressly permitted (PDF page 11).
- The official MCP documentation describes a user-approved interactive assistant connection. It does not expressly override or grant an exception to these general restrictions for unattended collection into an external research platform.

**Updated decision:** Thndr remains a possible owner-approved interactive research interface only. It is **not admitted** as an automated EGX Intelligence source or price-history collector. Do not use the official MCP connection, an account session, scripts or an agent to populate this platform's private price archive unless Thndr provides an explicit written exception covering this exact use. Do not use the unofficial reverse-engineered client or private endpoints.

The source permission registry continues to deny all five operational uses (collect, store, process, display and redistribute). No Thndr account was connected, no credentials were requested, no market-data call was made, and no external contact was sent.
