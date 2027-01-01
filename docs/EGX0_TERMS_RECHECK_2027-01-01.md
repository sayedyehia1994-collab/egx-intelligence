# EGX0 EOD terms recheck — 2027-01-01

## Purpose

Recheck the public CSV download interface and the current published terms before considering EGX0 for the private EGX Intelligence EOD workflow.

## Current public data interface

The public download page advertises:
- Per-symbol price history CSV with open, high, low, close and volume.
- Per-symbol dividend CSV.
- Ready-made CSV files for all active stocks, EGX 30, EGX 33 Shariah, sectors and a dividend calendar.
- A stated personal-use allowance of up to 100 downloads per hour.

Evidence: https://egx0.com/data

## Controlling published terms

The English terms page states:
- Prices are closing prices delivered after the session, not live quotes.
- Use is limited to personal purposes.
- Automated scraping/access using programs is prohibited; the operator may block automated access.
- Republishing the site's data files is prohibited.

The Arabic terms state the same restrictions. Terms page reports last update 2026-12-19.

Evidence: https://egx0.com/terms

## Decision

EGX0 is technically relevant as a manual personal reference and potential visual cross-check for EOD values, but it is **not eligible for automated collection** by EGX Intelligence under its published terms. The personal-use download allowance does not override the explicit no-automation clause, and the ready-made all-stocks CSV does not grant an ingestion or archive licence.

Keep the source blocked for collect, store, process and redistribution. Do not automate browser downloads, call undocumented endpoints, reverse engineer the client, or attempt to evade access controls/rate limits. Manual use outside the platform may remain subject to the site's personal-use terms; do not ingest downloaded files into the platform without a separate permission basis.

## Evidence limitations

- The public page advertises OHLCV history but does not identify the upstream market-data provider in the download-page text.
- The public download page does not establish a complete historical depth or guaranteed symbol-by-symbol continuity.
- No files were downloaded, no endpoints were called, and no contact was made.

## Operational conclusion

This recheck strengthens the existing exclusion; it does not create a new permitted source or change the source-permission registry.
