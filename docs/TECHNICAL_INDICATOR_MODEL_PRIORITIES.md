# Technical indicator and chart-model priority framework

## Purpose

Prioritize the technical-analysis research backlog without pretending that a famous indicator is automatically predictive. "Strongest" is an empirical, universe- and horizon-dependent result. This framework defines the candidates to implement and the tests required before any candidate can be called useful on EGX equities.

This is a research prioritization document, not a production approval or trading recommendation.

## Tier 1 — core, complementary evidence

These are the first families to combine because they describe different market dimensions. They are not additive votes when they are mathematically or economically redundant.

| Dimension | Priority candidates | Primary question | Guardrail |
|---|---|---|---|
| Trend direction | EMA 20/50/200, SMA 50/200, moving-average slope and alignment | Is price trending, and on what horizon? | Compare against simple price/return baselines; do not count SMA/EMA crossovers as independent evidence. |
| Trend strength / regime | ADX with +DI/-DI, confirmed swing structure (HH/HL/LH/LL), Aroon | Is the trend directional or range-bound? | ADX is non-directional; use DI/structure for direction. |
| Momentum | RSI(14), MACD(12,26,9), ROC; Stochastic as a range-regime companion | Is momentum strengthening, weakening, or diverging? | RSI, Stochastic, ROC and MACD overlap; select/regularize rather than stacking correlated votes. |
| Volatility / risk | ATR(14), normalized ATR, Bollinger bandwidth and %B, realized volatility | Is volatility expanding or contracting, and how large are moves? | Volatility is not direction. OHLC estimators require valid raw/adjusted price basis. |
| Participation / money flow | Relative volume, CMF(20), MFI(14), OBV slope | Is price movement accompanied by volume participation? | Volume quality, stale prints, block trades and corporate actions can distort these measures. |
| Price structure | Confirmed pivots, support/resistance zones, breakout/retest, failed breakout | Has price actually changed structure? | Pivots must be confirmed without future leakage; breakout levels must be known at decision time. |

For the implemented upward-breakout lifecycle, a retest is recorded only after a post-breakout bar closes back above the previously confirmed resistance and its low remains within a symmetric ATR-scaled tolerance band around that level. A deeper undercut is not silently classified as a successful retest; the lifecycle remains awaiting a valid retest or a separately observed failure/expiry. These are descriptive event definitions, not trade instructions.

| Relative strength | Stock/EGX benchmark and stock/sector ratios, Mansfield-style RS | Is the stock leading its benchmark/sector? | Requires point-in-time benchmark constituents, sector mapping and survivorship controls. |

## Tier 2 — high-value specialist candidates

Implement and test after the Tier 1 foundation is stable:

- Trend following: Supertrend, Parabolic SAR, HMA, DEMA/TEMA, Keltner channels, Donchian breakouts, Ichimoku cloud regime.
- Momentum: StochRSI, PPO, TRIX, Ultimate Oscillator, TSI, KST, Fisher Transform, Chande Momentum Oscillator.
- Volume: Chaikin Oscillator, Force Index, Ease of Movement, Volume Price Trend, VWMA.
- Volatility: squeeze (Bollinger/Keltner), Chandelier Exit, historical volatility and range estimators.
- Market participation: advance/decline line, percentage above moving averages, new highs/lows, up/down volume and sector rotation.

Each candidate must show incremental value beyond the Tier 1 baseline. More indicators do not imply more information.

## Tier 3 — structural and named chart models

### Models to prioritize for deterministic implementation

