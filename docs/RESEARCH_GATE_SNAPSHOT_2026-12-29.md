# Research gate snapshot — 29 December 2026

This is a point-in-time engineering snapshot from the GitHub Actions validation run on commit
`a666b8e6535f66b5ea9a12b282640c1a3413f02e`. It is not a live-market status report and does
not authorize production decisions or automated trading.

## Issuer-event evidence register

The generated evidence-classification artifact covers 31 registered events (register as-of
2026-12-28):

| Evidence class / gate | Events |
|---|---:|
| Byte-verification provenance record present | 0 |
| Primary-source candidates awaiting original bytes | 24 |
| Republished or mediated / unverified | 7 |
| Secondary discovery only | 0 |
| Insufficient evidence label | 0 |

Independent quality flags:
- 1 event has no ticker mapping.
- 19 events have unknown or insufficiently resolved announcement timing.
- 4 events have pending adjustment / price-basis work.

### 29-Dec-2026 identity-reconciliation delta

A subsequent source-backed reconciliation on the active research branch mapped the MNT-Halan IPO debut event to the official EGX ticker `HALN.CA` and ISIN `EGS59231C018`, with a separate official ticker-evidence URL. The live register now contains 31 unique events, 23 mapped tickers, and 0 unmapped events. The historical 1-unmapped count above describes the earlier snapshot and is retained for audit chronology. The HALN identity match does not establish historical price coverage; the event remains unavailable for return analysis until exact HALN session prices are admitted. All 31 events still lack a valid byte-level source-verification record, so the clean event-study aggregate remains empty.

The 24 primary candidates are not yet admitted to clean event-study aggregates. A URL or a
legacy `primarySourceVerified` boolean is not byte-level verification. The verifier computes a
SHA-256 record from supplied original bytes and checks the source and timestamps. The stored
record is not a cryptographic signature, and the current event register does not retain the
original document bytes for independent re-hashing; therefore the record is a necessary
provenance condition, not standalone proof against manual alteration. Keep the event quarantined
until the original bytes can be independently retrieved or retained under approved rights and
re-verified in a controlled run. The seven republished/mediated records
remain quarantined until the original primary disclosure is acquired and verified.

## Corporate-action adjustment gate

The independent corporate-actions audit (as-of 2026-11-30) reports:
- 7 registered events; 0 unmapped events; 0 adjustment-ready events.
- Automatic adjustment remains disabled.
- The event register has no structural errors, but several actions still require primary
  circulars, explicit reference prices, volume methodology, or vendor-basis reconciliation.
- A structurally valid register is not the same as a price-series adjustment approval.

## Historical market-data quality

The independent market-data quality audit covers 264 tickers from the legacy reference
repository's `chart-data-index.json + chart-data/*.json` dataset (as-of 2026-12-27):
- 96 pass, 145 review, 23 blocked.
- 1 invalid bar; no missing series and no array-length mismatches.
- Corporate-action basis and point-in-time universe are not verified.
- Data rights for automated trade decisions are not verified; trade gate remains blocked.

The technical-engine audit on the same 264-ticker universe reports:
- 264 loaded; 153 pass, 110 review, 1 blocked.
- 395,775 bars and 1 invalid bar; no missing files or array-length mismatches.
- Indicator coverage varies by metric (for example, SMA200: 246 tickers; RSI14: 255).
- Rights, corporate-action basis, and ticker identity are not verified. Trade eligibility is
  always false by policy.

## Operating decision

Keep this work in research-only mode. Do not enable automated adjustments, production price
claims, or trade eligibility from these artifacts. Next admission work is to retrieve original
primary documents for the 24 candidate events, resolve ticker/timing gaps, reconcile each
corporate action against the correct price and volume basis, and separately establish licensed
market-data rights and point-in-time universe coverage.
