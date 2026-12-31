# AGENTS.md

Instructions for coding agents that work in this repository. OpenAI Codex reads this file
automatically; `.github/copilot-instructions.md` repeats the same rules for GitHub Copilot.

## What this project is

EGX Intelligence is an independent Arabic research site for the Egyptian Exchange, served as static
pages (`index.html`, `assets/`) from JSON that the Node scripts in `scripts/` build and audit.
It is analysis tooling only: no broker, no orders, no portfolio execution, and no live feed.

## Who decides

- Repository owner: Sayed Yehia (`@sayedyehia1994-collab`).
- Anything that changes **which stocks appear**, how they are filtered or ranked, what a signal or
  verdict means, or the entry / stop / target rules needs the owner's explicit written approval
  before it is merged. Prepare it on a branch and ask; the answer is not yours to assume.
- Every change lands as a pull request. The owner merges, or does not.

## Non-negotiable rules

1. **Never merge to `main`.** Work on a branch (`<area>/<short-topic>-<yyyy-mm-dd>`) and open a pull
   request. Do not push to `main`, do not force-push a shared branch, do not enable auto-merge.
2. **Never deploy or publish.** `.github/workflows/pages.yml` publishes the site on every push to
   `main`. Do not edit or trigger it, and do not run Pages, Vercel, Cloudflare Worker or any other
   deploy, from a tool, a script or a workflow.
3. **Never spend money.** No paid API, no subscription, no trial that asks for a card, no new hosted
   service. Free tools, and tools already in the repository, only.
4. **Never feed TradingView data to an engine.** `tradingview_market_data` is `prohibited` for all
   five uses in `data/reference/source-permissions.json`, and `data/legacy-snapshot/screener.json` is
   a TradingView Egypt scanner snapshot. It is reference material for comparison, never an input to a
   filter, model, backtest or score.
5. **Public visibility is not a right to publish.** A page being readable, a file being downloadable,
   or another site showing the same numbers proves nothing about the right to collect, store, process,
   display or redistribute it. Only `data/reference/source-permissions.json` decides that.
6. **Missing data is not zero.** A missing field, a stock with no session, an empty array: none of
   them may be filled with `0`, an average, a previous value, or an invented row. Show it as missing
   and let the consumer handle it. No value is invented to make a page or a test look complete.
7. **No «مباشر» and no "live" without proof.** The imported snapshot is not a live feed, and the
   exchange publishes its closing bulletin roughly an hour and a half after the close. Say what the
   data is and when it was captured; never imply a freshness the repository cannot prove.
8. **No secrets in the repository.** No tokens, keys, cookies, passwords, connection strings or
   personal credentials in code, data, workflows, docs, commit messages or PR bodies. Connections and
   credentials belong to the owner's machine (`.bruin.yml`, environment variables) and stay there.

## Data sources

- The registry `data/reference/source-permissions.json` is the single authority. Every registered
  source is currently closed for every use; that is deliberate.
- Gate every touch of a source through the CLI before you write code around it:

  ```sh
  node scripts/source-permission-gate.mjs --source <source-id> --use <collect|store|process|display|redistribute>
  node scripts/source-permission-gate.mjs --report
  ```

  Exit code 0 means allowed; exit code 3 means closed. A closed source is not a bug to route around.
- Approving a source for a use is a code change that carries retained written evidence (see
  `docs/SOURCE_PERMISSION_KEYS.md`). It is never a config toggle, and `prohibited` never flips.
- `docs/EGX_OFFICIAL_DATA_ACCESS_CHECKLIST.md` and `docs/FREE_EGX_DATA_SOURCE_STRATEGY.md` record what
  is known about each source. Read them before proposing a new one.

## Files you must not modify

- `data/legacy-snapshot/**` — an immutable imported snapshot. Its `manifest.json` states the
  governance: do not silently overwrite, do not add, do not re-import.
- `data/reference/source-permissions.json` — the rights registry. A change here needs evidence in the
  same commit and the owner's approval; never set a use to `approved` to make something run.
- `scripts/prepare-pages-publication.mjs` and `scripts/test-pages-publication-boundary.mjs` — the
  boundary between the repository and the published site. Changing it changes what the public sees.
- `docs/DECISIONS/**` — decision records are append-only. Add a new record; do not rewrite an old one.

## How to run the checks

Node 22, no `package.json`, no `npm install`: every script is a dependency-free `.mjs` using Node's
standard library. `.github/workflows/validate.yml` is the authoritative list of checks; run the same
commands locally.

The checks that guard the rules above:

```sh
node --check assets/app.js
node scripts/test-source-permission-gate.mjs
node scripts/test-audit-source-permission-evidence.mjs
node scripts/audit-source-permission-evidence.mjs --registry data/reference/source-permissions.json
node scripts/test-pages-publication-boundary.mjs
node scripts/test-build-pages-artifact.mjs
node scripts/test-control-center.mjs
node scripts/validate-data-contracts.mjs --examples
node scripts/test-data-center-page.mjs
```

For a change that touches an engine, also run the matching test next to it (for example
`node scripts/test-technical-engine.mjs`, `node scripts/test-backtest-engine.mjs`,
`node scripts/test-market-data-admission-gate.mjs`).

A failing check is information, not an obstacle: fix the code. Never delete, skip, loosen or rewrite
a test so that a change passes.

## Bruin pipeline

`bruin/` holds a governance-only pipeline. It reads the rights registry and produces one table of
source decisions; it must never carry prices, volume or index series. Validate it with:

```sh
bruin validate --fast bruin/
```

Running it needs a local DuckDB connection the owner sets up (`bruin/.bruin.yml.example`,
`docs/agents-setup.md`). The GitHub workflow for it is manual (`workflow_dispatch`) on purpose.

## Definition of done

- The change is on a branch, in a pull request, unmerged, with a short description of what changed
  and why.
- Every relevant check from `.github/workflows/validate.yml` passes locally, and the PR says which
  ones you ran.
- No file listed under "Files you must not modify" changed without the owner's approval.
- Nothing was deployed, published, subscribed to, or paid for.
- Anything you could not verify is stated plainly in the PR body instead of assumed.

## Language

Site copy is Arabic in the owner's own wording; keep it. Documentation and code comments are mixed
Arabic and English; match the file you are editing. Commit messages are short and factual.
