# Daily source refresh — operational boundary

## Enabled source lane

The daily workflow captures the Central Bank of Egypt's public EGP T-bill auction/results page and EGP T-bills secondary-market aggregate page. The CBE website disclaimer permits personal-use extracts and accurate attributed reproduction, and requires transformed information to be identified as transformed. Every snapshot therefore retains the canonical source URL, retrieval time, source page's displayed last-updated date when present, SHA-256 of the fetched response, and source-ordered table cells. It does not silently convert table text into inferred security-level records.

The scheduled workflow runs daily at 18:15 UTC and can also be manually dispatched. After an approved merge to main, it publishes immutable snapshots to the isolated `data/daily-sovereign-debt` branch; it never writes daily data commits to main. The platform still needs a read-only consumer for that branch before these snapshots appear in its screens. It is intended to execute after the Egyptian market's regular session window; source publication timestamps remain authoritative for freshness. A source page may legitimately remain unchanged on weekends, holidays, or non-auction days.

## Not yet enabled

The following source lanes remain blocked from automated capture or platform display until the exact access, storage, and display terms are reviewed and verified:

- EGX disclosures, listed-company directory, financial-statement notices, prices and indices.
- FRA offering/subscription approvals and regulatory decisions.
- MCDR corporate-action confirmations and settlement/record-date evidence.
- Issuer investor-relations financial statements and announcements, per verified hostname.
- DataCedar raw market data (bounded internal research only; no platform redistribution).
- EGX MCP (bounded discovery only; no bulk copying or redistribution).
- EGX0 automated CSV or page retrieval (blocked by published terms).

The workflow reports these lanes as deferred rather than pretending they were searched. A third-party headline is a discovery lead, not primary evidence.

## Fundamental-analysis boundary

This source refresh is not a substitute for the issuer financial-statement admission pipeline. Fundamental metrics must remain point-in-time, period/basis/currency comparable, mapped to a verified EGX instrument identity, and supported by the original issuer/EGX statement. Current sample packages do not establish full-market fundamental coverage.

## Safety

- Research snapshots only; no BUY signal, order execution, short selling, leverage, or automatic corporate-action price adjustment.
- The workflow never fetches a source whose automation/storage rights are marked unverified.
- Missing, unchanged, partial, or failed source pages remain visible as such.
