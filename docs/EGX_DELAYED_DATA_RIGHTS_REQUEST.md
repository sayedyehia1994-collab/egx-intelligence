# EGX delayed-data rights inquiry pack

**Prepared:** 2026-12-31  
**Purpose:** Request a no-cost, delayed/end-of-day data arrangement for EGX Intelligence. This document is an inquiry template only. It is not a licence, permission, contract, or approval to collect or use any provider data.

## Project scope to disclose

EGX Intelligence is an independent research and analytics platform focused on Egyptian Exchange listed instruments. The project is currently using a free-first policy and cannot commit to paid subscriptions, minimum fees, data purchases, or paid redistribution rights.

The desired workflow is post-close / delayed rather than real-time:
1. Receive provider-authorized delayed or end-of-day data.
2. Validate and normalize it against an evidenced instrument universe and EGX trading calendar.
3. Retain original payloads only for the period and purposes the provider expressly permits.
4. Generate derived research metrics and analytics.
5. Display permitted delayed/derived outputs inside EGX Intelligence, with source attribution and delay labels.

Raw vendor data would not be resold. The project is asking whether the provider can grant a written no-cost permission for this exact scope. If only some uses are permitted, the project will enforce those limits separately.

## Questions that must be answered in writing

### Access and coverage
- Is a no-cost account, API, XML feed, web service, file delivery, or other machine-readable route available for this project?
- Does the feed cover every currently listed EGX equity, suspended/delisted instruments where relevant, indices, funds, and corporate-action instruments?
- Which fields are available: OHLC, close, volume, turnover, trade count, VWAP, bid/ask, index values, symbol/ISIN identifiers, corporate actions, disclosures, financial statements, subscription/rights events?
- Is coverage complete for every trading session? What historical depth is available?
- What is the official session timezone, timestamp convention, correction policy, and raw/adjusted price basis?
- What are the rate limits, service availability, and data freshness guarantees?

### Rights — please answer each separately
Please confirm whether the project may:
- retrieve the feed automatically after the session close or at a defined delay;
- store the received raw payloads and normalized records, and for how long;
- process, transform, reconcile and calculate derived indicators and analytics;
- display delayed prices and derived outputs inside the EGX Intelligence platform to its users;
- publish aggregate statistics and non-reconstructable derived analytics;
- retain audit hashes, provenance, timestamps and correction history;
- use the data in internal model validation and historical research.

Please identify any use that is prohibited or requires a separate licence, including external redistribution, commercial use, number of users, public website display, derived works, historical archive, or use by third-party infrastructure providers.

### Commercial terms
- Can all of the above be granted at zero cost, with no subscription, minimum commitment, per-user charge, exchange fee, or redistribution fee?
- If not, is there a limited no-cost research, academic, startup, incubator, or proof-of-concept permission?
- If only a subset can be free, please specify the exact permitted fields, uses, coverage, delay and retention period.

## Provider-specific points

### DirectFN
Its public delayed-data description lists useful market fields and announcements. Its published Arabic subscriber terms state that retransmission and reprocessing are prohibited and organizational use is limited to internal use. The project therefore requires a written exception or a different licence that expressly permits the required processing and platform display; a standard subscriber account is not sufficient.

### MIST
Its public EGX information-products page describes a 20-minute delayed XML feed and multiple information pillars, including corporate news/actions, insider trades, financial statements and announcements. The project needs written confirmation of price, no-cost eligibility, automated access, storage, processing, display and redistribution rights before any integration.

### EGID / EGX
The project is open to asking whether an official delayed/EOD research feed or data-sharing arrangement can be granted at no cost. A publicly visible page, a delayed display, or an API specification does not substitute for written authorization covering the exact uses above.

## Evidence to retain if permission is granted

Do not enable an adapter based on an informal call or marketing page. Retain:
- the signed agreement or written permission from an authorized representative;
- provider identity, legal entity and official email/domain;
- the exact data products, endpoints and fields covered;
- permitted collection, storage, processing, display, redistribution and derived-use rights separately;
- audience, user-count, territory, delay, retention and expiry constraints;
- effective date, termination and revocation terms;
- rate limits, authentication method and correction policy.

The source permission registry must remain denied until the permission evidence is reviewed, hashed, retained and mapped to the exact allowed uses. No source may be treated as production-approved merely because a provider responds positively to an introductory inquiry.

## Suggested email subject

Request for no-cost delayed/EOD EGX data access and written research-platform usage permission

## Suggested email body

Dear Data Partnerships Team,

We are developing EGX Intelligence, an independent research and analytics platform focused on Egyptian Exchange listed instruments. We are exploring a delayed/end-of-day data workflow after the market closes and would like to understand whether you can support a no-cost research or proof-of-concept arrangement.

Our intended workflow is to receive authorized delayed/EOD data, validate and normalize it, generate derived analytics, and display only those delayed or derived outputs that your written terms expressly permit. We do not intend to resell raw vendor data.

Could you please confirm whether a no-cost machine-readable feed or limited research arrangement is available, and whether it may expressly cover automated collection, storage, processing, derived analytics, platform display, and the intended audience? Please also share the available EGX instrument coverage, fields, historical depth, delay, rate limits, retention rules, and any restrictions or fees.

We will not connect to or use a feed until the relevant permissions are documented in writing.

Kind regards,  
EGX Intelligence Project Team