1. Trend pullback and continuation: higher-high/higher-low or lower-high/lower-low structure, pullback to a pre-existing trend zone, then confirmed resumption.
2. Range breakout and retest: objectively bounded range, close beyond the boundary, retest/hold or failed-breakout classification.
3. Volatility contraction to expansion: objectively defined squeeze followed by range expansion and volume participation.
4. Relative-strength leadership: persistent outperformance versus EGX and sector peers, with liquidity and breadth context.
5. Classical formations: double/triple top and bottom, head-and-shoulders/inverse, ascending/descending/symmetrical triangles, flags, pennants, wedges, rectangles, channels, cup-and-handle, rounding bases/tops and broadening formations.
6. Wyckoff event candidates: spring, upthrust, tests, sign of strength/weakness and accumulation/distribution phases. Keep subjective phase labels separate from measurable events.
7. Japanese candlestick confirmations: engulfing, stars, tweezers, soldiers/crows and continuation patterns only as context/confirmation, not standalone forecasts.

### Research-only / high-subjectivity schools

- Elliott Wave: preserve alternate counts and ambiguity; no single forced count.
- Harmonic patterns (Gartley, Bat, Butterfly, Crab, Shark, Cypher): exact ratio tolerances, pivot confirmation and parameter-sensitivity tests required.
- Fibonacci retracements/extensions: levels are derived from already-confirmed pivots; test whether they add value beyond generic retracement levels.
- Gann, Andrews Pitchfork, Market Profile/TPO, Volume Profile and Auction Market Theory: require clear operational definitions and suitable data. Intraday profile/order-flow tools must not be inferred from daily OHLC.
- Heikin-Ashi, Renko, Kagi, Point & Figure and range bars: synthetic chart transforms only; never treat transformed values as executable market prices.

## Tier 4 — data-dependent candidates

VWAP and anchored VWAP, volume-at-price / POC / VAH / VAL, footprint, bid-ask delta, order-book imbalance, opening-range statistics, intraday seasonality and non-time bars require licensed, timestamped intraday trades/quotes or order-book data. If those inputs are unavailable or rights are unverified, mark them unavailable; do not manufacture proxies from daily candles and label them as the real measure.

## Model-combination architecture

Use a small number of orthogonal evidence groups:

1. Regime: trend / range / high-volatility / low-volatility.
2. Direction and structure: trend alignment, swing structure and confirmed levels.
3. Momentum: one primary momentum family plus optional divergence.
4. Participation: relative volume plus one money-flow family.
5. Risk: ATR/normalized volatility and liquidity/price-quality gates.
6. Relative strength: benchmark and sector leadership when point-in-time mappings exist.
7. Pattern confirmation: candle or chart pattern as a conditional feature, never a mandatory standalone vote.

Do not sum every indicator as if independent. Group correlated features, inspect rank correlations and feature ablations, and compare each group against a simple baseline. The model must be allowed to abstain when data quality, liquidity, corporate-action basis or history is insufficient.

## Required empirical tournament

Every candidate indicator or model is tested with the same reproducible protocol:

- Point-in-time universe and ticker/ISIN identity; delisted names and historical constituents must not disappear from the sample.
- Verified corporate-action and raw/adjusted-price basis. Quarantine unresolved splits, rights issues, dividends and symbol changes.
- Strict chronological, walk-forward train/validation/test splits; no random row split and no future-confirmed pivot leakage.
- Prefix invariance: the output at date t must be unchanged when later bars are appended.
- Event-time discipline: signals are formed only after the relevant close/confirmation; execution assumptions use the next realistically available price, never the same close by default.
- EGX-specific liquidity, stale-price, price-limit, suspension, spread and turnover filters; report results by liquidity and sector cohorts.
- Include commissions, taxes, spread, slippage, market impact and realistic position constraints when evaluating a strategy. No short selling is permitted in the strategy layer.
- Compare with buy-and-hold, simple trend baseline, cash/no-position baseline and shuffled/label-permutation controls where appropriate.
- Report net return, excess return, Sharpe/Sortino, maximum drawdown, Calmar, turnover, exposure, trade count, hit rate, payoff ratio, tail loss, capacity and coverage. Hit rate alone is not a quality metric.
- Correct for multiple testing (for example, a predeclared primary family with BH-FDR) and preserve a final untouched holdout. Report all attempted variants, not only winners.
- Test parameter stability, subperiod stability, sector/liquidity stability, and feature ablations. A candidate that only works at one narrow parameter is not robust.
- Publish confidence intervals and sample counts; a result with too few independent events remains inconclusive.

