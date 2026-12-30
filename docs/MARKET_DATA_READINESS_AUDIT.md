# EGX Market Data Readiness Audit

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:c434aba32d58925a4058bb66c2d65a492247a06a2e83197ca53415b9a75c426c -->

Run:

```sh
node scripts/audit-market-data-readiness.mjs > /tmp/egx-market-data-readiness.json
node scripts/test-market-data-readiness.mjs
```

The audit writes JSON to standard output. The command above saves it outside the repository. It compares the source catalogue with the independent permission registry and retained permission evidence. It explicitly reports missing collection, storage, processing and display approvals, unverified automation, prohibited terms, unverified storage or display rights, permission evidence errors and the absence of an attested production adapter.

<!-- /coderabbit-ai-generated:v1 -->

This is a diagnostic only. It does not call providers, scrape public pages, fetch prices, change permissions, or publish a market session. A free API tier, public webpage, open-source client licence, or visible quote is not itself a licence to collect, retain, process or redisplay exchange data.

A source can become production-eligible only after written project-specific rights evidence is retained and verified, the exact approved uses are recorded, a provider adapter is implemented, and coverage/session/identity/corporate-action checks pass. Until then, the platform must continue to say that prices were not fetched.
