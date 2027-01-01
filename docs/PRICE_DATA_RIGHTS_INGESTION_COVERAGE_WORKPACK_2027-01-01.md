# EGX price-data rights, ingestion and coverage work pack

**Review date:** 2027-01-01  
**Status:** research / request preparation only. No source permission is granted by this document.  
**Owner boundary:** no paid plan, purchase, subscription, provider credential, external request, production ingestion, publication, or merge to main is authorized by this work.

## Executive decision

Keep every price source closed until its exact project uses are supported by retained written evidence. Prepare rights, ingestion and coverage work in parallel, but enforce this order at runtime:

1. rights evidence for the exact source and use;
2. provider-specific adapter and bounded collection test;
3. normalized-batch admission and point-in-time identity checks;
4. per-instrument/session coverage reconciliation;
5. separate approval for any public display or redistribution.

An adapter success is not data admission. A coverage pass is not a licence. A public webpage is not an automated collection or republication grant.

## Current evidence review

### 1. Egyptian Exchange (EGX) official beta website

- Official beta website: https://beta.egx.com.eg/en and https://beta.egx.com.eg/ar
- The site visibly publishes market summaries, instrument prices and market information.
- The fact that a visitor can read a page does **not** establish rights for automated collection, retention, machine processing, public display by this project, or redistribution.
- A similarly named PDF returned by broad search on egx.net belongs to a different event website (the EGX gaming event operated by Reed Exhibitions), not the Egyptian Exchange. It is not valid evidence for EGX market-data rights and must not be cited for that purpose.
- **Decision:** keep egx_official denied for collect, store, process, display and redistribute until the Egyptian Exchange or its authorized distributor provides applicable written terms/permission and the original evidence is retained and hashed.

### 2. Egypt for Information Dissemination (EGID)

- EGID describes itself as a wholly owned EGX subsidiary and authorized market-data provider: https://www.egidegypt.com/
- Its market-data page explicitly distinguishes Display and Non-Display uses, Level 1/Level 2, real-time and delayed feeds, historical prices, and EOD reports: https://egidegypt.com/market-data.html
- This is a strong route for obtaining authoritative scope clarification. The public page describes services; it does not itself grant this project a free licence or prove that any feed is free.
- **Decision:** retain egid_authorized_distributor as denied. Ask whether a zero-cost written permission or public-interest/research arrangement exists. If only a paid offer is available, record it as unavailable under the project's no-purchase policy; do not subscribe or negotiate a paid commitment.

### 3. DataCedar free Explorer

- API documentation: https://datacedar.com/docs
- Public pricing: https://datacedar.com/pricing
- The current public documentation describes an Explorer tier at $0 with one year of daily bars, seven days of minute bars, three symbols per request and an API key. It also states that bars are sourced from third-party providers, are not an official exchange feed, and are not suitable for best-execution or regulatory records.
- The documentation says exchange coverage varies and must be checked in the exchange registry; an Egypt/EGX live status and full instrument coverage have not been independently re-established in this review.
- The public data-rights page states that transport/access does not itself grant ownership or redistribution rights: https://datacedar.com/data-rights
- **Decision:** do not call the API or add a credential. Keep datacedar_free denied pending written confirmation that the intended EGX Intelligence project use is permitted, plus a fresh, measurable EGX coverage audit. Free price does not mean free data rights or full coverage.

## Written permission request: required scope

Send a request to EGX/EGID through an official contact channel only after the project owner chooses to send it. The request must ask for written answers covering each item independently:

| Use | Exact question to resolve |
|---|---|
| Automated collection | May EGX Intelligence retrieve the specified daily/EOD fields automatically, through which official interface, and at what rate/conditions? |
| Storage | May original responses and normalized OHLCV records be retained? For how long, in which storage locations, and what deletion/termination rules apply? |
| Processing | May the project calculate indicators, returns, technical features, statistical research outputs and derived analytics from the data? |
| Display | May prices, volumes, indices and derived metrics be displayed on the project's public website? Must display be delayed, and what attribution is required? |
| Redistribution | May users export/download raw or normalized price data, or receive it through an API? If not, explicitly record redistribution as denied. |

