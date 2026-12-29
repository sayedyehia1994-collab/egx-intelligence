# Comprehensive technical-analysis coverage register

## Objective and admission rule
This register defines the complete research coverage target for the EGX technical-analysis subsystem. It is deliberately broader than a signal catalogue. Every family must have: a documented definition, deterministic implementation or explicit non-applicability, point-in-time/prefix tests, full-universe coverage, missing-data behavior, parameter sensitivity, comparison with a simple baseline, multiple-testing control, and out-of-sample review. No method is promoted because it is famous or visually persuasive.

## Implemented foundations
- OHLCV validation, SMA(20/50/200), RSI(14), ATR(14), +DI/-DI, ADX(14), CCI(20), relative volume.
- Descriptive trend context, confirmed swing pivots, clustered support/resistance zones, swing structure, candidate double tops/bottoms, RSI divergence, retrospective event study.
- The prior increment adds EMA, WMA, MACD, Bollinger Bands (%B and bandwidth), stochastic %K/%D, Williams %R, ROC, MFI, OBV, Accumulation/Distribution Line, Chaikin Money Flow, Donchian channels and Ichimoku lines.
- Candlestick engine coverage (deterministic shape observations; not signals):
- Single-candle anatomy/types: standard, long-legged, dragonfly, gravestone and four-price doji; marubozu; spinning top; high-wave; hammer/hanging-man shape; inverted-hammer/shooting-star shape; belt-hold.
- Two-candle formations: bullish/bearish engulfing, bullish/bearish harami, harami cross, piercing line, dark-cloud cover, tweezer top/bottom, inside/outside bar, matching closes, counterattack, separating-lines candidates, kicking candidates and opening-gap observations.
- Three-candle formations: morning/evening star, abandoned-baby candidates, tri-star candidate, three-inside up/down, three-outside up/down, stick-sandwich candidate, three white soldiers, three black crows, advance-block and deliberation/stall candidates.
- Five-candle continuation: rising/falling three methods, with all five bars required.
- Trend-dependent distinctions (hammer vs hanging man; inverted hammer vs shooting star) are deliberately returned as geometric shapes unless an independently validated trend-context layer classifies them.
- Every match includes family, descriptive bias, start/end/confirmation date and candidate status. Thresholds are configurable. These patterns remain contextual candidates, not standalone signals.

## Full coverage catalogue

### 1. Chart construction and price representation
Line, OHLC bars, candlesticks, Heikin-Ashi (synthetic; never use as executable prices), Renko, Kagi, Three-Line Break, Point & Figure, range bars, tick/volume bars, log/linear scales, adjusted/raw overlays, gap and session annotations. Non-time bars require intraday/tick inputs; do not synthesize from daily OHLC.

### 2. Trend and moving-average school
SMA, EMA, WMA, DEMA, TEMA, HMA, VWMA; moving-average ribbons/crossovers; slope/angle and regression channels; ADX/DMI, Aroon, Supertrend, Parabolic SAR, Ichimoku; Dow Theory and multi-timeframe trend alignment. Avoid duplicate votes from highly correlated averages.

### 3. Momentum and oscillator school
RSI, Stochastic, StochRSI, MACD, PPO, ROC, Momentum, Williams %R, CCI, TRIX, Ultimate Oscillator, KST, Fisher Transform, Relative Vigor Index, Chande Momentum Oscillator, TSI, Elder-Ray, DeMarker. Evaluate range-bound versus trending regimes separately.

### 4. Volatility and range
True Range/ATR, normalized ATR, historical volatility, Parkinson/Garman-Klass/Rogers-Satchell estimators (OHLC caveats), Bollinger bandwidth/%B, Keltner Channels, Donchian Channels, volatility squeeze, realized-volatility term structure, gap/range expansion, volatility regime clustering.

### 5. Volume, money flow and participation
Raw/relative volume, volume rate of change, OBV, Accumulation/Distribution, Chaikin oscillator, CMF, MFI, Ease of Movement, Force Index, Volume Price Trend, VWAP/anchored VWAP, volume profile (POC/VAH/VAL), volume-by-price, up/down volume, effort-versus-result. VWAP/footprint/order-flow require reliable intraday trades/quotes; do not approximate them from daily bars and label them true VWAP.

### 6. Market structure and price action
Confirmed pivots, HH/HL/LH/LL, support/resistance zones, polarity flips, trendlines/channels, breakouts/retests, failed breakouts, gaps, inside/outside bars, NR4/NR7, wide-range bars, opening range, volatility contraction/expansion, supply/demand zones, liquidity sweeps (proxy-only unless order book exists).

