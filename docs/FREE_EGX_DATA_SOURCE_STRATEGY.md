# Free-first EGX market data source strategy

**Decision date:** 2026-12-29  
**Policy:** free sources first; no paid data subscriptions in the initial platform data plan.  
**Status:** source registry, offline validators and a credential/rights-gated DataCedar adapter scaffold. No API credentials or approved storage/display rights are present; no live provider fetch or production feed is claimed to be connected.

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

This increment adds a versioned source registry, this strategy, and CI checks for registry integrity. It does not fetch market data, create credentials, certify legal rights, or enable a production adapter. The existing normalized market-batch validator continues to require explicit approved display licensing, canonical instrument IDs, valid OHLCV, chronology and freshness.


## Source terms correction and comparison harness — 2026-12-29
EGX0's published terms prohibit automated scraping and republication of its data files. It is therefore blocked from automated platform ingestion and limited to manual personal reference; it must not be used as an automated comparison feed. See the current terms at https://www.egx0.com/terms. The registry now encodes this restriction and CI asserts it.

A reproducible offline comparison harness is available at `scripts/compare-market-source-snapshots.mjs`. It compares two normalized source snapshots only when they share a snapshot date and both are explicitly unadjusted. It reports instrument/bar coverage gaps and OHLCV deltas, rejects duplicate identities and malformed ranges, and keeps adjusted-price series out of raw comparisons. Run its fixture tests with `node scripts/test-market-source-comparison.mjs`.

This harness does not call DataCedar or any external API. Actual provider comparison still requires a legitimately issued free API key, terms review, and captured snapshots; no credentials were available in this implementation increment.


## 8. Reproducible snapshot comparison
The offline harness accepts two normalized JSON snapshots. Each file must contain `sourceId`, `snapshotDate`, `adjustmentBasis: "unadjusted"`, and `bars`; each bar must contain `instrumentId`, `ticker`, `date`, `open`, `high`, `low`, `close` and `volume`.

Run:

```sh
node scripts/test-market-source-comparison.mjs
node scripts/compare-market-source-snapshots.mjs path/to/source-a.json path/to/source-b.json
```

The comparator is deliberately offline and does not download data. It requires two distinct source IDs and the same snapshot date, rejects adjusted/raw mixing, duplicate instrument-session keys and invalid OHLCV, then reports matched bars, instrument coverage, missing bars and per-field differences. A missing bar is a coverage discrepancy, not an inferred zero-price observation.

DataCedar's public documentation describes the free Explorer tier as one year of daily history and seven days of minute history, with a free key, 3 symbols per request and 1 request/second. Its EGX coverage note says historical start dates vary by symbol and that minute capture is not backfilled. Those are provider-published claims, not our measured coverage. Record the returned `sid`, currency, timezone, adjustment, pagination, timestamps and response metadata for every test; use server-side secrets for API keys and never commit keys or sample credentials. See https://datacedar.com/docs and https://datacedar.com/markets/egx.


## 9. Corporate-action and event evidence admission
The normalized corporate-event contract is enforced by `scripts/validate-corporate-event.mjs` and its fixtures in `scripts/test-corporate-event-validator.mjs`. It preserves a staged lifecycle (`discovered` → `source_verified` → `extracted` → `instrument_mapped` → `reviewed` → `admitted`, with `disputed` and `rejected` terminal review outcomes).

An admitted event requires primary EGX/FRA/MCDR/issuer evidence, a source document hash, canonical instrument identity and reviewer/time. News discovery cannot directly admit an event. For capital increases, regulatory approval, subscription opening/closing, allocation, capital registration and new-share listing remain separate milestones; each incomplete step produces an explicit warning rather than being inferred. Price adjustments remain disabled unless an evidence hash, adjustment factor and effective date are all present.

Run `node scripts/test-corporate-event-validator.mjs` to exercise the lifecycle gates. This validates the event contract; it does not yet collect or verify live event documents.


## 10. Credential- and rights-gated DataCedar adapter
The documented DataCedar v3 contract supports exchange-qualified IDs, a batch bars endpoint, daily raw adjustment, cursor pagination, response metadata, a three-symbol batch and a one-request-per-second Explorer limit. The provider describes its bars as historical research data, not an official exchange feed; daily and minute series may differ and intraday coverage may omit auction executions. See https://datacedar.com/docs and https://datacedar.com/markets/egx.

A scaffold is implemented in `scripts/datacedar-client.mjs`. It requires `DATACEDAR_KEY`, `DATACEDAR_TERMS_REVIEWED=true` and `DATACEDAR_INTERNAL_RESEARCH_ONLY=true`; batches at most three exchange-qualified symbols; hard-limits each run to nine symbols and 90 calendar days; requests daily raw bars; follows cursors; observes the free-tier request limit; retries 429 responses; preserves each raw response body with a SHA-256 checksum plus provider metadata; and writes only to a new path.

Run fixture tests with `node scripts/test-datacedar-client.mjs`. CI uses mocked fetch responses and a fixture-only key, not the live API. Do not set the rights approval flag until actual storage, derived-data and display permissions have been reviewed and recorded. No live request has been made. The free tier's one-year daily window cannot backfill the platform's older 2019–2026 history gap.


## 11. DataCedar terms restriction — material correction
The provider's Terms of Service were reviewed (last updated 2026-12-23). They grant a limited right to query and use data for internal research, analysis, model development and backtesting, and permit retention of reasonable query results and derived analytics for those purposes. They prohibit systematically acquiring, mirroring, reconstructing or maintaining a substitute for a substantial portion of the archive, and prohibit publishing or redistributing raw or substantially similar data. Normal cursor pagination over a bounded research query is permitted; archive-replication automation is not. The plan is query access, not bulk/offline/database-replication delivery.

Accordingly, DataCedar is **not an ingestion source for the EGX Intelligence platform**, not a customer-display feed, and not a route to rebuild the 2019–2026 history. The adapter is capped at nine symbols and 90 days per run, requires explicit internal-research-only acknowledgements, and must not be used to aggregate repeated runs into archive-scale coverage. Its output is for bounded internal research only. See https://datacedar.com/terms.


## 12. Additional unofficial EGX MCP candidate
The EGX MCP provider describes a free delayed-data service with stock quotes, indices, corporate actions and stored company data. Its own terms state that it is unofficial, that the EGX has not authorized redistribution, and prohibit bulk copying or resale; it also applies per-account and global request limits. Therefore it is recorded only as a bounded research/discovery candidate, not as a platform feed, authoritative source or substitute for licensed exchange data. See https://egx-mcp.essawy.workers.dev/data and https://egx-mcp.essawy.workers.dev/terms.
