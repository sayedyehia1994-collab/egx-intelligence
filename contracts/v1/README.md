# Contracts v1

Seven JSON Schema contracts for the records that carry a decision, one example per contract, and a
validator that fails closed. Read `docs/DATA_CONTRACTS_V1.md` for the rules and the reasoning.

```sh
node scripts/validate-data-contracts.mjs --examples
node scripts/test-data-contracts.mjs
```

The examples are fixtures, not market data. They exist so the contracts can be tested without a
single real price.
