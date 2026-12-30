# EGX official public pages — publication and index-rights review

**Reviewed:** 2026-12-30  
**Project decision:** Official pages are admitted as manual evidence references only. No automated collection, durable storage, processing, public display or redistribution permission is inferred.

## Observed public capabilities

The Egyptian Exchange beta website currently exposes public pages for:
- Listed securities and issuer identifiers (Reuters code and ISIN).
- Market summary and market-watch values.
- Index values, constituents, methodology and historical index observations.
- Issuer disclosures, listing decisions and market notices.

The public listed-stocks page displayed 268 securities during this review. This is a page observation, not a certified full-universe count, a complete historical universe, or evidence of OHLCV coverage for all instruments.

The index since-inception pages display daily index OHLC/change observations and an export interface. This establishes that public index-history presentation exists; it does not establish a machine-readable production API, automated access entitlement, or a right to store/process/republish the observations.

## Rights language found on EGX pages

The EGX index-license page states that all current and future indices calculated and published by EGX are registered trademarks of EGX. It further states that an index may not be used to issue derivatives or other financial instruments without a special license from EGX.

This is a specific index/trademark and derivative-product restriction. It must not be overstated as a blanket prohibition on every descriptive reference to index values. Conversely, public visibility of index values, constituents, prices or CSV/Excel export controls is not a grant of automated collection, durable storage, processing, public display, redistribution, or derivative-product rights.

The public site footer states that all rights are reserved by the Egyptian Exchange. No general open-data, public-domain, or reuse license was located during this review.

## Admission decision

The source remains `official_primary_manual_evidence_candidate`. It may be consulted manually to verify issuer identity, public disclosures, official notices, published methodologies and observed index facts. The project does not automate access to the website or use undocumented endpoints.

All five project permission keys remain denied:
- `collect`: denied
- `store`: denied
- `process`: denied
- `display`: denied
- `redistribute`: denied

No source approval record is created by this review. A separate written authorization or explicit reusable-data license must define the datasets, uses, retention, attribution, rate limits, derived analytics and redistribution scope before any key is changed.

The index license statement is retained as a separate restriction: EGX index values or marks must not be used to issue derivatives or other financial instruments without the special EGX license described by EGX.

## Evidence URLs

- Listed securities: https://beta.egx.com.eg/en/listed/stocks
- Market summary: https://beta.egx.com.eg/en/market
- Index constituents: https://beta.egx.com.eg/en/market/indices/constituents?index=CASE30
- Index daily history: https://beta.egx.com.eg/en/market/indices/since-inception?index=EGX30_TR
- Index license: https://beta.egx.com.eg/en/market/indices/license?index=CASE30
- Index overview and methodology: https://beta.egx.com.eg/en/market/indices/overview?index=CASE30
- EGX homepage: https://beta.egx.com.eg/en

## Explicit non-findings

- No public production API contract was found.
- No automated collection permission was found.
- No full-universe equity OHLCV archive was verified.
- No general data reuse or redistribution license was found.
- No approval is inferred from a page being publicly readable or offering an export control.
- No contact or license request was sent on behalf of the project.

## Publication boundary: research documents as well as data files

The Pages artifact boundary classifies both `data/` and `docs/`. Source-derived research reports, financial-sample reviews, event reconciliations and historical market analyses are withheld unless every required source/use key is approved and backed by retained approval bytes whose SHA-256 is re-verified at build time. This includes the generated `docs/research/` bundle and individually registered empirical reports.

Methodology, architecture, data contracts, source-rights policy and operational-governance documents remain on an explicit safe-document allowlist. Any new or unclassified document under `docs/`, just like any unclassified data file, blocks artifact preparation. Symlinks under either tree also block publication. The repository itself is unchanged by this build-time filtering; only the temporary Pages artifact workspace is pruned.

The publication status records withheld document paths and their denied source/use decisions. A missing approval or a forged/mismatched approval digest blocks preparation before any file is removed.

## Minimal Pages runtime artifact

The Pages workflow no longer uploads the repository root. A dedicated builder re-runs the source-permission publication preparation, then copies only `index.html`, `assets/` and the post-filtered `data/` tree into `.pages-artifact/`. It rejects symlinks, unsafe withheld paths, missing publication status, unclassified data/documents, and any withheld dataset that remains in the staged output. Repository docs, scripts, tests, contracts, workflows and README are excluded by construction.
