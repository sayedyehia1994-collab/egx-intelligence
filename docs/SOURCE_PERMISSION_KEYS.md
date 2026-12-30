# Independent source permission keys

**Status:** implemented (registry + decision gate + retained-evidence audit + tests), no source approved.
**Files:** `data/reference/source-permissions.json` · `scripts/source-permission-gate.mjs` · `scripts/audit-source-permission-evidence.mjs` · `scripts/test-source-permission-gate.mjs` · `scripts/test-audit-source-permission-evidence.mjs`

## Why this exists

The project specification requires that a source may only collect, store, process, display or
redistribute data when the right for that exact use is proven, and that blocking one source must
never stop the others. `free-market-data-sources.json` records *what is known* about a source.
This registry records *what is allowed*, one independent key per source, and the gate is what a
workflow must call before it touches a source.

## The five uses

| Use | Meaning |
|---|---|
| `collect` | Automated retrieval of data or documents from the source by this project. |
| `store` | Keeping retrieved bytes or normalized records beyond the moment of retrieval. |
| `process` | Machine processing, derivation of metrics, or research use of stored data. |
| `display` | Showing the data, or metrics derived from it, on a page served by this project. |
| `redistribute` | Publishing or handing the data to third parties, including as a downloadable dataset. |

Each source states a decision for **all five uses**: `approved`, `denied` or `prohibited`.

- `denied` means no permission is on file. It is the default and it is closed.
- `prohibited` means the source's own published terms forbid the use. It stays closed even if
  someone later records an approval without new evidence; the gate rejects that registry.

## Current state (2026-12-29)

All registered sources are closed for every use. Nothing is approved.

| Source | Class | Closed uses | Note |
|---|---|---|---|
| `egx_official` | official primary | 5 of 5 | manual review only |
| `fra_official` | official regulatory | 5 of 5 | manual review only |
| `mcdr_official` | official market infrastructure | 5 of 5 | manual review only |
| `issuer_ir` | official issuer primary | 5 of 5 | manual review only |
| `egx0_eod` | independent secondary | 5 of 5 | terms prohibit scraping and republication |
| `datacedar_free` | third-party market data | 5 of 5 | raw-data redistribution prohibited |
| `yahoo_yfinance` | unofficial secondary | 5 of 5 | experimental only, terms unreviewed |
| `arab_finance` | secondary news discovery | 5 of 5 | discovery only, never primary evidence |
| `egxapi_unverified` | unverified third-party API | 5 of 5 | identity and contract unreviewed |
| `egx_mcp_unofficial` | unofficial secondary | 5 of 5 | bulk copy prohibited, redistribution unauthorized |
| `egid_authorized_distributor` | official distributor | 5 of 5 | blocked pending credentials and written rights |

A closed key is not a claim that the data is illegal to look at. It is a statement that this
project has not recorded evidence that it may automate, keep, process, show or republish it.

## Approving one source for one use

An approval is a code change with evidence, never a config toggle:

1. Obtain written permission, or an authoritative terms page, that covers **this exact use**.
2. Retain the original written permission document under a repository-relative path. Record
   `evidenceDocumentPath` and its exact `evidenceSha256` (SHA-256 of the retained bytes), along
   with `evidenceUrl` (https), `reviewer`, `reviewedAt` (ISO-8601), `scope`, and the exact use
   in `approval.uses`.
3. Set only that use to `approved`. An approval for `collect` does not open `store` or `display`.
4. Run `node scripts/test-source-permission-gate.mjs` and
   `node scripts/test-audit-source-permission-evidence.mjs`. The evidence audit rejects missing
   files, hash mismatches, path traversal and symlinks escaping the repository root.

The test also asserts that **no** use is approved. That assertion is deliberate: approving a source
is a change someone must make on purpose, with the evidence in the same commit.

## How a workflow uses it

```sh
# Fails closed: exit 0 only when the source may perform this use, exit 3 otherwise.
node scripts/source-permission-gate.mjs --source egx_official --use collect

# Full table of every source for every use, one JSON document.
node scripts/source-permission-gate.mjs --report
```

In a workflow, gate each source in its own step so one closed source cannot fail the job that
serves a different source:

```yaml
      - name: Rights key for source A
        id: rights_a
        run: node scripts/source-permission-gate.mjs --source egx_official --use collect
        continue-on-error: true
      - name: Fetch source A
        if: steps.rights_a.outcome == 'success'
        run: node scripts/fetch-source-a.mjs
```

## What the gate does not do

- It does not fetch, store or publish anything. It only answers a yes/no question and says why.
- It does not prove that a recorded permission is genuine; that is what the cited evidence is for.
- It does not make a public page into a right. Public visibility is not permission.
- It does not replace the fail-closed admission checks for identity, freshness, provenance or
  corporate-action basis; those stay independent hard constraints.
