# Free-first EGX market data source strategy

**Decision date:** 2026-12-29  
**Policy:** free sources first; no paid data subscriptions in the initial platform data plan.  
**Status:** source registry and offline registry-policy test only. No provider adapter, API credentials, approved storage/display rights, live provider fetch, or production feed is implemented or connected.

This policy supersedes the earlier EGID/ICE-first procurement recommendation in this document's history. EGID and ICE are excluded from the initial free-source implementation path because their relevant products are commercial. They may only be reconsidered after an explicit change to the no-paid-sources requirement.

## 1. Source tiers and intended use

| Source | Tier | Free access currently described | Intended use | Current gate |
|---|---|---|---|---|
| EGX official website | Official primary | Public pages and published reports/disclosures | Exchange notices, listed-company identity, session context, official disclosures | Manual/public retrieval first; API and automated rights unverified |
| FRA | Official regulator | Public website and published documents | Offering documents, subscription and capital-increase regulatory approvals | Approval is not proof of subscription completion |
| MCDR | Official market infrastructure | Public service descriptions and published documents | Corporate-action procedures, distribution and implementation evidence where published | Event-specific primary evidence required |
| Issuer investor-relations sites | Official issuer primary | Public announcements and financial reports | Issuer statements, board/assembly resolutions, financial statements | Verify issuer identity, publication time and document authenticity |
| EGX0 | Independent EOD secondary source | Public pages and CSV downloads; personal-use only | Manual personal reference only | Automated access, scraping, storage and republication are blocked by published terms |
| DataCedar free tier | Third-party historical-data API candidate | Free key; provider documents one year daily, seven days minute, 3 symbols/request and 1 request/sec | Credential-gated, raw daily-bar coverage experiment only | API key and terms review required; bounded internal research only, no archive mirroring or raw-data redistribution |
| EGX MCP unofficial service | Unofficial secondary data service | Provider describes delayed quotes (~15 minutes), active-stock directory, corporate actions and price history; account limits apply | Bounded manual/internal research and discovery only | Provider says EGX has not authorized redistribution; no bulk copy/resale; never primary |
| Yahoo Finance / yfinance | Unofficial secondary | Community library; Yahoo data terms apply | Optional diagnostic only where symbols resolve | Personal-use terms and unstable unofficial endpoints; never primary |
| Arab Finance | Secondary news discovery | Public company pages and news | Discover company/event leads and locate original issuer/exchange source | Discovery only; never final proof of corporate action |
| EGXAPI | Unverified third-party claim | Provider claims free real-time API | None until due diligence is complete | Blocked: operator, terms, data lineage, quality and redistribution rights unverified |

The machine-readable registry is `data/reference/free-market-data-sources.json`. Its statuses are deliberately conservative and are not a statement that any source is currently connected.

## 2. Free source acquisition sequence

1. Build the official EGX listed-instrument and disclosure capture process from public pages/documents, retaining exact URLs and retrieval timestamps.
2. Capture FRA and MCDR documents as separate evidence types. Model regulatory approval, subscription window, allocation, registration and listing as distinct milestones.
3. Capture issuer IR announcements and statements as primary issuer evidence, linked to verified issuer/instrument identities.
4. Do not use EGX0 for automated comparison or ingestion: its published terms prohibit automated scraping and republication. Manual personal reference only.
5. Evaluate DataCedar's free API tier with a small, non-production coverage matrix: symbol, earliest daily date, latest session, missing dates, null/zero-volume handling, raw versus adjusted basis, and request limits. Do not assume its directory count means complete bar coverage.
6. Use yfinance and news directories only as diagnostics/discovery, never as authoritative evidence.

## 3. Admission gates

A source can be publicly viewable and still fail the production admission gate. Before automated collection or platform display, record:

- operator/publisher identity and canonical domain;
- exact access method (public document, downloadable file, documented API, or unofficial endpoint);
- authentication and rate limits;
- terms covering automated retrieval, storage/retention, derived data, internal research, display and redistribution;
- instrument and historical coverage measured by symbol and session;
- publication time, retrieval time, timezone and session date;
- raw payload checksum, parser/schema version and immutable raw archive reference;
- adjustment basis, currency, units, instrument identity and corporate-action lineage.

