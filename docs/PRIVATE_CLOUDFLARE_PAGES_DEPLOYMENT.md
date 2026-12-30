# Private Cloudflare Pages deployment

**Status:** deployment scaffold only; no Cloudflare account, project, credentials, Access policy, market-data provider, or private deployment is configured by this document.

## Intended separation

- Keep the existing public GitHub Pages site unchanged.
- Deploy the same source-permission-filtered static artifact to a separate Cloudflare Pages project.
- Put Cloudflare Access in front of the private project's production `*.pages.dev` hostname and allow only the owner's email identity.
- Do not copy secrets, credentials, or private data into the public Git repository.
- This deployment does not create a market-data feed and does not make any source rights broader.

The private site initially contains the same publication-safe snapshot and application features as the public site. It must continue to label the snapshot's actual session date and must not call it live or 15-minute delayed data.

## One-time Cloudflare setup

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:888dffd09a65e572007761d12cd8c3902ca6f50a5667366416dbddb8df67ff4d -->

1. Create a Cloudflare account and open **Workers & Pages**.
2. Create a separate Direct Upload Pages project with `main` as its production branch, matching the workflow's `--branch main`:

   ```sh
   npx wrangler pages project create egx-intelligence-private --production-branch main
   ```

   For an existing project, check `result.production_branch` with the [Get Project API](https://developers.cloudflare.com/api/resources/pages/subresources/projects/methods/get/). If it differs from `main`, send `{"production_branch":"main"}` with the [Update Project API](https://developers.cloudflare.com/api/resources/pages/subresources/projects/methods/edit/) before running the workflow.
3. In **Zero Trust**, select the Free plan. Cloudflare currently lists a 50-user limit for this plan; one owner account is within that limit. See https://www.cloudflare.com/plans/zero-trust-services/.
4. In the Pages project, open **Settings → General → Enable access policy**.
5. In **Zero Trust → Access → Applications**, configure the production hostname as the exact `<project>.pages.dev` hostname (not a wildcard), and create an Allow policy for the owner's exact email address. Use a one-time PIN or a supported identity provider.
6. Return to **Settings → General** and select **Enable access policy** again to restore the wildcard Access application for `*.<project>.pages.dev`. Configure its Allow policy for the owner's exact email address. Keep both applications even if preview deployments are disabled: the wildcard covers deployment hash URLs, including the production deployment's hash URL, that the exact hostname policy does not cover.
7. After deploying, run the production and deployment hash URL acceptance checks below.

<!-- /coderabbit-ai-generated:v1 -->

Cloudflare's current Pages instructions for protecting `pages.dev` are at:
https://developers.cloudflare.com/pages/platform/known-issues/

Important: the Pages setting that protects preview deployments alone does not protect the production `*.pages.dev` hostname. Follow the documented exact-hostname configuration. If a custom domain is added later, create a separate Access application for that hostname as well.

## GitHub configuration

Add these repository settings without committing credentials:

- Actions secret `CLOUDFLARE_API_TOKEN`: a narrowly scoped API token with Cloudflare Pages edit permission for this account.
- Actions secret `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID.
- Actions variable `CLOUDFLARE_PAGES_PROJECT`: the exact Pages project name.

Then run **Actions → Deploy private EGX Intelligence to Cloudflare Pages → Run workflow**, selecting `main`.

The workflow is manual-only and refuses to deploy from a non-main ref. It runs the same publication-boundary checks and artifact builder used by the public Pages deployment before uploading the artifact. It does not change GitHub Pages or `main` content.

## Market-data boundary

A private login is an access-control measure, not a data licence.

- TradingView market data is display-only under its current terms. Do not scrape it, call undocumented endpoints, cache it as a local feed, or pass it into EGX Intelligence's screeners, indicators, models, alerts, risk engine, or decision logic. If a TradingView chart widget is later embedded, it must remain a separate human-readable display with its attribution intact and must not supply values to the app's engines. Recheck the widget-specific terms and EGX symbol availability before adding it.
- DataCedar is not approved as the platform's feed: the current source strategy records restrictive terms and inadequate EGX coverage for this purpose.
- EGXAPI remains blocked pending verified operator identity, data lineage, complete terms, and explicit rights.
- Official EGX/EGID access remains blocked for automated ingestion or display until the exact scope and permissions are documented.
- Never scrape a logged-in UI, hidden endpoint, or bypass a rate limit or access control.

A future 15-minute delayed feed requires a provider that explicitly permits automated collection, storage, processing by the platform, and private display for the intended account. Record each permission independently in `data/reference/source-permissions.json`; do not infer approval from a successful request or from the site being private.

## Acceptance checks

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:0751fb837136abddd897c6919efffac8cae570277bb4702733f2c659aa32e569 -->

- Public GitHub Pages URL remains reachable and unchanged.
- Private Cloudflare production URL challenges unauthenticated visitors and admits only the allowlisted owner identity.
- In a fresh private browser session, open the production deployment's hash URL (`<hash>.<project>.pages.dev`). Verify that Access challenges the unauthenticated request and that the allowlisted owner can sign in and reach the site.
- Private deployment artifact passes the same publication-boundary tests.
- Public and private URLs show the actual data session date and last update timestamp.
- No source is described as delayed by 15 minutes unless the source itself and measured publication delay establish that fact.
- No TradingView value enters the platform's automated data pipeline.
- No deployment is described as complete until a successful Cloudflare deployment and post-deployment access test are recorded.

<!-- /coderabbit-ai-generated:v1 -->
