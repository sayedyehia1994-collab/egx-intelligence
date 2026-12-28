# Integrated decision gate — fundamental and technical evidence

## Purpose

The decision engine must not treat a strong technical setup as a complete investment case. Technical evidence, source-backed fundamental assessment, forecast evidence and market-data quality are separate required dimensions.

This change adds a mandatory fundamental-evidence gate to the existing research decision contract. It does **not** invent a blended score or financial-health classification.

## Fundamental registry input

The eighth argument to `EGXDecisionEngine.evaluate(...)` is a ticker-keyed registry. A ticker passes only when its record includes:

- `status: "validated"` and `qualityStatus: "pass"`;
- `sourceBacked: true`, meaning the assessment is based on admitted issuer statements, not scanner-only ratios;
- `canonicalInstrumentId` matching the separately verified ticker-master identity;
- all three primary statement types (income statement, balance sheet and cash flow), an audited/reviewed status, and at least one HTTPS source URL;
- `publicationDate` and `periodEnd` in ISO date form, with `periodEnd <= publicationDate <= decision session`;
- `reportingBasis` equal to `consolidated` or `standalone`, plus a supported annual/interim `periodKind`;
- `currency: "EGP"`;
- a positive integer `metricCount`;
- an explicit empty `blockingFlags` array.

Missing registry entries, post-decision disclosures, scanner-only data, unvalidated assessments, or unresolved blocking flags fail closed.

## Why this is a gate, not a weighted score

The current admitted statement sample covers only four issuers and includes both consolidated and standalone bases. It is not enough to derive a defensible market-wide fundamental score or sector-relative ranking. The upstream fundamental assessment must first establish its own source, period, basis, accounting quality and comparability. The decision engine consumes that validated result without conflating it with the technical setup score.

## Decision dimensions

The final eligibility contract keeps these dimensions independently visible:

1. Fundamental assessment — source-backed, point-in-time and comparable.
2. Technical setup — explainable price/volume evidence and technical risks.
3. Forecast — calibrated horizon-specific positive gross price-return expectancy.
4. Data and identity — freshness, ticker identity, price/corporate-action basis and quality gates.

All are required for eligibility. A pass in one dimension cannot compensate for a failure in another. This is a research gate, not a broker order or an authorization to trade.

## Validation

`scripts/test-decision-engine.mjs` covers missing fundamentals, scanner-only inputs, post-decision and impossible publication dates, incomplete statement sets, identity mismatches, unaudited inputs, blocking accounting flags, and the fully passing integrated case. Existing long-only and no-short-selling policy remains unchanged.
