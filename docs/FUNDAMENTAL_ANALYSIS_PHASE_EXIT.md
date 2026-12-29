# Fundamental analysis phase — completion and coverage gate

## What is implemented

The fundamental-analysis foundation is implemented as a source-evidence pipeline, not as a scanner-ratio score:

1. Financial statements are admitted only through the normalized statement contract with source URL, retrieval/publication dates, instrument identity, reporting period, basis, currency, unit scale, audit/review status, line-item values/states and page provenance.
2. The metrics engine calculates guarded profitability, liquidity, working-capital, leverage and cash-flow ratios. ROA/ROE require explicit average-balance and attributable-profit inputs. Unsupported values remain unavailable.
3. The financial reconciliation layer checks the balance-sheet equation, cash-flow cash bridge and declared operating-cash-flow reconciliations. A review or unavailable result is not silently converted to pass or zero.
4. The fundamental assessment registry requires a complete income statement, balance sheet and cash-flow statement for the same instrument, period, reporting basis, currency, scale and assurance status.
5. The integrated decision engine now requires point-in-time source-backed fundamental evidence in addition to identity, market-data quality, technical evidence and calibrated forecast evidence. A technical setup alone cannot pass the decision gate.
6. The coverage index and Fundamentals page expose missing statements, unverified identities and quality/comparability blockers rather than hiding them or manufacturing a financial score.

## Current measured coverage

The committed coverage index is reproducible from the ticker master and fundamental assessment registry.

- 299 symbols exist in the current scanner-derived ticker master (snapshot session 2026-12-24). This is **not** the official EGX listed-securities directory and must not be described as the complete EGX universe.
- Four source-backed FY2025 statement bundles are currently admitted: ETRS, TMGH, FWRY and BONY.
- Zero ticker-master identities are currently verified against official EGX instrument identifiers.
- Zero fundamental assessments currently pass all identity and financial-quality gates.
- The four existing statement bundles remain blocked for identity reconciliation and unresolved source-quality/comparability flags.
- The remaining 295 scanner symbols have no admitted primary statement bundle in this repository.

The legacy scanner ratio snapshot is not an audited-statement substitute. Its values remain reference-only and must not be promoted into source-backed fundamental assessments.

## Phase exit decision

**The fundamental calculation, evidence-validation, reconciliation and decision-gating foundation is ready for the technical-analysis development phase.** Technical research can proceed against this contract, and the integrated decision gate remains closed whenever fundamental evidence is missing or unverified.

This is not a claim that full-market fundamental coverage is complete, that all 268 official EGX securities have been mapped, or that any company has passed the fundamental investment gate. Market-wide coverage remains a separate data-acquisition and source-permission workstream.

## Remaining data work

- Capture and validate the complete official EGX listed-securities directory and reconcile ticker/ISIN identity.
- Admit the latest quarterly, half-year, nine-month and annual source statements for each issuer, keeping consolidated and standalone periods separate.
- Review statement publication timestamps, auditor/reviewer status, source-page provenance, units, accounting comparability and corporate actions.
- Expand issuer-specific line-item mappings only when source labels and values are verified.
- Add sector-appropriate peer comparisons and valuation metrics only when market capitalization, share counts, debt/cash and matched-date prices are source-backed.
- Preserve missing, stale, restated, unverified and conflicting data as explicit states.

## Safety boundary

No BUY/SELL recommendation, execution, short selling, leverage or automated trading authorization follows from this phase. Fundamental assessments are evidence summaries, not fair-value opinions. A future quality pass must not bypass the independent market-data, corporate-action, identity and model-validation gates.
