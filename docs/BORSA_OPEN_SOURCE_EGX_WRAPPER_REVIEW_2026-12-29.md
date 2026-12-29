# borsa open-source EGX wrapper assessment — 2026-12-29

## Decision

Do not integrate `7ashraf/borsa` as an OHLCV history source for the EGX Intelligence technical engine. It is an MIT-licensed software wrapper around third-party quote providers, not a market-data publisher or a source of historical bar entitlements.

## What was inspected

Repository: https://github.com/7ashraf/borsa

Inspected the public repository README, MIT LICENSE, `.env.example`, provider adapters for Alpha Vantage, Finnhub and Yahoo Finance, stock service, and disclaimer.

The README describes current quote, batch quote and symbol-catalog endpoints. The provider code confirms:
- Alpha Vantage calls the `GLOBAL_QUOTE` endpoint.
- Finnhub calls `/quote`; its adapter explicitly has no volume value.
- Yahoo/yfinance is optional, unofficial and disabled by default; the implementation downloads only a one-month window to compute a current quote.
- No historical OHLCV API contract is implemented in the reviewed provider adapters.

## Rights and credential boundary

The MIT license applies to the wrapper software, not to Alpha Vantage, Finnhub or Yahoo market data. The repository itself says operators must supply their own provider keys and comply with each provider's terms and rate limits. No project credentials were supplied and no live provider calls were made.

Yahoo/yfinance access is unofficial and is expressly disabled by default in the wrapper's configuration. It must not be treated as a licensed public market-data feed.

## Engineering consequence

1. Do not connect borsa to the historical technical engine as an OHLCV source.
2. Do not interpret the MIT software license as permission to store, display or redistribute underlying provider data.
3. A future quote-only diagnostic could be evaluated separately after reviewing each provider's current terms and supplying project-owned credentials. That would not satisfy the historical technical-engine requirement.
4. Keep the existing source-aware rights gates unchanged.

## Other public leads

- EGX.news advertises historical daily CSV and intraday datasets, but its published catalog lists paid prices for full historical data; it is not a free-source replacement.
- EGX0.com provides CSV downloads but states personal-use limits. The existing registry correctly excludes automated collection and redistribution.
- DataCedar has an API but its free history window and symbol coverage are insufficient for the full-universe archive; the separate coverage review records that assessment.

## Sources

- borsa repository: https://github.com/7ashraf/borsa
- borsa README: https://github.com/7ashraf/borsa/blob/main/README.md
- borsa license: https://github.com/7ashraf/borsa/blob/main/LICENSE
- borsa configuration: https://github.com/7ashraf/borsa/blob/main/.env.example
- Alpha Vantage terms: https://www.alphavantage.co/terms_of_service/
- Finnhub terms: https://finnhub.io/terms
- Yahoo terms: https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html
- EGX.news data catalog: https://www.egx.news/en/our-data
- EGX0 data page: https://www.egx0.com/data

This assessment is not a data-quality certification, does not grant rights, and does not authorize integration or public display.