### 7. Candlestick school
Single candle: doji variants, hammer, hanging man, shooting star, inverted hammer, marubozu, spinning top, long-legged doji.
Multi-candle: engulfing, harami, piercing/dark-cloud, morning/evening star, tweezers, three white soldiers/black crows, inside/outside sequences, rising/falling three methods, windows/gaps. Context and confirmation required; candle labels are not independent evidence by themselves.

### 8. Classical chart patterns
Double/triple tops and bottoms, head-and-shoulders/inverse, rectangles, ascending/descending/symmetrical triangles, wedges, flags, pennants, channels, cup-and-handle, rounding bases/tops, broadening formations, diamonds, measured moves. Require algorithmic geometry, minimum touches, duration, breakout confirmation, false-breakout tracking and parameter robustness.

### 9. Named analytical schools
Dow Theory; Wyckoff (accumulation/distribution, springs, upthrusts, SOS/SOW, tests); Elliott Wave (impulse/corrective, Fibonacci constraints; subjective-count risk); Fibonacci retracements/extensions/time zones; harmonic patterns (Gartley, Bat, Butterfly, Crab, Shark, Cypher); Gann angles/squares/time cycles; Andrews Pitchfork/Median Line; Market Profile/TPO; Volume Profile; Auction Market Theory; Market/Volume Spread Analysis; Price Action/Al Brooks; Japanese candlestick; Ichimoku; Stan Weinstein stage analysis; CAN SLIM relative strength context. Each remains a separately labelled school with explicit subjectivity and testability notes.

### 10. Relative strength, breadth and intermarket
Stock/EGX30 and stock/sector relative-strength ratios, Mansfield RS, sector rotation, advance/decline line, breadth thrust, new highs/lows, up/down volume, % above moving averages, equal-weight vs cap-weight divergence, correlation/beta, leadership/laggards, market regime breadth. Requires point-in-time constituent and sector mappings.

### 11. Cycles, seasonality and time
Calendar effects, day-of-week/month effects, turn-of-month, Ramadan/Eid and Egyptian trading-calendar effects, spectral/cycle analysis, autocorrelation, Hilbert transform, Ehlers filters, time/price symmetry. Strong multiple-testing and structural-break controls mandatory.

### 12. Sentiment and positioning (technical-adjacent)
Investor sentiment surveys, breadth sentiment, fund flows, margin/credit data, short interest, insider activity, options put/call and volatility indices, COT. Most are unavailable or structurally different for EGX equities; do not fabricate proxies. Short-sale observations are research context only, never user trade instructions.

### 13. Quantitative and computational methods
Linear/logistic models, robust regression, quantile methods, state-space/Kalman filters, HMM/regime detection, change-point detection, clustering, PCA/factor de-duplication, tree/boosting models, sequence models, anomaly detection, symbolic pattern recognition, bootstrap/permutation tests, walk-forward and purged/embargoed CV. Guard against leakage, survivorship bias, data snooping and multiple comparisons.

### 14. Risk and trade-management analytics (research diagnostics only)
ATR/range context, MAE/MFE, drawdown, gap risk, liquidity/turnover, spread and impact, volatility scaling diagnostics, stop/target path ambiguity, capacity. Never assume an intraday fill from daily OHLC. No short selling, leverage, order execution or position sizing is enabled by this coverage register.

## EGX-specific constraints
- Keep the official 268 listed-company directory, 264-symbol chart archive and 299-symbol scanner-derived master distinct until exact identity reconciliation.
- Do not treat stale/illiquid tickers as equivalent to active continuous markets.
- Corporate-action basis, dividend treatment, delistings, rights issues, splits, capital increases and ticker/ISIN continuity must be verified before performance inference.
- No automatic price adjustment until primary circulars, vendor basis and volume treatment are reconciled.
- Data rights and source permissions are admission gates; no unlicensed scraping, mirroring or redistribution.
- Daily OHLCV cannot support true order flow, footprint, bid/ask delta, intraday VWAP, TPO or reliable intraday candle patterns.

## Validation protocol
1. Formula fixtures against hand-calculated values and an independent implementation where feasible.
2. Prefix invariance, timestamp alignment, warm-up/null behavior, invalid-bar rejection, and no future confirmation.
3. Full-universe coverage by ticker, history length, liquidity, sector and regime.
4. Scanner parity as a diagnostic only; never tune formulas to force agreement.
5. Parameter sensitivity and correlated-feature deduplication.
6. Development/validation/untouched-forward partitions, purged/embargoed walk-forward where labels overlap.
7. Two-way ticker/time-block bootstrap, permutation/placebo tests and FDR correction across the full declared family.
8. Net-of-cost executable replay only after rights, price basis, liquidity, calendar and point-in-time universe gates pass.