## Promotion gates

- **Catalogued:** definition and data needs documented.
- **Implemented:** deterministic formula/model with unit tests and explicit missing-data handling.
- **Research-valid:** no leakage, prefix-invariant, point-in-time inputs and reproducible outputs.
- **Empirically supported:** beats the predeclared baseline out of sample after costs and multiple-testing correction, with stable behavior and adequate coverage.
- **Production eligible:** additionally requires source rights, corporate-action reconciliation, identity verification, market-data quality, operational monitoring and explicit governance approval.

No candidate is promoted merely because it is popular, visually persuasive, or has a high in-sample win rate.

## Initial priority order for EGX research

1. ADX/DMI + confirmed swing structure + EMA/SMA trend alignment.
2. ATR/normalized ATR + volatility expansion/contraction.
3. Relative volume + CMF/MFI/OBV as alternative participation measures.
4. RSI or MACD as a single primary momentum family, with ablation against the other.
5. Confirmed breakout/retest and failed-breakout models.
6. Stock/sector/EGX relative strength and breadth, once point-in-time mappings are available.
7. Candlestick and classical chart patterns as contextual confirmations.
8. Wyckoff event candidates and more subjective schools only after objective event definitions and independent validation.

This is an implementation/testing order, not a claim that these methods have already demonstrated predictive edge on EGX.

## Current known limitations

The existing EGX technical research artifacts previously showed unresolved corporate-action basis, incomplete point-in-time universe/identity verification and no statistically confirmed primary factor family after multiple-testing correction. Therefore this priority list cannot be read as an endorsement of live trading or production decisions. All outputs remain research-only until the promotion gates are met.


## EGX research checkpoint — 2026-12-29

The completed central research bundle loaded all 15 required artifacts, but explicitly remains `complete_research_bundle_not_strategy_approval`. The bundle reports no untouched holdout: 2019–2022 is development, 2023 is validation, and 2024–2026 is previously viewed diagnostic data. It does not authorize production eligibility, buy signals, short selling, leverage or automation.

### What the current evidence says

- The factor-discovery input contains 264 ticker files and 345,423 observations, with 18 short-history tickers. The 20-bar feature windows are not uniformly fresh: 40,634 observations span more than 35 calendar days and 70,102 have an interbar gap over five days. The 200-bar SMA window has a median calendar span of 302 days and a 95th percentile of 439 days. Bar-count lookbacks must therefore not be treated as fixed calendar horizons.
- No single indicator is stable across periods. For example, the volatility-20 top-versus-bottom quintile spread was +1.4249 percentage points in development and +1.5501 in 2023 validation, but -0.0234 in the previously viewed 2024–2026 diagnostic. The top-quintile average return in that diagnostic was 0.8202%, below the bottom-quintile 0.8436%.
- Momentum-20 showed +0.9088 points of development spread, -2.2281 in validation and +0.3784 in the previously viewed diagnostic. This is not a stable monotonic result.
- A three-feature momentum/RSI/volume candidate had a 2023 validation sample of 8,529 observations and average five-bar return of 1.6159%, with 1,421 non-overlapping observations averaging 1.8329%. This is exploratory conditional separation, not proof of a tradable edge: the later diagnostic period was already viewed and there is no untouched holdout.
- The strongest two-factor validation interaction in the current report was ATR% plus 20-bar volatility (1.4204-point high-high versus low-low spread). This is a validation ranking only and does not establish persistence in an unseen period.
- A 1,000,000 EGP, ten-slot, five-traded-bar portfolio simulation of the momentum/RSI/volume candidate returned +36.6379% in 2023 at an illustrative 10 bps per side, versus +36.7714% for its supplied baseline; maximum drawdown was -24.5733% versus -20.6387%. Excluding extreme-move windows reduced the candidate's 2023 result to +11.28%; at 25 bps per side the same exclusion variant was -2.615%, and at 50 bps per side even the raw candidate was -4.0138%. This exposes material sensitivity to extreme observations and costs.
- The simulation uses close-price entry/exit assumptions, has no verified EGX total-return benchmark, and is not a live execution model. Its 2024–2026 performance is diagnostic only, not independent validation.

