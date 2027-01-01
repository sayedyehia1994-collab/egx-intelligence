# Personal EGX price-data workflow

**Decision date:** 2027-01-01  
**Scope:** private, local research by the project owner. No public price display, user downloads, data API, or redistribution is part of this workflow.

## Operating decision

Do not block the personal research workflow on obtaining a commercial redistribution licence. Use sources that expressly provide personal access, respect their stated limits, and distinguish manual downloads from automated collection.

This does not mean every source can be scraped or queried automatically. The source's own terms still govern the access method.

## Immediate usable route: EGX0 manual CSV export

EGX0's download page explicitly offers free CSV downloads for personal use, including:
- a ready-made snapshot for all active EGX stocks;
- individual-symbol historical OHLCV CSV files;
- individual-symbol dividend CSV files;
- EGX 30, EGX 33 Shariah, sector, dividend-calendar and Egypt macro CSV files.

The page states a limit of 100 downloads per hour for personal use. Its Terms of Use, last updated 2026-12-19, explicitly say:
- personal use is allowed;
- automated scraping/programmatic extraction is not allowed;
- do not overload the server or bypass limits;
- do not republish its data files.

Therefore the supported route for this project is:
1. The owner manually downloads the needed CSV file(s) from the EGX0 download page.
2. The owner imports the downloaded files into the existing local/private CSV importer in Technical Research (PR #243).
3. The importer validates schema, symbol, dates, OHLC relations, volume, duplicates, currency and adjustment basis.
4. Accepted rows are kept in the owner's local browser storage only, with source/provenance and file digest.
5. The project uses the local dataset for personal charting and research; it does not send the data to a server or publish raw price files.

Links:
- Download page: https://egx0.com/data
- Terms: https://egx0.com/terms
- Methodology: https://egx0.com/methodology

## Data quality warnings

EGX0 states that closing prices arrive after the session, are not live, and may be delayed, incomplete or wrong. It says the prices are sourced from a commercial market-data provider and adjusted prices account for splits and cash dividends where recorded. It also warns that missing bonus/right-issue records can create false price moves, illiquid shares may show stale last prices, and published reports may not be rewritten after provider corrections.

Consequently:
- preserve whether the imported series is raw or adjusted; never mix bases;
- preserve the source's session/as-of date;
- mark stale prices and missing sessions; do not fill them with zero;
- treat corporate-action gaps and suspicious returns as quarantined until independently checked;
- do not describe the EGX0 data as official EGX data or real-time quotes.

## Personal data pipeline status

- Local CSV intake: implemented in PR #243, subject to its review and merge status.
- Manual source acquisition: available through the EGX0 download page under its personal-use terms.
- Automated EGX0 downloader: explicitly out of scope because the source terms prohibit scraping.
- Local persistence: IndexedDB path exists in PR #243; actual browser IndexedDB integration still needs a real-browser smoke test.
- All-stock daily historical coverage: not proven by the all-active-stocks snapshot; historical OHLCV must be acquired per symbol and coverage reported honestly.
- Secondary source: DataCedar's EGX directory reports 261 listings and symbol-specific daily history, but free API limits and project-use rights/coverage need separate verification. Do not infer full history or complete coverage from the directory count.

## Acceptance for the first personal dataset

For every imported symbol, record:
- ticker and canonical identity if known;
- source name and download date;
- data session start/end and row count;
- raw/adjusted basis and currency;
- first/last session and missing-session ranges;
- duplicate, invalid OHLCV and suspicious corporate-action flags;
- SHA-256 of the original downloaded file.

A dataset is usable for research only after these checks pass. It remains a local personal research dataset, not a verified complete EGX market feed.
