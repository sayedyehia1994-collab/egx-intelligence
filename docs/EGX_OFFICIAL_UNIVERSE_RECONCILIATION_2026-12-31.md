# EGX official universe reconciliation — 2026-12-31

**Status:** dated public-page observation only. This is not a reconciled production instrument master and grants no automated-ingestion permission.

## Observed official counts

The EGX public beta pages distinguish listed securities from stock-only counts. The current snapshot must not be represented as 268 listed equities.

| EGX page / segment | Reported count | Correct interpretation |
|---|---:|---|
| All Listed Securities directory | 268 | Directory heading says "All Listed Securities"; it is not a stock-only count. |
| Listed market totals | 268 | Total listed securities in the market-totals table. |
| Listed stocks | 227 | Main-market listed equity stocks. |
| Listed T-bonds / bills / sukuk | 41 | Debt securities included in the 268 listed total. |
| SME market stocks | 13 | Separate SME-market equity segment, not part of the 227 main-market stock count. |
| OTC | 38 | Separate OTC segment; not part of the listed main-market total. |
| Market total across listed + SME + OTC | 319 | Aggregate count shown by the totals table (268 + 13 + 38). |

Evidence:
- Listed securities directory: https://beta.egx.com.eg/en/listed/stocks
- Market totals and segment breakdown: https://beta.egx.com.eg/en/market/market-watch/totals
- Live market watch fields: https://beta.egx.com.eg/en/market?annTab=members
- EGX home page: https://beta.egx.com.eg/en

## Reconciliation findings

1. The directory counter is locale/page-snapshot inconsistent: the English Listed Stocks page was observed showing 269, while the Arabic equivalent showed 268; the market-totals table independently reports 268 listed securities. Therefore neither directory counter is a canonical stock count. Retain the discrepancy as an unresolved page/UI reconciliation item; use the market-totals breakdown (227 stocks + 41 debt securities) only as a dated aggregate cross-check, not as a row-level master.
2. The listed total of 268 is reconciled by the market-totals page into 227 stocks plus 41 debt securities.
3. SME stocks (13) and OTC instruments (38) are shown as separate segments. A platform claiming "all EGX stocks" must define whether it includes main market only, SME, and/or OTC; do not silently combine them.
4. The aggregate 319 is a page-level segment total, not a count of listed equities.
5. A directory page's counter is not a substitute for row-level reconciliation. Each instrument must be identified by ISIN, Reuters code, issuer, security type, segment, status, and effective dates. Multiple share classes and changes in listing status must remain distinct.
6. The market-watch page exposes fields such as Reuters code, name, ISIN, last price, percentage change, volume, value, and trades in its public page output. Public visibility does not establish permission for automated collection, storage, processing, display in another product, or redistribution.

## Data-provider route assessment

EGID describes itself as an EGX-owned subsidiary and states that it provides EGX market-data feeds, including real-time and 15-minute delayed services, historical prices, and fundamental information. Its public market-data page describes tailored services, but does not establish a free public API or a free grant for this platform's intended use.

- EGID market-data information: https://egidegypt.com/market-data.html
- EGID company information: https://www.egidegypt.com/

**Decision under the project's no-paid-data constraint:** EGID is the clearest official/licensed-provider route to investigate if the constraint ever changes, but it is not admitted as a free source on the evidence currently published. Do not build a connector or assume credentials, pricing, or rights.

## Additional free-source screening — 2026-12-31

The following candidates were checked after the initial EGX/EGID review. "Free to start" is not equivalent to a right to automate collection, retain a market-wide replica, or publish data to third parties.

### DataCedar — bounded internal-research candidate, not a production feed approval

