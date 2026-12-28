# Stock Behavioral Fingerprint — Research Specification

**Status:** proposed research module; not a production feature or trading signal  
**Scope:** independent per-instrument price/volume behavior research, complementary to fundamental and technical analysis  
**Decision gate:** implement only after data eligibility and leakage-safe validation are demonstrated

## 1. Research question

Does an individual EGX-listed instrument exhibit repeatable, measurable behavior around volatility-normalized price regions and recurring market states that adds information beyond simple technical indicators, sector behavior, and the broad market?

Examples to test—not assumptions:
- Repeated rejection or reversal near a historically observed price region.
- Repeated support-like reactions after declines.
- Breakout follow-through versus failed-breakout frequency.
- Typical duration and magnitude of advances, declines, consolidations, and retests.
- Whether volume, volatility, liquidity, market regime, or sector regime changes these outcomes.

A visually recurring chart pattern is not evidence of predictive value. The module must be allowed to conclude that a ticker has no stable fingerprint or insufficient history.

## 2. Separation from existing engines

- Keep this as a separate research module. Do not replace or modify the existing fundamental, technical-indicator, factor-discovery, strategy, or portfolio engines.
- Do not feed its outputs into rankings, forecasts, alerts, portfolio weights, or BUY/SELL decisions until a separate approval gate is passed.
- A technical setup cannot override weak fundamentals or failed data-quality gates; this module is descriptive evidence only.
- Preserve the existing raw source records and adjustment policy. Never repair or adjust source prices inside this module.

## 3. Data eligibility and point-in-time rules

Before an observation is eligible, require:
1. A stable instrument identity for the observation date, not only a current ticker string.
2. A documented OHLCV source and immutable source reference.
3. A known raw-versus-adjusted price basis and a reconciled corporate-action history for the entire measurement window.
4. Valid, paired OHLCV/index arrays, positive finite prices, non-negative finite volume, valid high/low/close relationships, unique chronological dates, and an explicit EGX trading calendar.
5. A point-in-time universe that retains delisted securities and does not silently introduce survivorship bias.
6. Explicit liquidity and stale-session diagnostics. Sparse trading must not be interpreted as a long consolidation or a reliable rejection zone.

If any requirement is unresolved, mark the affected ticker/window `ineligible` or `review_required`; do not silently omit it from denominators. Report expected, loaded, eligible, excluded, and reason-coded counts.

## 4. Volatility-normalized regions

Do not use fixed EGP price bands across securities or across distant historical periods.

Candidate region construction for research comparison:
- Normalize price distance by a trailing volatility scale available at time t (initial candidate: ATR in price units; compare with rolling standard deviation of returns).
- Detect local extrema using only bars that would have been observable at the time. A pivot requiring later bars becomes available only after the confirmation delay; never backdate its availability.
- Cluster confirmed extrema into price regions using a predeclared normalized-distance rule.
- Freeze region boundaries at the decision timestamp. Do not recalculate historical boundaries using future extrema.
- Track touches, distinct visits, spacing between visits, reaction direction, reaction magnitude, time to reaction, time to revisit, and decisive closes through the region.
- Treat nearby consecutive bars as one visit/event, not multiple independent touches. Use a predeclared cooldown/separation rule.
- Compare alternative region algorithms and parameters on development data only; freeze the chosen method before validation and holdout evaluation.

No level becomes “strong” solely because it has many touches. Repeated tests can weaken a region, and observations are dependent.

## 5. Event definitions to pre-register

Each event must have an exact timestamp, feature-availability timestamp, event type, price region, volatility scale, and outcome horizon.

Candidate event classes:
- `support_reaction`: price enters a pre-existing lower region and subsequently moves upward by a predeclared volatility multiple before breaching a predeclared downside threshold.
- `resistance_rejection`: price enters a pre-existing upper region and subsequently moves downward by a predeclared volatility multiple before breaching the upside threshold.
- `breakout`: a close crosses a pre-existing region by a predeclared normalized margin.
- `breakout_success` / `breakout_failure`: classified only after a fixed forward horizon or a predeclared barrier outcome; never use future data to label the signal itself.
- `range_persistence`: price remains within frozen boundaries for a fixed horizon, with explicit rules for gaps and stale sessions.
- `cycle_phase`: optional descriptive classification of advance, decline, range, and transition phases, with causal/online detection rules.

Definitions, thresholds, cooldowns, and horizons must be fixed before opening validation or holdout results. If many definitions are explored, record the full search space and correct for multiple testing.

## 6. Per-ticker fingerprint measurements

For each ticker and eligible historical window, report:
- Region count and normalized width; touch count and distinct-visit count.
- Reaction probability with confidence interval, conditional on the event definition.
- Median and distribution of favorable/adverse excursion, normalized by ATR.
- Median time-to-reaction and time-to-revisit, with censored observations handled explicitly.
- Breakout follow-through and failure rates at fixed horizons.
- Range duration, trend duration, and transition frequency.
- Volume ratio/turnover behavior around events, with missing and stale volume kept explicit.
- Sensitivity by volatility regime, liquidity bucket, broad-market regime, and sector regime.
- Effective sample size and dependence warnings; do not present raw touch counts as independent trials.

Use uncertainty intervals and minimum-sample rules. Shrink noisy ticker-level estimates toward sector/market baselines where appropriate; expose the prior and method. If sample size is insufficient, report `insufficient_evidence`, not a probability estimate dressed as certainty.

## 7. Validation protocol

