# EGX market-data rights outreach pack — 31-Dec-2026

## Purpose

Prepare a written, non-binding rights inquiry for the lawful use of Egyptian Exchange market data by EGX Intelligence. This document does **not** authorize a connection, account creation, API call, data capture, storage, display, payment, or change to any source-permission gate.

Project constraint: the current implementation plan is free/open-source first. Do not accept a paid subscription, paid trial, purchase, or other financial commitment. The immediate question is whether an explicitly no-cost evaluation or research grant exists for the exact uses below. If not, record the source as technically interesting but unavailable under the current project constraint.

## Why ask the rights holder directly

- EGID's published Market Data page describes real-time Level 1/Level 2 products and a 15-minute delayed feed, but does not publish a general no-cost grant for this project's intended use: https://egidegypt.com/market-data.html
- EGID's public contact page lists marketdata@egidegypt.com and commercial@egidegypt.com: https://egidegypt.com/contact-us.html
- A public Swagger UI is discoverable on an EGID-owned subdomain and documents Feed and DelayedFeed route groups, but public documentation visibility is not proof of endpoint access, entitlement, price, or data rights: https://ticker.egidegypt.com/index.html
- Thndr publicly describes real-time EGX market information, but this does not establish an external API or onward sublicensing rights: https://support.thndr.app/en/articles/841334-understanding-the-market-overview-on-thndrx-desktop
- FoudaLens states that SIA House has an EGID data agreement; that statement is not a sublicense to EGX Intelligence: https://foudalens.com/en/egx-trading-flow

## Rights that must be answered explicitly

A general statement such as "data may be used for research" is insufficient. The written response or licence must identify:

1. **Data scope:** equities, indices, trades, OHLCV bars, market summary, market status, corporate actions, disclosures, historical depth, and instrument/reference data; specify excluded fields.
2. **Latency and timestamps:** real-time versus delayed; exact delay; exchange event time, vendor publication time, and retrieval time; timezone and correction policy.
3. **Collection:** whether server-side automated API access is permitted; approved hostnames/endpoints, authentication, rate limits, quotas, and technical restrictions.
4. **Storage and retention:** whether raw payloads and normalized observations may be stored; retention period; backups; deletion obligations; audit logs.
5. **Processing:** whether internal calculations, indicators, screening, backtesting, alerts, derived metrics, and AI-assisted analysis are permitted.
6. **Audience:** private single-user use, internal team use, invited beta users, and public website visitors must be answered separately.
7. **Display:** whether quotes, charts, OHLCV, market depth, indices, summaries, and derived outputs may be displayed; required delay, attribution, disclaimers, and branding.
8. **Redistribution and derived data:** whether any raw or normalized data may be redistributed; whether derived analytics may be shown without exposing raw source data; whether downstream users may export or download.
9. **Territory and platform:** Egypt and other territories; web, mobile, static-site hosting, cached JSON, screenshots, and API responses.
10. **Identity and completeness:** canonical security identifiers, ISIN and ticker mappings, multi-currency/share lines, delisted/suspended instruments, and full-universe coverage.
11. **Corrections and service continuity:** stale-data thresholds, restatements, corporate-action corrections, outage notices, and termination/export rights.
12. **No-cost status:** whether the above can be granted at zero cost for a limited evaluation or ongoing research project. Do not proceed to a paid offer without separate owner approval.

## Draft inquiry to EGID

**To:** marketdata@egidegypt.com  
**Cc:** commercial@egidegypt.com  
**Subject:** Request for no-cost EGX delayed-data evaluation and written usage-rights clarification

Dear EGID Market Data Team,

I am developing EGX Intelligence, an independent research and market-analysis platform focused on securities listed on the Egyptian Exchange.

I found the public EGID Feed API documentation at https://ticker.egidegypt.com/index.html, including the Feed and DelayedFeed route groups. I also reviewed EGID's published market-data product descriptions.

Before making any technical request or creating credentials, I would like to confirm whether EGID offers a **no-cost evaluation or research access arrangement** for a small independent project. We are not authorizing or assuming any paid subscription, purchase, or financial commitment.

If a no-cost arrangement is possible, could you please clarify in writing:

- Whether the documented DelayedFeed API is available for evaluation without charge, and what authentication and rate limits apply.
- Which EGX instruments and fields are included, the exact delay, and the available historical depth.
- Whether EGX Intelligence may collect the data server-side, retain raw and normalized records, and process them for internal analytics, indicators, screening, historical research, and alerts.
- Whether derived analytics may be displayed to users on a public website, and whether any raw prices, charts, volumes, trades, or index values may also be displayed.
- Whether public display, private single-user use, and internal research require separate permissions.
- Whether cached files or database records may be retained, for how long, and under what deletion or attribution conditions.
- Whether the permission covers all required EGX segments and instrument types, including main-market equities, SME securities, OTC instruments, and debt instruments, or only a subset.
- Whether the licence permits the intended use without onward redistribution of the raw feed, and what restrictions apply to derived outputs.
- Whether EGID is the appropriate rights holder for each requested field and whether any separate EGX/FRA/vendor permission is required.