The written response must also define:
- instrument universe: main market, SME, OTC, funds, bonds and indices included/excluded;
- fields: OHLC, close, volume, value, trades, bid/ask, corporate actions and instrument reference data;
- latency: real-time, delayed, end-of-day, and the exact delay rule;
- historical depth and backfill rights;
- point-in-time ticker/ISIN and listing/delisting history;
- derived-data ownership and whether derived outputs can be displayed;
- attribution, logo/trademark rules, caching, rate limits, security, audit and termination;
- whether the permission is free of charge for this project and whether any separate exchange/vendor approval is required.

A general statement such as “data may be used for research” is insufficient unless it explicitly covers the actual collection, storage, processing and audience. Display and redistribution remain separate decisions.

## Ingestion readiness: build and test without live provider access

The repository already contains a fail-closed source-permission registry, source-refresh orchestrator, market-data admission gates, provenance contracts and synthetic tests. Reuse them; do not create a parallel permission system.

Before any provider adapter is enabled, require:
- exact source ID and source-specific permission evidence for collect, store and process;
- a reviewed, exact EGX session decision;
- server-side credentials only if a future approved provider requires them; never commit credentials;
- strict request bounds, rate limits, retry/backoff limits and source isolation;
- immutable raw response bytes, SHA-256, byte length, request ID, retrieval timestamp and source URL;
- normalized OHLCV with currency, timezone, adjustment basis, session date and canonical instrument ID;
- independent market-data admission after retrieval; an adapter's succeeded status must remain not_evaluated until that gate passes;
- no adapter call when rights are denied, prohibited, unknown or missing.

Synthetic fixtures and local user-supplied files may be used to test the pipeline, but must never be represented as live EGX data or as proof of provider permission.

## Full-universe price coverage acceptance

Coverage must be measured against an authoritative, point-in-time EGX instrument universe, not against the number of symbols returned by a provider.

For every confirmed trading session and every expected instrument:
1. resolve the instrument using effective-session and knowledge-time identity evidence (ticker plus canonical instrument ID; retain checksum-valid ISIN where available);
2. record whether a valid same-session price bar exists;
3. distinguish observed, no_trade_or_halted_with_evidence, not_yet_listed, delisted, suspended, provider_missing, identity_unresolved, invalid_bar and rights_blocked;
4. reject duplicate bars, unexpected tickers, mismatched sessions, invalid OHLC relationships, currency mismatches and adjustment-basis mismatches;
5. report expected, observed, valid, missing, quarantined and unresolved counts, plus per-instrument first/last dates and gap ranges;
6. reconcile independent sources on overlapping sessions and quantify price/volume differences without silently selecting or averaging conflicting values;
7. retain the source-level evidence and the exact universe snapshot used for the denominator.

A session is **complete** only if the point-in-time universe is authoritative and every expected instrument has either a valid observation or an independently evidenced non-trading state. Missing provider rows must never be converted to zero or silently treated as a no-trade day.

Suggested hard gates:
- 100% identity resolution for the expected universe before claiming full coverage;
- 100% of expected instruments classified for the session;
- 0 duplicate or invalid admitted bars;
- 0 unexplained missing rows;
- explicit freshness budget and exact source/as-of timestamp;
- any source disagreement above a documented tolerance is quarantined for review, not auto-overwritten.

## Evidence and implementation checklist

- [ ] Written EGX/EGID response retained as original bytes, SHA-256 and byte length recorded.
- [ ] Permission matrix updated only for the exact approved uses, with evidence URL, retained path, hash, reviewer, date and scope.
- [ ] Permission-gate and retained-evidence tests pass.
- [ ] Provider adapter is isolated and bounded; no request is made before permission checks.
- [ ] Adapter contract tests pass with synthetic fixtures.
- [ ] Data admission passes on a permitted sample.
- [ ] Authoritative point-in-time universe evidence is retained and independently verified.
- [ ] Full-session coverage report reconciles all expected instruments.
- [ ] Independent-source comparison and exception report are reviewed.
- [ ] Public display and redistribution have their own explicit permission decisions.

## Source links reviewed

- EGX beta website: https://beta.egx.com.eg/en
- EGID home: https://www.egidegypt.com/
- EGID market-data services: https://egidegypt.com/market-data.html
- DataCedar API documentation: https://datacedar.com/docs
- DataCedar pricing: https://datacedar.com/pricing
- DataCedar data-rights process: https://datacedar.com/data-rights

**No permission decision has been changed by this document.**
