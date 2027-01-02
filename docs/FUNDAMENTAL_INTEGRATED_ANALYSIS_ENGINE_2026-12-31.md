# Fundamental and integrated analysis engine — 31 December 2026

## Scope
- Adds an explainable fundamental quality and balance-sheet-risk diagnostic over an already admitted normalized financial metrics record.
- Adds an integrated fundamental/technical research response that reuses the existing validated technical-analysis engine.
- Keeps four separate outputs: quality, opportunity, risk and confidence. Opportunity remains unavailable until source-backed fair value and a rights-approved market price on the same date are available.
- No composite BUY/SELL decision, short selling, leverage, execution, stop, target or position sizing.

## Fundamental methodology
- The standalone fundamental engine requires a stable issuer ID, ticker and canonical instrument ID, reviewed/audited statement status, a valid reporting period and a publication date no earlier than the period end. Integrated admission additionally enforces that the publication date is not later than the market session being evaluated.
- Profitability: gross/operating/net margins, ROA and ROE.
- Liquidity: current ratio.
- Leverage: liabilities/assets.
- Cash conversion: operating cash flow/net profit.
- Recognized warning penalties: fair-value revaluation, non-recurring gains, non-controlling-interest basis, acquisitions, consolidation changes, comparability limits and unverified capex subtract directly from the composite quality score. No positive earnings-quality dimension is inferred from an empty warning list; unclassified warning codes withhold the composite score and confidence.
- Missing metrics are excluded, never converted to zero; confidence coverage is calculated from the eight underlying financial metrics, not from populated score dimensions.
- Thresholds are provisional absolute heuristics, not sector-normalized peer rankings.


## Explainable technical and integrated research stance
- Technical directional assessment groups evidence by family: trend alignment (45%), confirmed swing structure (30%) and RSI momentum (25%). ADX trend strength, relative-volume participation and observed conflicts modify confidence; they do not add independent directional votes.
- The technical output is a descriptive bullish tilt, bearish tilt, neutral view or insufficient-evidence state, with the contributing evidence and warnings exposed. Its confidence is a heuristic evidence-coverage/agreement measure, not a probability of return or success.
- The integrated research stance is one of: positive research watch, mixed evidence, elevated caution or withheld. It combines fundamental quality, provisional risk, technical bias and integrated confidence. It never enables a trade or produces BUY/SELL instructions.
- The current integrated technical-risk estimate uses ATR as a provisional daily volatility input plus explicit directional-conflict observations. Parkinson volatility is calculated by the separate trend/volatility module but is not blended into integrated risk because it is annualized and not yet normalized to a comparable scale; the workspace labels this distinction explicitly.
- These initial weights and thresholds are engineering heuristics. They must be calibrated and validated out-of-sample before any claim of predictive performance; the existing FDR evidence does not establish a tradable edge.
- The research workspace exposes the decision framework and rights status. It does not display live issuer scores while source-processing rights remain unapproved.

## Rights and data boundary
The fundamental module accepts only a normalized metrics record with verified instrument identity and reviewed/audited statement status. Its confidence is zero unless collect/store/process permissions are explicitly passed as approved. The integrated module also requires an explicit market ticker and canonical instrument ID that exactly match the financial record; a cross-instrument mismatch withholds technical analysis and forces integrated confidence to zero. A generic market-quality `pass` is insufficient: the quality evidence must repeat the exact market ticker, canonical ID, final bar session and bar count being admitted. A stale-session or mismatched-count quality record withholds technical analysis and forces integrated confidence to zero. Integrated technical context also requires at least 200 valid bars to ensure the SMA200 context is fully warmed up; shorter histories are withheld rather than treated as fully evidenced. Integrated confidence also requires approved market collect/store/process permissions and valid technical bars.

The technical engine is existing research code. New integration tests use synthetic in-memory OHLCV only. They do not process the legacy scanner/chart archive or the committed issuer metrics index. Historical research remains withheld under the source-rights gate.

## Known gaps
- No complete issuer statement universe or quarterly normalized financial statement feed.
- No sector-normalized peer distributions.
- No source-backed EPS/share-count/corporate-action chain and no matched price for fair value; opportunity score intentionally null.
- No independent technical-factor edge has passed the existing FDR gate; technical observations remain descriptive.
- No production display or trade eligibility is enabled by this module.