If no no-cost arrangement is available, please confirm that clearly. We will keep the source disabled and will not access or store data through the documented API.

We would be grateful for the applicable written terms, licence or evaluation agreement before any integration work begins.

Kind regards,  
EGX Intelligence Project

## Short inquiry to Thndr / other licensed distributors

**Subject:** Data partnership and sublicensing enquiry for EGX Intelligence

Hello,

I am developing EGX Intelligence, an independent EGX research platform. Your public materials describe real-time Egyptian market information.

Could you confirm whether you offer an external B2B API or a no-cost evaluation arrangement for delayed EGX market data? Before any technical integration, we need written confirmation of current upstream source lineage and whether the rights granted to your organization allow you to authorize this project to:

- collect and retain data server-side;
- process data into indicators, screening, research and alerts;
- display permitted raw fields and derived analytics to private and/or public audiences;
- retain historical observations and derived datasets; and
- operate a public website without violating your upstream EGID or other vendor agreement.

Please identify any field-level exclusions, delay requirements, attribution, retention limits, and whether public display and redistribution are separately licensed. We are not authorizing any paid service or commitment; please indicate whether a zero-cost evaluation is available.

Thank you,  
EGX Intelligence Project

## Response evidence record

Do not mark any permission as approved based on a verbal statement, marketing page, API key, successful HTTP response, or public Swagger page alone. Retain the original written response or executed agreement, sender identity, date, exact licence version, covered datasets, audiences, uses, exclusions, and any expiry/revocation terms. Have the rights evidence reviewed before changing the machine-readable source registry.

| Permission dimension | Required evidence | Current status |
|---|---|---|
| Automated collection | Written grant for API/server-side retrieval | Not verified |
| Raw storage and retention | Explicit retention and backup rights | Not verified |
| Processing and derived analytics | Explicit internal and derived-use rights | Not verified |
| Private display | Explicit single-user/private audience rights | Not verified |
| Public display | Explicit public website/app display rights | Not verified |
| Redistribution/export | Explicit raw/derived redistribution scope | Not verified |
| Zero-cost access | Written no-cost evaluation/ongoing grant | Not verified |
| Coverage and latency | Field-level coverage, delay and history schedule | Not verified |

## Engineering decision until written clearance

- Keep all EGID, Thndr, FoudaLens and other unlicensed market-price adapters disabled.
- Do not call undocumented endpoints, request tokens, create accounts, scrape consumer applications, or copy data from a third-party service.
- Do not store the user's manually observed live quotes as a production market feed. They may be retained separately as user-provided test evidence only if the user supplies the underlying captures and the record clearly states that it is not a rights grant or source verification.
- Keep official public disclosures and monthly reports in their existing manual-evidence role; do not misrepresent them as a complete daily OHLCV feed.
- If no free rights grant is available, preserve the source as blocked and continue only with datasets whose licences explicitly permit the intended use.

## References

- EGID Market Data: https://egidegypt.com/market-data.html
- EGID Contact: https://egidegypt.com/contact-us.html
- EGID API Swagger: https://ticker.egidegypt.com/index.html
- Thndr market overview: https://support.thndr.app/en/articles/841334-understanding-the-market-overview-on-thndrx-desktop
- FoudaLens trading flow: https://foudalens.com/en/egx-trading-flow


## Short inquiry to MIST Information Services

**Subject:** No-cost evaluation and data-rights enquiry — MIST XML feed for EGX Intelligence

Hello MIST team,

I am developing EGX Intelligence, an independent research platform focused on Egyptian Exchange securities. Your public product information describes an on-demand XML data feed that may include delayed EGX market data and related financial information.

Could you please confirm whether MIST offers a **no-cost evaluation or ongoing zero-cost access** to a limited delayed-data feed for a small independent research project? We are not authorizing or assuming any paid subscription, purchase, or financial commitment.

Before any technical access, please clarify in writing:

- Whether the XML feed is available at no cost, including any evaluation duration, user limits, symbol limits, request limits and support restrictions.
- The upstream source and licensing lineage for EGX prices and reference data, including whether the relevant data is distributed under an EGID agreement and whether MIST may sublicense the intended uses.
- The exact instrument coverage (main market, SME, OTC, ETFs/funds and debt), fields, delay, timestamps/time zone, session calendar and historical depth.
- Whether the project may collect data server-side, store raw and normalized records, and process them into indicators, screening, backtests, research and alerts.
- Whether raw prices/volumes/trades and derived analytics may be displayed to one private user and/or to public website visitors, and whether these uses require separate permissions.
- Retention, backup, attribution, export, redistribution and deletion restrictions.
- Whether a documented XML schema, sandbox, sample payloads and service-health/status endpoint are available under the same no-cost terms.

If the feed is not available at no cost, or if public/private platform use is not permitted, please confirm that clearly. We will keep the source disabled and will not request credentials or access the feed.

We would appreciate the applicable written terms, data licence or evaluation agreement before any integration work begins.

Kind regards,  
EGX Intelligence Project

**Published contact route:** info@mist-net.com  
**Public contact page:** https://www.mist-net.com/contact-us.aspx

*This is an internal draft only. No email or external enquiry has been sent.*
