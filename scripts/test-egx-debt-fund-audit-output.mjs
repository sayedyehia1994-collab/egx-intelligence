import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const report = JSON.parse(await readFile("/tmp/egx-debt-fund-source-audit.json", "utf8"));
assert.equal(report.status, "partial_fund_registry_and_nav_reporting_contract_public_snapshots_history_and_debt_market_series_unverified");
assert.equal(report.sourceCount, 11);
assert.equal(report.primaryAuctionResultCount, 4);
assert.equal(report.primaryAuctionAcceptedEgpMillion, 422839.725);
assert.equal(report.findings.sovereignTbillSecondaryMarket, "official_daily_secondary_market_aggregate_data_observed_historical_export_unverified");
assert.equal(report.findings.sovereignTbillPrimaryAuctions, "official_primary_auction_issue_level_results_observed_historical_query_access_unverified");
console.log("EGX debt/fund audit output JSON PASS");