Unknown permissions remain `not_verified`; they are not converted to approval by a successful HTTP response. Do not bypass authentication, rate limits, robots controls or contractual restrictions.

## 4. Price comparison experiment

The first comparison should use a fixed sample spanning liquid and less-liquid instruments, plus EGX indices. For each source and symbol, record:

- exact ticker mapping and any exchange suffix;
- first and last available daily bar;
- count of expected versus received EGX sessions;
- duplicate and missing session dates;
- OHLC validity and volume semantics;
- exact-session close agreement and absolute/relative differences;
- whether zero volume means no trade or missing data;
- whether bars are raw, split-adjusted, dividend-adjusted or vendor-adjusted;
- whether delisted and suspended instruments are retained.

A source is not considered complete because it lists a symbol or returns one successful sample. No provider is promoted to primary until full-universe coverage and rights are proven.

## 5. Corporate actions and news

- EGX disclosure is the first exchange-side evidence.
- FRA confirms regulatory process milestones, not necessarily completion.
- MCDR and issuer documents help verify implementation, record dates, distribution, new-share registration and listing.
- News sites are discovery inputs. A headline never becomes an admitted corporate action without primary evidence.
- Keep announcement, approval, subscription opening/closing, allocation, capital registration, effective date and first tradable session separate.
- Do not adjust historical prices automatically until event terms, instrument mapping, effective session and raw/adjusted vendor basis are verified.

## 6. Explicit non-goals

- No paid EGID or ICE feed in this free-first phase.
- No claim of real-time pricing from public EOD files.
- No unauthorised scraping or hidden/private endpoint use.
- No automatic trade execution, short selling or leverage.
- No production freshness status until a complete session batch passes all admission gates.

## 7. Current implementation boundary

This increment adds a versioned source registry, this strategy, and CI checks for registry integrity. It does not fetch market data, create credentials, certify legal rights, or enable a production adapter. The existing normalized market-batch validator requires a declared `approved_for_display` license status and a nonempty `instrumentId`, checks OHLCV ranges and bar chronology, and rejects a declared `sessionDate` older than its freshness threshold. It does not verify that `instrumentId` maps to a canonical instrument, nor does it require the individual bars to fall on the declared `sessionDate`. A batch with an arbitrary nonempty ID, an old-dated bar, and a recent declared session date can therefore pass; a pass does not establish verified identity or bar freshness.


## 7. Source terms correction and current implementation boundary

EGX0's published terms prohibit automated scraping and republication of its data files. It is therefore blocked from automated platform ingestion and limited to manual personal reference; it must not be used as an automated comparison feed. See https://www.egx0.com/terms. The registry records this restriction and the offline registry test asserts it.

This repository now implements the following **offline-only** components:
- the versioned source registry at `data/reference/free-market-data-sources.json`, its access guidance, and `scripts/test-free-source-registry.mjs`;
- `scripts/compare-market-source-snapshots.mjs` plus deterministic tests: compares two caller-supplied normalized snapshots for the same date, distinct source IDs and unadjusted/raw prices, and reports bar coverage, identity conflicts and OHLCV discrepancies. It does not retrieve either source or certify the source's rights;
- `scripts/verify-source-document.mjs` plus tests: verifies retained original bytes against SHA-256 and exact allowlisted official hostnames. Issuer IR hosts remain fail-closed until individually approved;
- `scripts/validate-corporate-event.mjs` plus fixture tests: validates staged event evidence and requires original bytes, a matching digest, canonical instrument identity and reviewer evidence for the admitted stage;
- `scripts/audit-issuer-event-register.mjs`, `scripts/classify-issuer-event-evidence.mjs`, and `scripts/resolve-first-affected-session.mjs`, with deterministic tests and a research-only classification artifact in CI.

