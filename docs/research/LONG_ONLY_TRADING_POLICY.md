# Long-only trading policy

**Effective date:** 2026-12-28  
**Scope:** EGX Intelligence decision engine, strategy research, portfolio simulation, and user-facing trade candidates.

## Binding trading constraint

The user's trading scope is long-only. The platform must not:
- issue a short-selling recommendation, signal, or execution instruction;
- create, simulate, or rank a short position as an eligible strategy for this user;
- treat securities-lending availability, borrow fees, recalls, or short-sale eligibility as a way to open a user position.

The decision engine exposes an explicit policy contract:
- `positionDirections: ["long"]`
- `shortSellingEnabled: false`
- `shortSellingUse: "research_only_market_regime_context"`

A normal sale of shares already owned (sell-to-close / exit) remains permitted. It is not short selling.

## Research-only treatment

Short-selling launch dates, eligibility lists, regulatory limits, and later market statistics may be retained in the market-behavior research register solely to study market-regime effects, liquidity, price discovery, and cross-sectional behavior. Such observations must not become trade directions, strategy candidates, portfolio positions, or user execution instructions.

Research must preserve announcement/effective dates and source timestamps. Missing timestamps or instrument mappings must remain explicitly unknown/pending; no inferred intraday availability is permitted.

## Horizon naming

The existing forecast horizon id `short` means a **short time horizon (1–4 weeks)**. It is not a short-selling position. Tests pin this distinction to prevent semantic confusion.

## Validation

The decision-engine contract test verifies the long-only policy metadata and confirms that injected short-selling metadata cannot change setup scoring or create a trade. Any future strategy/backtest/portfolio engine that adds position-direction support must enforce this same policy before admitting a candidate or position.