## Not implemented in this increment
The catalogue above is a completeness target, not a claim that every named school is coded. Implemented in the current technical stack: ATR-based Supertrend, PSAR, Chandelier, Keltner, DEMA/TEMA/HMA, Parkinson high-low volatility, deterministic candlestick observations, double/triple tops and bottoms, head-and-shoulders/inverse, triangle geometry, rising/falling wedges, rectangles, bull/bear flags and pennants, and cup-and-handle. Remaining classical geometry includes channels, broadening formations, rounding tops/bases and diamond formations; these should be added only with explicit pivot/line definitions and synthetic plus EGX historical validation. Other research increments remain Wyckoff and Elliott as evidence-labelled observational engines; harmonic/Fibonacci/Gann methods with explicit geometry; volume profile/anchored VWAP only when suitable licensed intraday data exists; breadth/relative strength once point-in-time sector/universe data is available; then cycles and ML with strict nested validation.


## Causal breakout and retest observations
- `assets/technical-breakouts.js` derives resistance/support clusters only from bars preceding each tested session, then records upside/downside boundary crossings, retest holds/rejections, failed breaks and expired observation windows. It emits descriptive event candidates only; it does not create trading instructions.
- Validation includes chronological OHLCV checks, already-confirmed swing pivots, configurable zone/tolerance parameters, and prefix invariance. Daily OHLC remains insufficient for intraday execution claims.


## Unified technical research snapshot

- `assets/technical-analysis.js` orchestrates base and advanced indicators, descriptive trend context, confirmed swing zones, price structure/RSI divergence, causal breakout/retest observations, latest candlestick descriptions and retrospective event studies.
- Breakout events are passed into the event-study module with their source preserved; outcomes start at the confirmation close and remain retrospective.
- The orchestrator reports evidence groups and explicit cross-component alignment/conflict observations only. It deliberately produces no composite score, probability, BUY/SELL, short-selling, leverage, sizing or execution instruction.
- Integration tests cover module wiring, latest-row alignment, breakout-to-event-study linkage, invalid-bar blocking and prefix invariance for causal swing/breakout observations.


## Trend and volatility indicator increment
- Added DEMA, TEMA and HMA moving averages; ATR-based Supertrend, Parabolic SAR, Keltner Channels and Chandelier range overlays; ATR as a percentage of close; and Parkinson high-low volatility.
- All indicators are emitted as descriptive measurements with explicit warm-up nulls and configurable periods. Supertrend/PSAR direction is not a BUY/SELL signal; Chandelier values are not user stops or targets.
- Dedicated tests cover output shape, warm-up, parameter validation, invalid OHLCV blocking and prefix invariance. The unified snapshot includes the trend/volatility component without computing a composite score or probability.
- Parkinson volatility is high-low based and omits overnight gaps; it must not be treated as a complete realized-volatility estimator.


## Classical chart-pattern geometry increment
- Added objective pivot-based candidates for double/triple tops and bottoms, head-and-shoulders and inverse head-and-shoulders, plus ascending, descending and symmetrical triangles.
- Tops/bottoms and head-and-shoulders are only marked confirmed after a close beyond the measured neckline; triangles remain developing geometry candidates in this increment.
- The detector uses only confirmed pivots, configurable level tolerance/depth/shoulder geometry and an age limit. No subjective Elliott/Wyckoff/harmonic interpretation is silently mixed into these classical patterns.
- Tests cover neckline confirmation, inverse formations, triangle geometry, invalid input and confirmation-date stability.

- Confirmed neckline event dates are the first eligible close beyond the neckline after the final pivot's right-side confirmation window; later bars do not rewrite the original event timestamp.


- Confirmed classical chart-pattern events are passed to the retrospective event-study module with source/type, pattern formation date, first neckline-break confirmation date and direction preserved; outcome measurement begins at the confirmation close.


## Additional classical formations
- Added falling/rising wedge candidates using two confirmed highs and two confirmed lows; both boundaries must move in the same direction and the measured range must contract by a configurable minimum convergence percentage.
- Added rectangle-range candidates when upper and lower boundaries remain within the configured tolerance and the observed range remains materially wide.
- Wedges and rectangle ranges remain developing geometric observations; no breakout or measured-move claim is emitted.
- Synthetic tests cover falling wedge, rising wedge and rectangle geometry.


