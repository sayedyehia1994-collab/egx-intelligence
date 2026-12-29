# Daily source readiness and permission boundaries

## Current operational state

The daily GitHub Actions workflow is a **source-readiness monitor**, not an active data collector. It runs at 18:15 UTC and validates parser fixtures, the source registry, and the fail-closed permission register. It makes zero network requests and reports which source lanes are still blocked.

The repository is public. The Central Bank of Egypt website disclaimer permits personal-use extracts and accurate attributed reproduction, and requires transformed information to be identified as transformed. It does not explicitly establish permission for automated recurring retrieval, storage in a public repository, or redistribution through a public platform. Therefore the CBE source remains `not_verified` for automation, storage, and display. The parser is retained as an offline-tested adapter, but the collector refuses to run unless an evidence-backed approval record exists and the explicit capture flag is enabled.

No extracted CBE tables are committed to this public repository. No public data branch is created. A private persistent storage adapter must be designed and verified before any collected source payload can be retained for platform use.

## Sources still gated

The following lanes remain blocked from automated capture or platform display until exact access, storage, and display terms are reviewed and documented:

- EGX disclosures, listed-company directory, financial-statement notices, prices and indices.
- FRA offering/subscription approvals and regulatory decisions.
- MCDR corporate-action confirmations and settlement/record-date evidence.
- Issuer investor-relations financial statements and announcements, per verified hostname.
- DataCedar raw market data (bounded internal research only; no platform redistribution).
- EGX MCP (bounded discovery only; no bulk copying or redistribution).
- EGX0 automated CSV or page retrieval (blocked by published terms).

The workflow reports these lanes as deferred rather than pretending they were searched. A third-party headline is a discovery lead, not primary evidence.

## Fundamental-analysis boundary

The existing fundamental evidence gate is not full-market coverage. Financial metrics must remain point-in-time, period/basis/currency comparable, mapped to a verified EGX instrument identity, and supported by the original issuer/EGX statement. The current four issuer samples do not establish a complete market-wide fundamental database.

## Required approvals before activating a source

Each source requires an explicit record containing:
- Evidence for automated retrieval permission.
- Evidence for storage permission.
- Evidence for platform display/redistribution permission.
- A private storage target with access controls and retention policy.
- Exact source identity, scope, review date, and responsible reviewer.

An empty or missing approval record fails closed. A GitHub variable or manual checkbox alone is not evidence of a source owner's permission.

## Safety

- No BUY signal, order execution, short selling, leverage, or automatic corporate-action price adjustment.
- No automated network retrieval while permission is unverified.
- Missing, unchanged, partial, or failed source pages remain visible as such.