Still **not implemented**: live two-source retrieval, scheduled market collection, a provider adapter, persistent raw-payload storage, an approved complete EGX directory capture, or a live event-discovery connection. The ticker reconciler validates a supplied retained capture; no complete official directory capture is currently admitted. A DataCedar API client, pagination/retry/rate-limit enforcement, and mocked provider HTTP tests are also absent.

The existing `scripts/validate-market-batch.mjs` provides a structural/provenance preflight and a separate `validateMarketBatchAdmission` path. Only the latter can pass the point-in-time identity gate, and only with a populated bitemporal ledger, explicit per-instrument `identityDecisionAt`, exact canonical-ID matching, and a fresh retained-original-byte SHA-256 recheck. The default empty identity template fails closed. Neither path retrieves data, grants source rights, certifies price accuracy/completeness, or replaces the two-source comparator. Passing an offline validator is not evidence that a source is licensed, complete, current, or connected to the platform.

## 8. DataCedar: research candidate only, no adapter

DataCedar's public documentation describes a free Explorer tier with a bounded historical window and request limits. Those are provider-published claims, not measured EGX coverage. No project API key has been supplied, no live request has been made, and no DataCedar adapter or mocked adapter test is implemented by this increment. See https://datacedar.com/docs and https://datacedar.com/markets/egx.

The provider's Terms of Service (last reviewed 2026-12-23) describe limited internal research use and prohibit archive-scale mirroring, reconstruction, or raw/substantially similar data redistribution. Accordingly, DataCedar is **not an ingestion source for the EGX Intelligence platform**, not a customer-display feed, and not a route to rebuild the 2019–2026 history. Do not aggregate repeated bounded queries into archive-scale coverage. Any future research experiment requires a separately documented terms review and explicit authorization before credentials or requests are used. See https://datacedar.com/terms.

## 9. Corporate-event evidence lifecycle: offline validation implemented; production admission remains disabled

The target event lifecycle is:
`discovered` → `source_verified` → `extracted` → `instrument_mapped` → `reviewed` → `admitted`, with explicit holding/rejection states for disputed, duplicate, conflicting, or rejected evidence.

The offline implementation is:
- `scripts/verify-source-document.mjs`: hashes caller-supplied original bytes and enforces HTTPS plus exact allowlisted official hostnames. It does not fetch or retain the document;
- `scripts/validate-corporate-event.mjs`: validates the lifecycle and, for an admitted event, requires the original bytes, matching SHA-256, primary source, canonical EGX instrument ID, reviewer identity and timezone-aware review time;
- `scripts/audit-issuer-event-register.mjs` and `scripts/classify-issuer-event-evidence.mjs`: audit the register and require a matching verifier-record shape before classifying an event as byte-verification-record-present. These audits do not re-hash bytes; the original bytes must first pass the verifier/validator;
- `scripts/resolve-first-affected-session.mjs`: resolves the reaction session only against a supplied, validated exchange-session calendar. It returns unavailable when the calendar does not cover the announcement date.

The issuer-event study now quarantines events with missing or invalid source-verification records, even if a legacy `primarySourceVerified=true` flag exists. **As of 29-Dec-2026, all 31 records in the curated issuer-event register still lack a valid byte-verification record**, so they remain quarantined from clean event-type aggregates. Page-visible timestamps and manual page review are not substitutes for retained original bytes.

Before an event can be admitted, it still requires primary EGX/FRA/MCDR/approved issuer evidence, original document bytes and hash, canonical instrument identity, reviewer and review time. Regulatory approval, subscription opening/closing, allocation, capital registration, effective date and new-share listing remain separate milestones, and contradictory milestone order is rejected. `priceAdjustmentEnabled=true` is always rejected by the current validator: price adjustments remain disabled until event terms, instrument mapping, effective session and vendor price basis are independently reconciled.

## 10. Unofficial EGX MCP candidate

The EGX MCP provider describes a free delayed-data service with stock quotes, indices, corporate actions and stored company data. Its terms state that it is unofficial, that the EGX has not authorized redistribution, and prohibit bulk copying or resale; account and request limits also apply. It is recorded only as a bounded research/discovery candidate, not a platform feed, authoritative source or substitute for licensed exchange data. No connector or automated collection is implemented. See https://egx-mcp.essawy.workers.dev/data and https://egx-mcp.essawy.workers.dev/terms.