## Flag and pennant geometry
- Added bull/bear flag and pennant candidates using a significant prior impulse pole followed by a four-pivot consolidation.
- Flags require near-parallel consolidation boundaries; pennants require converging boundaries. Both enforce configurable pole magnitude and maximum retracement.
- Candidates remain unconfirmed geometry observations; no continuation probability, breakout forecast or measured-move target is asserted.
- Synthetic tests cover bullish and bearish flag and pennant fixtures; real-universe validation remains required.


## Cup-and-handle geometry
- Added a deterministic cup-and-handle candidate from confirmed high-low-high-low pivots: rim similarity, minimum cup depth, a shallower handle retracement and close confirmation above the average rim.
- Handle retracement is configurable and separately reported; candidate formation dates remain tied to confirmed pivots.
- Synthetic test covers a confirmed upside rim break. This is a simplified OHLC geometry proxy, not discretionary volume/texture interpretation.


## Event-study direction and validation refinements
- Cup-and-handle is explicitly classified as an upward-direction confirmed formation when passed into the retrospective event-study stream.
- Integration tests verify that its confirmed event retains the upward direction and that forward measurement begins only after the confirmation close.
- Triangle candidates retain a null confirmation date; a developing geometric observation is never represented as a confirmed breakout.


## Regression fixes and full-universe validation snapshot (2026-12-29)

- Cup-and-handle handle retracement is measured from the rim down to the handle low: `(rim - handleLow) / (rim - cupBottom) * 100`. This corrects the prior inverted numerator, which could accept an excessively deep handle. Regression fixtures now reject a roughly 70% retracement under a 50% cap and accept a roughly 20% retracement under a 25% cap. The integrated fixture uses a 55% cap because its actual OHLC wick geometry produces a retracement just above 50% under the corrected definition.
- Tweezer equal-price tolerance is now scaled to the actual price magnitude using `Number.MIN_VALUE` as the lower magnitude guard, rather than an absolute floor of 1. This prevents low-priced EGX securities from receiving an unintentionally wide absolute tolerance. Configuration rejects non-finite/negative equal-price tolerance and small-body ratios outside [0, 1]. Regression tests cover low-priced near-equal and non-equal highs/lows and invalid configuration.
- Cup-and-handle event-study direction remains upward, and the integration test checks that forward measurement starts only after the confirmation close.
- On PR head `2254ca9090037a8eefde0a00355d9c732e6cc65b`, all five focused PR workflows completed successfully: comprehensive toolkit, trend/volatility, classical chart patterns, technical context, and full EGX Intelligence validation. The full validation's independent data/decision safety gates also passed. This is code/test validation, not production approval.

## Full-universe research interpretation and admission limits (2026-12-29)

- The technical engine audit loaded 264/264 ticker files and 395,775 valid bars; 153 tickers passed its engine checks, 110 require review, and one is blocked for an invalid bar. The separate market-quality audit is stricter and classified 96 pass, 145 review and 23 blocked. These are different gates and must not be conflated.
- The factor lab evaluated 11 features across 6 ticker-traded-bar horizons (1, 5, 20, 60, 120 and 250), with development cutoffs frozen for validation/holdout and 66 primary holdout feature-horizon tests. No primary two-way ticker/session-block-bootstrap result passed the declared Benjamini-Hochberg FDR threshold of q < 0.05. No event-quarantined robustness result passed its separate FDR family either. Positive raw spreads or ticker-only bootstrap intervals are not sufficient evidence to promote a factor.
- The temporal feature-block permutation produced 33 available and 33 unavailable tests. Some retrospective placebo comparisons are small after FDR, but the 2024-2026 period had already been inspected in prior factor discovery and is explicitly diagnostic, not an independent confirmatory holdout. These results cannot override the primary two-way bootstrap or validate a strategy.
- The factor-interaction report is explicitly exploratory; its 2024-2026 diagnostic period was previously viewed. It is not a fresh holdout and must not be used to select or promote combinations.
- The current universe is not point-in-time and has survivorship bias. Corporate-action price basis, source redistribution/licensing rights and ticker identity continuity remain unverified. The market-quality gate remains blocked until these are evidenced. The corporate-actions register contains 7 events, 0 adjustment-ready events, and automatic adjustment remains disabled.
- All reported factor outcomes are gross close-to-close descriptive returns on ticker-traded bars; transaction costs, slippage, market impact, executable fills and capacity are not modeled. These are research diagnostics only, not forecasts or BUY/SELL instructions.
- Decision: retain the implemented indicators/patterns as descriptive research features, but do not rank any one as validated or production-eligible. Next admissible research work is data-basis/rights/point-in-time-universe remediation and independent forward validation, not expanding the indicator catalogue or tuning against the already-viewed 2024-2026 period.