### Research consequences

1. Keep ADX/DMI, EMA/SMA, ATR, volume and momentum as complementary descriptive features, not as a stacked vote or proven ranking.
2. Prioritize data freshness, point-in-time issuer/universe identity, corporate-action price basis, extreme-move quarantine and realistic execution-cost modelling ahead of adding more indicators.
3. Do not promote volatility, RSI, momentum or the current multi-factor candidate on the basis of 2023 validation or previously viewed 2024–2026 diagnostics.
4. Require a genuinely untouched chronological holdout and a verified EGX total-return benchmark before any predictive or portfolio-superiority claim.
5. Keep all current model outputs research-only. The strategy layer remains long/cash only; no short-selling, leverage or automation is authorized.


## Implementation checkpoint — EMA and MACD core indicators (2026-12-30)

The technical research engine now adds deterministic EMA and MACD calculations alongside the existing SMA, RSI, ATR, ADX/DMI, CCI and relative-volume features. EMA is seeded with the first-period simple average, then applies alpha = 2/(period+1). MACD is defined as fast EMA minus slow EMA, with an EMA signal line and histogram. Warm-up values remain null until enough observations exist; the implementation uses only current and prior closes. The unit suite checks exact seed/warm-up behavior, known small-series outputs, invalid parameters and prefix invariance. These additions are implementation-level only: they do not demonstrate predictive value on EGX, certify data rights or corporate-action basis, or authorize live decisions.

The unified descriptive context also exposes EMA 20/50/200 alignment and MACD zero-line/signal-line relationships as separate descriptive fields. These do not become independent votes, composite scores or trading instructions; the original SMA-based alignment remains available for continuity and comparison.


## Implementation checkpoint — CMF, MFI and OBV participation measures (2026-12-30)

The technical engine now includes deterministic Chaikin Money Flow (CMF), Money Flow Index (MFI), On-Balance Volume (OBV), and an OBV change over a configurable prior-bar interval. CMF uses the close-location multiplier and rolling money-flow volume divided by rolling volume; zero-range bars contribute zero, and zero total volume yields null. MFI uses typical-price volume flows over price changes; equal typical prices contribute neither positive nor negative flow, and a fully flat flow window is 50. OBV starts at zero, adds/subtracts current-bar volume according to close direction, and remains null from the first missing-volume observation onward rather than silently resuming a broken cumulative series. Rolling measures return null when required inputs are unavailable. These are descriptive research features only; they do not identify institutional activity or establish an EGX predictive edge.


## Implementation checkpoint — confirmed swing structure (2026-12-30)

The engine now identifies unique local high/low pivots using configurable left/right bar windows. A pivot is emitted only on the bar that completes its right-side confirmation window. Each event retains both pivotDate (the historical extreme) and confirmationDate (the earliest time it is knowable); downstream consumers must use confirmationDate for event timing. Equal adjacent extremes are not promoted to unique pivots. The latest two confirmed highs and lows support descriptive HH/HL, LH/LL and mixed structure labels. These labels are not backdated signals and do not imply predictive value.


## Implementation checkpoint — confirmation-aware upward breakout lifecycle (2026-12-30)