- Its EGX directory advertises 261 symbol pages, daily history where recorded, and an Explorer/free-key window of one year of available daily bars and seven days of minute bars. Per-symbol history and minute coverage vary; the directory count does not establish complete coverage. See https://datacedar.com/markets/egx.
- Its Terms (updated 2026-12-23) grant a limited right, subject to plan, for internal research, analysis, model development, backtesting and trading, and allow reasonable query results and derived analytics.
- The same Terms expressly exclude bulk/offline/archive replication unless separately agreed, prohibit systematically mirroring or reconstructing a substantial portion of the archive, and prohibit publishing or redistributing raw or substantially similar data or giving third parties access. See https://datacedar.com/terms.
- **Decision:** do not use it as a bulk daily universe downloader, permanent mirror, public static-site feed, or raw-data redistribution source. It may be evaluated separately for bounded, on-demand, single-user internal research queries only after confirming the account plan and exact workflow remain within the Terms. No adapter or credentials are added by this audit.

### EGXAPI — not admitted; legal terms are explicitly placeholder text

- Its pricing page claims a free REST/WebSocket API, real-time quotes/trades/bars for every EGX listing and full historical bars: https://egxapi.com/pricing/.
- Its Legal page labels the Terms of Service a "Design draft" and says the body is placeholder text to be replaced by counsel. The page also lists an API License & Developer Agreement, but the visible legal content does not establish a completed grant of market-data rights: https://egxapi.com/legal/.
- **Decision:** do not connect or rely on this source until a completed, enforceable API/data licence identifies the data origin and expressly permits the intended collection, storage, processing, private/public display and redistribution. Marketing claims alone are insufficient.

### EGX0 — public CSV availability is personal-use only

- Its download page offers free CSV files for individual stocks and an "All EGX stocks" file: https://www.egx0.com/data.
- Its Terms (updated 2026-12-19) say the data is for personal purposes and expressly prohibit automated scraping and republication of its data files: https://www.egx0.com/terms.
- **Decision:** manual personal viewing may be available under its terms, but automated ingestion, scheduled downloads and republishing are not admitted.

### EGX MCP — explicitly excludes bulk copying and redistribution

- Its Terms say the data is delayed and unofficial, that EGX has not given permission to redistribute it, and prohibit bulk copying or resale: https://egx-mcp.essawy.workers.dev/terms.
- **Decision:** not an upstream source for this platform's ingestion or publication pipeline.

### Result of this screening

No newly reviewed candidate is approved for a full-universe automated public data feed under the project's no-paid-data and rights requirements. DataCedar is the only candidate worth a separate bounded private-research feasibility test, but its archive-replication and redistribution restrictions prevent treating its free tier as a general-purpose market-data backend. The existing source-permission gate remains closed; no source permissions are changed by this document.


### Official EGX disclosures and financial statements — discovery route

- The current EGX beta home page exposes separate **Disclosures**, **Listing Members**, and **Financial Statements** sections and displays dated recent company items with ISINs, issuer names, timestamps, and filing titles. Example observed entries include a stock-rights issue, board decisions, and issuer releases: https://beta.egx.com.eg/en.
- The dedicated English media-center route identifies filter categories for **All Updates**, **Disclosures**, **Financials**, and **Listing Members**, plus search by news text or security code: https://beta.egx.com.eg/en/media-center?tab=financials.
- The Arabic media-center route exposes corresponding categories for trading, disclosures, financial statements, listing, and members: https://beta.egx.com.eg/ar/media-center?tab=disclosures.
- The page content is dynamically loaded; a page-shell observation or search-engine snapshot is not proof that all historical records or attachment bytes are accessible, complete, stable, or licensed for automated reuse.
- **Engineering decision:** treat these official EGX routes as the preferred primary-source discovery and manual verification surfaces for issuer events and financial-statement documents. A future capture workflow must retain each original EGX URL, issuer/security identifier, category, publication timestamp, attachment bytes/hash, retrieval timestamp, and evidence classification. Do not implement bulk scraping, infer undocumented endpoints, or republish source documents until EGX terms/permission for the exact automated collection, storage, processing, and display uses are established.


### Official EGX periodical reports — monthly cross-sectional market snapshot

