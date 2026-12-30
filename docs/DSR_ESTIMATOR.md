# Deflated Sharpe Ratio (DSR) Estimator

## Scope

Computes a conditional Deflated Sharpe Ratio for one complete, prospectively registered trial family using common-period portfolio net returns. The implementation follows Bailey and López de Prado (2014), including the expected-maximum Sharpe threshold and the equal-weighted average-correlation estimate of implied independent trials.

Primary reference: Bailey, D. H. and López de Prado, M. (2014), *The Deflated Sharpe Ratio: Correcting for Selection Bias, Backtest Overfitting and Non-Normality*, Journal of Portfolio Management 40(5), 94–107. [Author-hosted paper](https://www.davidhbailey.com/dhbpapers/deflated-sharpe.pdf).

## Preregistered protocol

Every trial in the family must contain the same `protocol.dsr` object:
- `selectionMetric: "sharpe_ratio"`;
- `independentTrialCountMethod: "average_pairwise_correlation_eq9"`;
- `nullSharpe`: a finite non-negative, non-annualized per-period threshold;
- `minimumObservations`: at least 30.

The protocol is covered by the existing trial `protocolHash`; post-hoc changes invalidate the registered result binding.

## Data requirements

- Exact registry-head and family binding through the existing trial-return matrix audit.
- All registered family trials, with completed results and identical data/universe fingerprints.
- Periodic portfolio-level net returns in EGP, with daily, weekly or monthly frequency.
- Exactly one observation per period, valid proleptic Gregorian dates with year >= 0001, no duplicate signal dates, and strictly non-overlapping return intervals.
- Strictly non-overlapping intervals do **not** establish serial independence. The estimator does not test or correct autocorrelation, volatility clustering, heteroskedasticity or effective time-sample size; IID/time-dependence assumptions must be independently justified before interpreting the numerical DSR.
- At least 30 common periods. For `M >= 2` registered trials, the common-sample return matrix must also have `T > M` periods because a centered `T × M` matrix cannot have full column rank otherwise; the estimator separately checks positive definiteness. This is a necessary rank bound, not a guarantee of a well-conditioned estimate.
- No invalidated trial members. The full trial family must remain visible.

Ticker/event-level observations are not portfolio returns. The estimator refuses them rather than inventing portfolio weights or aggregation assumptions.

## Calculation

1. Estimate each trial's non-annualized per-period Sharpe ratio using arithmetic mean divided by sample standard deviation.
2. Estimate skewness and Pearson kurtosis from the selected trial's periodic net-return series using population central moments.
3. Compute every pairwise Pearson correlation across trial return series and the equal-weighted average correlation `rho_bar`.
4. Estimate implied independent trials using Bailey–López de Prado Eq. 9: `N_hat = rho_bar + (1 - rho_bar) * M`, bounded to [1, M].
5. Require `T > M` as the necessary sample-rank bound, then require the observed trial-correlation matrix to be positive definite; short or singular/collinear samples fail closed. The rank bound replaces the prior pair-count heuristic, which was not a mathematical requirement.
6. Estimate the variance across the family Sharpe ratios (sample variance), then expected maximum Sharpe:
   `SR0 = nullSharpe + sqrt(Var(SR)) * ((1-gamma)*Phi^-1(1-1/N_hat) + gamma*Phi^-1(1-1/(N_hat*e)))`.
   For `N_hat = 1`, the multiplicity increment is zero.
7. Compute DSR as the normal CDF of the non-normality-adjusted Sharpe distance above `SR0`, using sample length, skewness and Pearson kurtosis.

## Interpretation and limitations

- DSR is conditional on the completeness of the registered search family, the supplied periodic net returns, the selected Sharpe metric, the null threshold and the model assumptions.
- The implied independent-trial estimate uses average linear pairwise correlation. It does not capture nonlinear dependence, hidden unregistered trials or researcher degrees of freedom. The source paper warns that average-correlation estimation can be ill-conditioned when the sample is short relative to the number of trial pairs.
- A high DSR is not proof of positive net profit, future persistence, execution feasibility, causal validity or production readiness.
- DSR is not a p-value for positive profit and does not replace PBO, forward-only walk-forward, multiple-testing correction or an untouched holdout.
- The already viewed 2024–2026 period is not an untouched holdout. This module never reads development or holdout observations.
- The prospective registry is currently empty; CI must emit DSR=null rather than fabricate an estimate. The DSR artifact is a required input to the central research bundle, whose synthetic contract test runs before the historical source-rights gate and surfaces an explicit no-estimate warning.

## Reproducibility

```bash
node --check scripts/dsr-estimator.mjs
node scripts/test-dsr-estimator.mjs
node scripts/dsr-estimator.mjs --registry data/research/experiment-trial-registry.json --matrix data/research/trial-return-matrix.json --out /tmp/egx-dsr-estimate.json
```