The technical engine now tracks upward resistance breaks, retests, failed breaks and post-retest continuation. A resistance level is eligible only when it was confirmed before the current bar. Breakouts require a close crossing above resistance plus an ATR-scaled buffer; retests require a later low to revisit the ATR-scaled tolerance zone while closing back above the level; continuation requires a later close above the original breakout-bar high. A close at or below resistance marks a failed breakout. Candidate lifecycles expire after a configurable bar window. Events are emitted on the bar they become observable and are prefix-invariant. This is an upward/long-side research event taxonomy only, not a trade signal, execution model or evidence of predictive edge.


## Event-study execution timing and overlap controls (2026-12-30)

The existing retrospective technical event study now measures outcomes from the next bar's open after event confirmation to the close of the Nth forward bar. It reports gross and fixed-round-trip-cost-adjusted returns, forward-window MFE/MAE, the date on which each outcome becomes observable, and the breakout event’s contemporaneous relative-volume context for later per-symbol stratification (without imposing universal high/low cutoffs). It also reports overlapping and non-overlapping sample counts and a separate non-overlapping mean. This avoids assuming a fill at the event bar close and makes repeated, overlapping observations more visible.

The next-bar open remains a reference price, not a guaranteed fill. Fixed basis-point costs do not model broker-specific fees, spread, market impact, halts or liquidity. The non-overlap statistic is descriptive only and does not replace clustered inference, bootstrap confidence intervals, multiple-testing correction or out-of-sample validation. No live EGX dataset is processed unless the source-rights gate is explicitly satisfied.


## Event-study regime stratification (2026-12-30)

The retrospective event study now captures relative volume and ATR% from the event's confirmation bar and emits descriptive cohorts. Relative-volume cohorts use explicitly configured fixed thresholds (defaults 0.75 and 1.5); these are descriptive bands, not optimized trading cutoffs. ATR regime is based on the event bar's ATR/close percentage ranked only against the preceding same-instrument ATR% observations within a configurable lookback (default 252 bars). The percentile is withheld until the configured minimum prior history is available (default 60 bars). The study reports sample size, mean/median net outcome and positive share by event type, horizon and cohort. The unstratified summary also reports an approximate 95% Wilson interval for positive share on the non-overlapping subset; this is descriptive only because non-overlapping events may still be dependent.

This design prevents future observations from defining the event-time volatility regime. It does not imply that low/high volume or volatility regimes are predictive. Liquidity and turnover are not inferred from close multiplied by volume; those analyses remain blocked until a source provides a suitable authorized turnover/liquidity measure. All stratification remains descriptive, and overlapping samples still require dependence-aware inference before statistical claims. Each measured event/horizon also exports a stable ticker-scoped sample ID (pass the instrument's ticker to the analysis options) with `signalDate` equal to confirmation date and `labelEndDate` equal to outcome availability date. These intervals can be passed directly to the existing purged/embargoed CPCV split-plan utility; the bridge does not run CPCV or estimate PBO/DSR.


## Cross-event-type overlap diagnostics (2026-12-30)

Per-event-type non-overlap counts can miss dependence when different technical event types occur on the same instrument within overlapping forward-return windows. The event study now adds a per-horizon diagnostic that combines all event sources and types within the supplied single-instrument bar series, counts overlapping pairs across distinct event-type/source groups, retains up to 50 illustrative pairs, and reports a deterministic greedy all-types-combined non-overlapping sample and descriptive return statistics. Existing per-type summaries remain available and unchanged.

This diagnostic is instrument-local. It does not pool tickers or correct dependence across instruments, dates, sectors or market-wide shocks. The greedy selection and Wilson interval are descriptive only, not a substitute for clustered/block-bootstrap inference or a final untouched holdout. Synthetic regression coverage includes two distinct event types with overlapping outcome windows.


Cross-event-type overlap output also reports the number of distinct measured events involved in at least one cross-type overlapping pair, alongside the pair count and bounded examples. Pair count and involved-event count are different quantities when one event overlaps multiple other event types; both remain descriptive dependence diagnostics, not independent sample counts.