- The EGX beta site exposes monthly reports as public PDF documents issued by the EGX Information Center. Two directly observed examples are September 2026 (reporting period 01/09/2026–30/09/2026; issued 30/09/2026) and October 2026 (01/10/2026–31/10/2026; issued 29/10/2026):
  - September 2026: https://beta.egx.com.eg/api/periodicals/reports/55539/file/en
  - October 2026: https://beta.egx.com.eg/api/periodicals/reports/55819/file/en
- The reports contain market-index summaries, market capitalization, trading aggregates, daily aggregate-value charts, corporate actions, and annexes. The stock-market-data annex contains a ranked cross-section with close price, percentage change, monthly max/min, 52-week max/min, value and volume traded, number of trades, listed shares, market capitalization, paid capital, trailing P/E, sector P/E, dividend yield, net profit and its reporting date, and coupon fields.
- The September report's stock table is split across pages/ranges (including ranks 1–213 and a separate section for main-market companies with more than one ISIN). This is useful evidence that issuer and instrument identity cannot be collapsed to one ticker per company; the report distinguishes currency/share lines for some issuers.
- **Coverage and cadence limitation:** these are monthly reports and cross-sectional summaries, not a substitute for per-session OHLCV history or a daily all-instrument price feed. Some extracted table columns are visibly truncated at page edges, so any future parser must verify against the original PDF page images and preserve blanks/units/currency rather than trusting text extraction alone.
- **Engineering decision:** admit these official reports to a *manual, dated research-evidence catalogue* and use them as an independent monthly reconciliation/quality-control reference when available. They may support validation of issuer-level market statistics and selected valuation snapshots, but must not be represented as a daily feed. No automated downloader or public redistribution is approved by this observation; obtain/verify the applicable EGX terms and rights before scheduled capture, long-term republication, or use in a public product.


### FoudaLens — useful secondary reconciliation surface, not an admitted upstream feed

- FoudaLens publishes a December 2026 EGX monthly report marked "Free Data, Open for Citation", last updated 30/12/2026 at 5 PM Cairo. Its stated coverage is **223 liquid stocks**, not the full exchange universe. It publishes top gainers/losers, turnover rankings, and a monthly summary; its methodology says turnover is based on official EGX-published traded value for each session, while the liquidity screen excludes OTC-board and USD-quoted stocks. See https://foudalens.com/en/reports/egx-december-2026.
- The report provides a citation template for journalists/bloggers. FoudaLens Terms prohibit excessive automated collection/scraping and reselling its data; the terms say data sharing is permitted with attribution. This is not a grant for bulk automated extraction, mirroring its dataset, or republishing its full market data. See https://foudalens.com/en/terms.
- FoudaLens' About page states that SIA House signed an agreement with EGID for EGX market data. This is a statement by the platform, not a copy of the agreement and not a sublicence to this project. Its own service description distinguishes real-time Premium prices from 15-minute delayed prices on other plans. See https://foudalens.com/en/about.
- **Decision:** retain FoudaLens as a secondary, attributed monthly cross-check for liquid-stock summaries and as a possible partnership/contact lead for a separately negotiated data-access route. Do not scrape, bulk-download, use its website as an upstream price adapter, or treat its EGID agreement as transferable rights. Any future direct integration requires written permission/licence from the relevant rights holder covering this project's exact collection, storage, processing, display and redistribution uses.


### EGXAPI re-check — 2026-12-31

- The current EGXAPI home and pricing pages advertise a free API, real-time quotes/trades/bars for every EGX listing, full historical bars, REST and WebSocket access, and a 3,000 requests/minute rate limit. These are vendor claims, not independently verified service coverage or data rights: https://www.egxapi.com/ and https://www.egxapi.com/pricing/.
- The linked Legal & Compliance page currently labels its Terms of Service (version 1.0, effective 2026-06-06) as a **design draft** and explicitly says the body copy is placeholder text pending counsel wording. The page lists an "API License & Developer Agreement" and "Data Processing Agreement" but the visible legal page does not provide completed operative text for those agreements: https://www.egxapi.com/legal/.
- The developer docs describe account creation, API-key authentication, REST endpoints, SDKs and paper/live environments, but documentation for an endpoint or an API key is not a data licence: https://www.egxapi.com/docs/.
- **Decision unchanged:** EGXAPI is the strongest apparent no-cost technical lead found in this screening, but it remains *not admitted* as a source. Do not create an account, request/use credentials, call its API, connect an adapter, or store/display its market data until an operative signed/accepted API and data licence is available and explicitly grants this project's intended collection, storage, processing, display and redistribution uses, including any public static-site use. Re-check actual universe coverage, symbol identity, session completeness, timestamps, corporate actions, historical depth and service reliability only after rights are established.

