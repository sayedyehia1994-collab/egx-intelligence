# EGXAPI public claims and legal-status recheck — 2027-01-01

## What the public product pages claim

The current EGXAPI website labels the service **Developer preview** and describes:
- REST and WebSocket market-data APIs.
- Historical bars, quotes and order-book data for EGX listings.
- A free account with full-history historical bars, a stated 3,000 requests/minute limit, and no subscription/card requirement.
- API-key authentication and a developer dashboard.

Evidence:
- Product overview: https://www.egxapi.com/
- Pricing: https://egxapi.com/pricing/
- Quickstart/docs: https://www.egxapi.com/docs/

These are provider marketing and documentation claims. They are not independently validated market coverage, actual service availability, data lineage or permission to create an external archive.

## Decisive legal blocker

The linked Legal & Compliance page currently labels its Terms of Service:
- Version 1.0, effective/last updated 6 June 2026.
- **Design draft — not legal advice.**
- Body copy is explicitly described as placeholder text to be replaced by counsel.
- Core clauses on eligibility, services, fees, API usage/rate limits, disclaimers and governing law are still placeholders.

Evidence: https://egxapi.com/legal/

This means there is no complete operative public contract from which to establish rights to automated EOD retrieval, long-term private storage, internal processing, derived research or owner-only display. The fact that an API key can be requested for free does not answer those rights questions.

## EOD suitability

The public pages claim historical bars for every EGX listing, but the material reviewed does not establish:
- Exact daily-bar endpoint and response schema, including final session date and OHLCV fields.
- Whether daily bars are final EOD records or may be revised.
- Canonical symbol/ISIN mapping and delisted/suspended-symbol history.
- Historical depth, continuity, corporate-action adjustment basis and correction policy.
- Production uptime and operational support for unattended scheduled collection.

No account was created, no key requested, no endpoint called and no trading functionality used.

## Decision

Keep `egxapi_unverified` blocked for collect, store, process, display and redistribution. Do not integrate it as a collector until the operator identity, upstream EGX data rights, final EOD schema/coverage and a complete binding agreement explicitly authorizing this one-owner private workflow are established.

The service is a high-priority due-diligence lead because its public pricing claims fit the no-subscription constraint and its advertised historical bars appear technically relevant. It is not yet an admitted source. Do not weaken the permission registry based on marketing copy or placeholder legal text.
