# EGX issuer-event date-shift placebo audit

**As of:** 2026-12-28  
**Status:** exploratory falsification diagnostic; not causal inference or trading authority.

## Purpose

The curated issuer-event study currently admits only a small number of clean, descriptive event windows. This audit adds a same-ticker, same-calendar-year date-shift negative control so that ordinary ticker-specific movement can be compared with the event-window movement.

## Protocol

- Only events already admitted as \`descriptive_only\` by the issuer-event study are eligible. Confounded, unavailable, unverified-price-basis and reference-price-only events are not promoted into this control set.
- For each eligible event, candidate control dates are shifted by -60, -45, +45 and +60 exchange sessions on the same ticker.
- A control must be an exact ticker-traded session, have an exact EGX30 benchmark session, and remain in the same calendar year as the real event.
- The same -1 baseline and +0/+1/+5/+20 market-adjusted windows are calculated.
- A control is rejected if its +/-20-session window overlaps another registered same-ticker event or a research-exclusion window.
- Aggregate event-level comparisons require at least two available placebo controls for the specific outcome window.

## Interpretation limits

This is a deterministic date-shift negative control, not a randomized experiment. The empirical upper-tail fraction is not a p-value. Same-ticker dates can still differ in market regime, liquidity, volatility and unobserved news. The manually curated event register is incomplete, the EGX30 benchmark is a price index rather than a total-return index, and daily bars cannot establish intraday information timing.

No p-values, causal claims, event rankings, BUY signals, forecasts or production eligibility are created. A small or empty control sample is reported as insufficient rather than relaxed by using cross-year or confounded dates.

## Acceptance tests

The synthetic regression fixture verifies:
- exact same-year ticker-session controls;
- deterministic shifts and output;
- exclusion of placebo windows overlapping other registered issuer events;
- per-window minimum control counts before aggregate comparison;
- no p-value or production-eligibility field.
