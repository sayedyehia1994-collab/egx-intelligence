# Legacy Repository Import Audit

Legacy source: https://github.com/sayedyehia1994-collab/egx-screener-site  
Branch reviewed: `main`  
Latest reviewed commit: `169630b5feda69a7e9f969e46b21813a8241959b`  
New repository: `sayedyehia1994-collab/egx-intelligence`

## Imported reference snapshots
- `status.json`
- `market_summary.json`
- `screener.json`
- `signals.json`
- `patterns.json`
- `fundamentals.json`
- `levels.json`
- `probability.json`

They are copied byte-for-byte to `data/legacy-snapshot/`. The old repository was not modified.

## Findings that affect product decisions
- The source status record describes a successful pipeline for session 2026-12-24 and reports 0 stale panel tickers at its recorded check time. That is a historical status record, not proof that the feed is live now.
- The screener snapshot contains 299 rows and identifies TradingView scanner as its source. Its timestamp is retained in the file.
- The fundamentals snapshot has 299 ticker records; absent values must remain absent.
- The EGX daily summary has explicit arithmetic verification fields.
- The pattern file includes records whose verdict is "مش مقاس"; these must not be presented as validated signals.
- The probability model defines a +2% target within one session and includes training/holdout metadata. It is not a guaranteed return or a buy recommendation.
- The archive rebuild on the legacy `archive-rebuild` branch is explicitly unpublished. Its build notes identify 61 names with unreliable joins and 39 names without historical bars. It is excluded from the imported production snapshot.

## Source integrity
The legacy `SOURCE.md` documents the EGX daily bulletin gate and per-name agreement rules. The source chain requires agreement on close, range and volume; insufficient matching coverage refuses the session. This behavior must be preserved if that ingestion pipeline is migrated.

## Not yet approved
- Copying legacy scripts into production without dependency and behavior review.
- Treating the chart archive rebuild as authoritative history.
- Reusing pattern hit rates or indicator grades without re-measurement on the final normalized data.
- Building automated trade recommendations from raw scanner fields.
