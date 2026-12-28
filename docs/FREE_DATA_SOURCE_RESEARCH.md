# EGX Intelligence — Free Data Source Research

This research is reflected in the acquisition plan and source registry. **Budget: EGP 0.** No paid service, paid API call, subscription, or purchase is authorized.

See [the acquisition plan](DATA_SOURCE_ACQUISITION_PLAN.md#10-free-only-source-research-2026-12-27) for the source-by-source findings, licence restrictions, and engineering path.

## Current conclusion

- EGX0 offers free CSV downloads but its published terms restrict use to personal purposes and prohibit automated scraping and republication. Do not ingest it into the platform.
- EGXAPI advertises a free full-history API, but its legal page labels its terms a design draft with placeholder wording. It is quarantined until real terms, source provenance, and data rights exist.
- TradeGlob and egxpy are open-source software projects; their code licences do not grant rights to the upstream market data.
- Yahoo Finance help says its information must not be redistributed. Unofficial wrappers are not an approved platform feed.
- Official EGX issuer disclosures and CBE historical macro series remain useful primary evidence, but they do not replace a validated full-universe OHLCV feed.
- DataCedar's free tier is optional for future review only; it requires an API key and its free window is limited. No account or integration has been created.

**Fallback:** keep the existing legacy data unchanged whenever a free source does not meet both legal-use and data-quality gates. No production source is changed by this research.
