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
