# DataCedar bounded private research query

**Status:** adapter implementation + mocked tests only; provider access remains disabled by the source-permission registry.  
**Scope:** one canonical EGX equity, daily raw OHLCV, at most one year, returned in process memory for private internal research.  
**Not a production feed:** this does not connect to the scheduled refresh runner, the public Pages application, the archive handoff, or any public display.

## Why this is bounded

DataCedar's published Terms of Service (updated 23-Dec-2026) grant a limited right to query and use data for internal research, analysis, model development, backtesting and trading, and permit retention of reasonable query results and derived analytics. They prohibit systematically acquiring, mirroring, reconstructing or maintaining a substitute for a substantial portion of the provider archive, and prohibit publishing, redistributing or providing third-party access to raw or substantially similar data. Normal cursor pagination is allowed for a bounded research query, but repeated pagination or automation whose practical effect is archive replication is not.

The free Explorer plan documents one year of daily bars, seven days of minute bars, one request per second, and up to three symbols per request. The EGX market page lists 261 symbol pages but says the first date varies by symbol and not every listing has a complete recent daily series. A symbol listing is not proof of usable bar coverage.

**Coverage recheck (31-Dec-2026):** the live EGX market page currently reports 5 of 261 listings with enough recent daily prices for a full page (the previous repository observation was 3 of 261). This is a provider-reported coverage snapshot, not a verified per-session coverage audit or an entitlement to query/archive all listings. The official EGX listed-stocks page currently renders a separate live directory count of 269; these counts have different definitions and must not be compared as if they were the same universe.

## Implemented guardrails

`scripts/datacedar-internal-research.mjs` provides a separate local research function with these hard limits:

- one exchange-qualified `egx:<symbol-id>` per request;
- requires a populated bitemporal EGX identity ledger whose retained official source bytes are re-hashed before the query; the same identity record must cover the complete requested window;
- requires the provider SID and every response row symbol to match that verified ticker-to-ISIN mapping; it does not assume a provider SID is itself the canonical ISIN;
- daily timeframe only;
- raw/unadjusted bars only;
- a maximum 365-day date difference and 260 returned rows;
- one HTTP request per invocation; no batch requests, retries or cursor pagination;
- exact response SID and ticker, EGX exchange, EGP currency and `Africa/Cairo` timezone checks;
- strict OHLCV, chronology, duplicate-session, requested-range and future-timestamp checks;
- API key is read from `DATACEDAR_API_KEY` or passed at runtime, sent only in the request header, and never written to logs or files;
- no raw payload persistence, no repository archive write, no public application display and no redistribution.

The function returns a bounded result in memory. It does not declare full session coverage, official-feed status, source independence or price accuracy. Empty or sparse results remain sparse; no missing bars are fabricated.

## Permission gate remains closed

The current `data/reference/source-permissions.json` keeps DataCedar `collect` and `process` denied, `store` denied, and `display` / `redistribute` prohibited. Therefore the adapter refuses to make a provider request with the current registry. It also re-verifies the retained original bytes behind the official EGX identity ledger and the retained evidence for any future source-permission approval before checking the individual permission keys.

No API key was requested, created or used. No provider HTTP request was made. CI uses mocked responses only. This code is preparatory and does not itself grant permission or enable ingestion.

## Explicit non-goals

- no full-universe sweep or automatic enumeration of the 261 listings;
- no minute-bar collection;
- no pagination loop or historical archive replication;
- no raw-data commit, public Pages publication, customer display or redistribution;
- no scheduled invocation, archive admission, field-selector scoring or source promotion;
- no paid plan, purchase, add-on or spend.

## Reproduction

Run the deterministic mocked test:

```sh
node scripts/test-datacedar-internal-research.mjs
```

A real query is intentionally unavailable until the owner separately supplies a key and the repository contains auditable, scope-limited permission approval for the exact internal-research uses. No credentials or approval are inferred from the existence of this adapter.

## Provider references

- EGX coverage and free-plan window: https://datacedar.com/markets/egx
- API documentation, symbol identity, bar schema and rate limits: https://datacedar.com/docs
- Terms of Service, internal research and archive/redistribution restrictions: https://datacedar.com/terms
