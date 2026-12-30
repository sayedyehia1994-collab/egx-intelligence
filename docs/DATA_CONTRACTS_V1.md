# Data contracts v1

**Status:** implemented. Nine contracts, one example each, one validator, one test.
**Files:** `contracts/v1/*.schema.json` · `contracts/v1/examples/` · `scripts/validate-data-contracts.mjs` · `scripts/test-data-contracts.mjs`

## What a contract is here

A contract is the shape a record must have before any engine may read it. It is not a database
schema and it is not a promise that the data exists. It is the gate that stops a record with no
source, no as-of date, an invented price or a zero standing in for a missing value from reaching a
page or a calculation.

The nine entities are the ones that carry a decision: identity, session, price, corporate action,
capture provenance, quality verdict, source refresh, data admission and update publication.

| Contract | One record is | Carries |
|---|---|---|
| `instrument` | one source symbol and its identity state | source ticker, identity status, canonical id, ISIN, listing status, effective dates, evidence |
| `session` | one trading session | date, status, close time |
| `bar` | one instrument on one session | open/high/low/close, volume, turnover, the list of missing fields, price basis |
| `corporate-action` | one event | type, reported date, effective session, ratio, adjustment status, evidence |
| `source-record` | one capture | url, SHA-256 of the retained bytes, the permission use it relies on |
| `quality-report` | one instrument's data quality | status, named checks, reasons |
| `source-refresh-outcome` | one source's retrieval attempt | permission checks, adapter invocation, batch metadata, bounded failure, explicit `dataAdmission=not_evaluated` |
| `data-admission-outcome` | one retrieved batch's admission decision | rights, provenance, session, identity, quality and coverage gates, explicit use scope, reasons |
| `update-run` | one run of one source | status, start/finish, session published, failure reason |

## The rules the contracts enforce

1. **Every record carries its provenance.** `sourceId`, `asOf` (the session or knowledge date) and
   `retrievedAt` (when it was fetched) are required on all nine, and they are three different
   things. `sourceId` must exist in `data/reference/source-permissions.json`.
2. **Missing is not zero.** In a `bar`, every price field is a number or `null`, and `missing` lists
   the fields that are absent. A field listed as missing must be `null`; a `null` price must be
   listed; and **a zero may never be listed as missing** — zero volume is a measurement.
3. **No impossible prices.** A high below its low, a close outside the high-low range, or a
   non-positive price is refused.
4. **One bar per instrument per session.** `x-uniqueBy` makes a duplicate pair a batch error.
5. **Claims need evidence.** A verified identity needs a canonical id and evidence; an applied
   corporate-action adjustment needs evidence and an effective session; a delisted instrument needs
   an end date.
6. **A verdict needs a reason.** A `blocked` or `review` quality report needs at least one reason; a
   failed update run needs a failure reason; a successful run must name the session it published.
7. **Refresh is not admission.** A successful adapter result only proves that a source returned a batch. It cannot set `admitted=true`; the refresh contract fixes admission to `not_evaluated`. A blocked or unconfigured source cannot invoke an adapter, and every attempted outcome (`succeeded`, `partial` or `failed`) must explicitly record `adapterInvoked=true`.
8. **Admission is fail-closed.** A batch is accepted only when rights, provenance, session, identity, quality and coverage all pass and its scope is explicit (`bounded_internal_research` or `production`). A production-review-eligible result is not a production approval. Rejected decisions need a reason; `not_evaluated` can never be admitted. A bounded research admission cannot authorize production publication.
9. **Unknown fields are refused.** A record cannot smuggle an extra field past review; adding one is
   a contract change.

## Running it

```sh
node scripts/validate-data-contracts.mjs --list                  # the nine contracts
node scripts/validate-data-contracts.mjs --examples              # every example must pass
node scripts/validate-data-contracts.mjs --entity bar --file /tmp/one-bar.json
node scripts/validate-data-contracts.mjs --examples --strict-permissions
```

`--strict-permissions` adds one more question per record: does the source actually hold the
permission use this record claims? Without the flag, permission is judged by the gate, not here.

Exit code is `0` when everything validates and `1` when anything fails, so a workflow step fails
closed.

## Adding a field or an entity

1. Edit the schema, or add `contracts/v1/<name>.schema.json`.
2. Add or update the example in `contracts/v1/examples/`.
3. Add a rejecting case to `scripts/test-data-contracts.mjs` — a new rule without a test that
   fails on bad input is not implemented.
4. If the rule is cross-field, add a named invariant to the validator. An unknown invariant name in
   a schema fails the test on purpose, so a rule cannot be described and not implemented.

## What this does not do

- It does not store anything, migrate anything, or create a database.
- It does not validate that a price is correct, only that the record is well formed and internally
  consistent. Correctness comes from the source and from the admission gates.
- It does not grant a permission. A well-formed record from a closed source is still not usable.
