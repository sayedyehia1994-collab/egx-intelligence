# Copilot instructions for EGX Intelligence

These instructions apply to every Copilot suggestion, chat answer, coding-agent task and pull request
in this repository. `AGENTS.md` carries the same rules for other agents; if the two ever disagree,
stop and ask the owner instead of picking one.

## The repository

Static Arabic research site for the Egyptian Exchange (`index.html`, `assets/`) plus the Node 22
scripts in `scripts/` that build and audit its JSON data. No `package.json`, no dependencies, no
build step: `.mjs` files using Node's standard library only. This is analysis tooling, not a trading
system; there is no broker, order routing or portfolio execution.

## Rules Copilot must follow in every answer and every change

1. **Never merge to `main`, never suggest merging, never enable auto-merge.** Work goes on a branch
   (`<area>/<short-topic>-<yyyy-mm-dd>`) and into a pull request for the owner to review.
2. **Never deploy or publish.** Do not edit or trigger `.github/workflows/pages.yml`, and do not
   propose Pages, Vercel or Worker deploys. `scripts/prepare-pages-publication.mjs` is the boundary
   between this repository and the public site.
3. **Never add a paid dependency, subscription, API key or hosted service.** Free and already-present
   only. If a task seems to need one, say so and stop.
4. **Never use TradingView data in an engine.** `tradingview_market_data` is `prohibited` for all
   uses in `data/reference/source-permissions.json`; `data/legacy-snapshot/screener.json` is a
   TradingView scanner snapshot and is reference material only.
5. **Public visibility is not a publishing right.** The registry decides what may be collected,
   stored, processed, displayed or redistributed. Gate with
   `node scripts/source-permission-gate.mjs --source <id> --use <use>`; exit 3 means closed.
6. **Missing data is not zero.** Never fill a gap with `0`, a mean, a carried-forward value or an
   invented row, and never write code that does.
7. **No «مباشر» or "live" claims without proof.** The snapshot is not a live feed; the exchange's
   closing bulletin arrives about an hour and a half after the close.
8. **No secrets.** No tokens, keys, cookies, passwords or personal credentials in code, data,
   workflows, docs or examples. Use environment variables and leave the value to the owner.
9. **Changes to which stocks appear** (filters, ranking, signal meaning, entry / stop / target rules)
   require the owner's explicit written approval. Prepare the change and ask; do not decide it.

## Do not modify

- `data/legacy-snapshot/**` (immutable imported snapshot)
- `data/reference/source-permissions.json` (rights registry: approvals need retained evidence)
- `scripts/prepare-pages-publication.mjs` and `scripts/test-pages-publication-boundary.mjs`
- `docs/DECISIONS/**` (append-only decision records)

## Testing

`node --check <file>` for syntax, then the matching test script. The authoritative list is
`.github/workflows/validate.yml`; the fastest useful subset is:

```sh
node --check assets/app.js
node scripts/test-source-permission-gate.mjs
node scripts/test-audit-source-permission-evidence.mjs
node scripts/test-pages-publication-boundary.mjs
node scripts/test-control-center.mjs
node scripts/validate-data-contracts.mjs --examples
```

Never delete, skip or loosen a test to make a change pass.

## Style

- Match the file you edit: Arabic UI copy in the owner's wording, English for identifiers.
- Plain Node: `node:fs/promises`, `node:path`, `node:assert/strict`. No new packages.
- Prefer an explicit failure (throw, non-zero exit) over a silently empty result.
- Keep pull requests small, and state in the description which checks you ran and what you could not
  verify.