Use chronological, point-in-time evaluation:
- Development: earliest eligible history; design event rules and select parameters here.
- Validation: later contiguous period; select among pre-registered alternatives and freeze all settings.
- Untouched holdout: latest contiguous period, opened once after the protocol is frozen.
- Prefer rolling/walk-forward folds for stability checks; purge overlapping event/outcome windows and apply an embargo where labels can overlap.
- Never randomly shuffle time-series observations.
- Ensure all features, regions, sector classifications, and market-regime inputs are available as of the event timestamp.
- Use only the historical instrument universe valid at that timestamp.

Required comparisons:
1. Naive/base-rate event outcomes.
2. Market benchmark conditional outcomes.
3. Sector benchmark conditional outcomes.
4. Existing technical-indicator baseline using the same timestamp, universe, horizon, and execution assumptions.
5. A shuffled/permuted or block-bootstrap null that preserves relevant serial dependence as far as practical.

Report confidence intervals, sample sizes, effect sizes, calibration where probabilistic outputs are used, and sensitivity to parameters. Correct for multiple comparisons and disclose every tested variant. A positive in-sample result is not sufficient.

## 8. Economic value test — separate from descriptive validity

Only if the descriptive signal survives holdout tests may a later, separately reviewed experiment evaluate a strategy:
- Entry no earlier than the next realistically executable session/price.
- Include EGX commissions, taxes/fees where applicable, spread, slippage, market impact, liquidity/participation constraints, price limits, suspensions, and unavailable fills.
- Use conservative stop/target ordering when intraday path is ambiguous.
- Report gross and net returns, expectancy, hit rate, drawdown, turnover, exposure, capacity, and benchmark-relative results.
- Compare against the same existing strategy baseline and a no-signal baseline.
- Do not use the same holdout repeatedly for tuning.

This research specification does not authorize trading signals or production eligibility.

## 9. Output contract proposal

A future report should include:
- `schema_version`, `asof`, source/provenance, methodology version, and frozen parameter set.
- Per-ticker eligibility state and reason codes.
- Per-ticker fingerprint metrics with sample sizes, uncertainty intervals, and validation-period labels.
- Market/sector comparison and baseline deltas.
- Data exclusions, stale/liquidity warnings, corporate-action status, and multiple-testing disclosure.
- Explicit status such as `research_only`, `insufficient_evidence`, `failed_validation`, or `validated_descriptive_edge`.

Do not expose a BUY/SELL field in the initial schema.

## 10. Implementation sequence and acceptance gates

1. **Audit inputs:** verify the actual historical OHLCV contract, identity coverage, delisted history, calendar, liquidity, and corporate-action basis.
2. **Pure event engine:** implement causal pivot confirmation, volatility-normalized clustering, distinct-visit logic, and event labels with synthetic fixtures.
3. **Leakage tests:** prove that appending future bars cannot change features/regions previously available at earlier timestamps; verify pivot confirmation delays and frozen thresholds.
4. **Research report:** produce coverage and descriptive metrics without changing existing platform outputs.
5. **Historical validation:** execute chronological folds, benchmark comparisons, dependence-aware uncertainty, and multiple-testing controls.
6. **Independent review:** only after reproducible out-of-sample evidence, decide whether to retain, revise, or reject the module.

Acceptance requires deterministic tests for look-ahead leakage, corporate-action exclusions, missing/invalid OHLCV, duplicate dates, sparse histories, stale sessions, delisted instruments, overlapping events, and insufficient sample sizes.

## 11. Explicit non-goals

- No promise that stock behavior repeats.
- No hard-coded price levels or guaranteed support/resistance.
- No automatic price adjustment or data imputation.
- No BUY/SELL recommendations, price targets, or portfolio actions.
- No replacement for fundamental analysis, technical analysis, or existing backtests.
- No promotion of a module based on attractive charts or in-sample hit rates alone.


## 12. Descriptive outcome aggregation prototype

The prototype may aggregate completed forward labels by ticker, event side, and horizon. The report contract keeps:
- Total visits, completed observations, and censored observations separately.
- Favorable close-return rate, defined strictly as directional terminal close return greater than zero among completed observations only.
- Mean and median directional close return, favorable excursion, and adverse excursion.
- An `insufficient_evidence` status below a configurable minimum completed sample; this is a sample-size gate, not a claim of statistical significance.
- Null estimates when no outcomes are complete; censored observations are never imputed as zero.

These are descriptive summaries only. Confidence intervals, dependence-aware effective sample size, market/sector conditioning, benchmark comparisons, multiple-testing correction, and chronological holdout validation remain required before any claim of a repeatable edge. The prototype does not currently calculate those inferential statistics or produce a ticker ranking.


## 13. Chronological partition helper prototype

The prototype now includes `splitChronologicalEvents` to create contiguous development, validation, and holdout partitions without random shuffling. It assigns already-causal events by their event-bar index, supports frozen explicit boundary indices and an embargo after partition boundaries, and excludes any event whose configured maximum forward-label horizon would cross its own partition boundary. Frozen boundaries prevent later appended observations from silently moving the development/validation cutoffs. Exclusions carry reason codes and remain visible.

This is a partitioning utility only: it does not select parameters, calculate inferential statistics, certify data eligibility, or establish a predictive edge. The underlying history remains available for causal feature warm-up; embargo bars exclude event assignment, not historical observations from indicator calculation. The final holdout must remain untouched until event definitions and parameters are frozen.