## 11. EGID-hosted API documentation discovery (31-Dec-2026)

A public Swagger UI is discoverable on the EGID-owned domain at https://ticker.egidegypt.com/index.html. Its indexed OpenAPI surface advertises a `Feed API v1` with both `Feed` and `DelayedFeed` route groups. Documented operations include:
- Market-wide and symbol-specific market-watch endpoints;
- Market status and summary;
- Symbol trades and today trades;
- Symbol graph/chart data and historical symbol data, including date-range chart requests;
- Market depth and per-price depth;
- Investor/sector/index statistics and market announcements/news;
- A separate `Settings/GetToken` operation.

This is a materially stronger technical lead than third-party wrappers because the API documentation is hosted on an EGID subdomain and exposes market-data-specific operations. However, public Swagger visibility is **not** proof that the endpoints are publicly callable, free, intended for this project, or licensed for collection, storage, processing, display, or redistribution. The presence of `GetToken` also indicates an authentication workflow may apply; authentication requirements and entitlement scope have not been established.

No API endpoint was called, no token was requested, no credentials/account were created, and no payload was collected. Treat this as an **official technical interface lead pending written EGID confirmation**, not an approved adapter or free feed. The next lawful step is to ask EGID Market Data whether this API is available to a platform operator, what the entitlement and pricing model is, whether delayed-feed access can be granted for evaluation, and which explicit rights cover server-side retention, derived analytics, public display, and redistribution. Contact details published by EGID include marketdata@egidegypt.com and commercial@egidegypt.com (https://egidegypt.com/contact-us.html).

The published product page separately confirms that EGID offers Level 1, Level 2, 15-minute delayed data (excluding order book), historical prices, and EOD/intraday/fundamental reports. It does not publish a free-use grant or a complete public API licensing schedule: https://egidegypt.com/market-data.html.


## 12. FoudaLens / SIA House EGID agreement announcement (31-Dec-2026)

FoudaLens now publicly states that SIA House, the company behind the service, has signed an agreement with EGID for Egyptian Exchange market data. Its new real-liquidity/trading-pressure page describes trade-level session analysis and refresh timing by subscription tier. This is a stronger partnership lead than the earlier unsubstantiated About-page reference and should be recorded for future diligence.

It does **not** establish that SIA House can sublicense raw EGID data to this project, that FoudaLens exposes a usable API, that any data can be retained or redistributed by EGX Intelligence, or that the service is free. The page's own explanation also clarifies that its "buy/sell pressure" is a derived directional-pressure measure, not literal net cash entering or leaving a stock. Do not treat this metric as actual net investor flows.

Status: partnership/licensing discussion lead only. No account, API call, scraping, data copy, adapter, payment, or permission change. Any approach must request written confirmation of sublicense scope, permitted audiences, retention, derived analytics, display, redistribution, and pricing. Source: https://foudalens.com/en/egx-trading-flow.

## 13. Thndr real-time EGX feed: verified distribution lead, current lineage still unknown

Thndr's current Help Center states that EGX prices, index levels, turnover and volume update in real time while the EGX is trading: https://support.thndr.app/en/articles/841334-understanding-the-market-overview-on-thndrx-desktop. A Thndr article also explicitly described its market data as powered by EGID: https://thndr.app/blogpost/investing-in-egypt-made-easy/. Separately, a current Feed Squad engineering job description says Thndr ingests data from different providers, sometimes multiple providers per market, and unifies them internally: https://careers.4dxventures.com/companies/thndr/jobs/100690432-senior-backend-engineer-feed-squad.

Taken together, these sources establish that Thndr publicly offers real-time EGX market information and historically attributed market data to EGID, while its current feed architecture may combine multiple providers. They do **not** establish that every current EGX field is sourced from EGID, that Thndr is authorized to sublicense data, or that it offers an external API or free platform-use rights. The older EGID attribution must not be treated as proof of current source lineage or onward licensing.

Diligence questions for a possible lawful distribution route:
- Does Thndr currently receive EGX market data directly from EGID, from another EGID-licensed vendor, or from multiple providers?
- Which EGX datasets and fields are covered, and what are their publication delays and historical depth?
- Does Thndr offer a B2B/data partnership or API for independent research platforms?
- Would the agreement expressly permit server-side collection, retention, derived analytics, public display and redistribution, and what audiences/territories are covered?
- Are non-display/internal research rights distinct from display or redistribution rights?

Status: **verified commercial/technical lead only**. No Thndr account, API, endpoint, data export, scraping, credential, or permission was used or created. Do not implement an adapter or copy data from the consumer app. Contact Thndr for written source-lineage and partnership information, and separately obtain any required EGID rights.

## 14. Future implementation gates

Future work is the live, rights-approved collection and retention path: complete official instrument-directory capture, source payload storage, scheduled market-session ingestion, repeatable event discovery, provider health/retry monitoring, and independent price-basis reconciliation. Any future provider adapter still requires deterministic fixtures and a separate written review of identity, credentials, terms, coverage, retention and display rights. The offline comparator and validators do not authorize a source or create a production connection. No source is production-approved by this registry alone.


## 15. DirectFN delayed feed: technical capability confirmed, reuse rights do not fit the platform

DirectFN's EGX delayed-feed page says it can provide delayed market information through a web-service structure or an iframe solution on request, including last trade, bid/ask, OHLC, volume, turnover, market summaries, indices and symbol reference fields: https://www.directfn.com.eg/delayed.aspx.

The linked End User Terms and Conditions materially restrict use:
- Section 4.1 authorizes receipt/use only under the agreement and expressly prohibits other use, including retransmission or reprocessing, in whole or in part.
- Section 4.2 limits an organization's use to its internal use and employees, not redistribution to another person/entity.
- Section 3.48 describes the service right as personal to the subscriber and non-transferable.
- Section 5 states subscription fees are payable and may be charged monthly, quarterly, half-yearly or annually.
- The terms also contemplate additional written approval and fees where required by DirectFN or its information provider.

Sources: https://www.directfn.com.eg/EUTC.aspx and https://www.directfn.com.eg/delayed.aspx.

**Decision:** DirectFN is a confirmed technical/distribution capability, but the published end-user terms do not grant EGX Intelligence the right to reprocess and publicly display the feed to its own users. The delayed-feed page is not proof of free access or a platform redistribution licence. Do not scrape its public demo, embed its iframe as a workaround, reverse engineer its endpoints, or build an adapter under the ordinary end-user terms. Only reconsider after a separate written B2B agreement expressly covers this platform's server-side collection, retention, processing, derived analytics, display audience, redistribution and cost; no such agreement or permission is currently on file.


## 16. MIST Information Services: XML feed lead; free app is not a feed licence

MIST publicly describes an XML data-feed product delivered to clients on demand. The published product description says it can contain EGX market data delayed by 20 minutes, technical data, financial news, corporate news, insider actions/trades, financial statements, company announcements, audit reports and economic agenda items: https://www.mist-net.com/EGX-Information-Products.aspx.

MIST's public company profile describes customers across banks, brokers, portfolio managers, funds and private investors, but the product page does not publish an API specification, feed price, source lineage, retention rights, public-display rights or redistribution terms. MIST's Google Play listing describes the separate MIST Borsa app as free and ad-sponsored; that is not a grant to use the XML feed or extract data from the app: https://play.google.com/store/apps/details?id=com.mist.mistborsa. MIST publishes general contact details at https://www.mist-net.com/contact-us.aspx.

**Decision:** record MIST as a technical distribution lead only, not as a free or approved market-data source. Before any integration, written answers are required on upstream data lineage (including whether the feed is EGID-licensed), free or no-cost access eligibility, exact delay and instrument coverage, API authentication and rate limits, retention/storage, processing/derived analytics, private/public display and redistribution. No app scraping, feed request, account, credentials, adapter or permission change is authorized by the public product description.
