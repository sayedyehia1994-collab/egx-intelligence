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

1. The previously recorded figure of 269 for the English directory was not reproducible in the current page snapshot. The current page reports 268 and labels the directory "All Listed Securities". Treat 269 as superseded, not as a canonical equity count.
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

## Engineering decisions

- Keep the EGX source permission gate closed for automated collect/store/process/display until authoritative permission evidence covers each intended use.
- Treat the public EGX pages as manually reviewed discovery evidence only under the existing source policy.
- Model the instrument universe with stable identifiers and effective-dated identity; do not hard-code 227, 268, or 319 as a permanent universe size.
- Maintain separate universes for main-market equities, SME equities, OTC instruments, debt securities, and other instrument types.
- Record observation timestamp, page URL, page label, locale, segment, reported count, and source evidence for every snapshot.
- Do not publish a refreshed instrument master as complete until all directory rows are reconciled and duplicate/ambiguous ISINs are resolved.

## Explicit non-claims

This audit does not claim that all 227 main-market stocks or all SME/OTC instruments have been ingested; that every public page row has been captured; that EGX or EGID authorizes automated ingestion for this platform; or that a free, production-grade daily price feed exists. No live adapter or collector is implemented by this document.