## Engineering decisions

- Keep the EGX source permission gate closed for automated collect/store/process/display until authoritative permission evidence covers each intended use.
- Treat the public EGX pages as manually reviewed discovery evidence only under the existing source policy.
- Model the instrument universe with stable identifiers and effective-dated identity; do not hard-code 227, 268, or 319 as a permanent universe size.
- Maintain separate universes for main-market equities, SME equities, OTC instruments, debt securities, and other instrument types.
- Record observation timestamp, page URL, page label, locale, segment, reported count, and source evidence for every snapshot.
- Do not publish a refreshed instrument master as complete until all directory rows are reconciled and duplicate/ambiguous ISINs are resolved.

## Explicit non-claims

This audit does not claim that all 227 main-market stocks or all SME/OTC instruments have been ingested; that every public page row has been captured; that EGX or EGID authorizes automated ingestion for this platform; or that a free, production-grade daily price feed exists. No live adapter or collector is implemented by this document.


### Same-day bilingual directory counter discrepancy — 2026-12-31 re-check

A fresh same-day public-page search observation found a material inconsistency that must remain explicit:

| Official EGX surface | Observed counter | Meaning / limitation |
|---|---:|---|
| English `/en/listed/stocks` | 269 | Page labels the directory "All Listed Securities" while the section heading says "Listed Stocks Information"; counter must not be interpreted as 269 equities. |
| Arabic `/ar/listed/stocks` | 268 | Arabic equivalent displays 268 under the listed-stocks page. |
| English Market Totals | 268 | Listed total, separately broken down into 227 stocks and 41 T-bonds/bills/sukuk. |
| SME Market | 13 | Separate SME stock segment. |
| OTC | 38 | Separate OTC segment. |
| Market total across listed + SME + OTC | 319 | Aggregate segment total, not a listed-equity count. |

Evidence observed on 2026-12-31:
- English directory: https://beta.egx.com.eg/en/listed/stocks
- Arabic directory: https://beta.egx.com.eg/ar/listed/stocks
- Market totals: https://beta.egx.com.eg/en/market/market-watch/totals

**Interpretation:** the earlier note treating 269 as superseded was too strong. The English/Arabic page counters differ in the current search-indexed observations, while the market-totals table consistently provides the 268 = 227 + 41 decomposition. This may reflect page rendering, locale-specific data timing, or a directory counter defect; available evidence does not establish which. Do not silently choose 268 or 269 as a row-level universe size. Reconcile the actual rows by ISIN, Reuters code, asset class, segment and listing status before admitting any expected universe.

The web observations are discovery evidence only. No page rows were bulk-collected, no undocumented endpoint was called, and no automated collector or permission was created by this re-check.


### Homepage session-activity counts are not universe counts — 2026-12-31

The EGX homepage Market Summary currently labels segment figures as "Companies" alongside session traded values. Its observed snapshot showed 227 main-market companies, 42 T-bonds/bills/sukuk, 13 SME companies and 13 OTC companies. These figures are activity/session-summary context and must not replace the listed-universe counts from the Market Totals table. In particular, the homepage's OTC figure of 13 is not evidence that the OTC universe has only 13 instruments; the Market Totals table separately reports 38 OTC instruments.

Evidence: https://beta.egx.com.eg/en

**Control:** every count used by the universe audit must carry a count type (directory rows, listed securities, listed stocks, session-active companies, or traded instruments), segment, locale, observation time and source URL. Counts with different semantics must never be reconciled by arithmetic or substituted for one another.
