import { readFile, writeFile } from "node:fs/promises";

const input = "data/reference/egx-debt-fund-source-audit.json";
const outArg = process.argv.indexOf("--out");
const out = outArg >= 0 ? process.argv[outArg + 1] : null;
const audit = JSON.parse(await readFile(input, "utf8"));
const required = ["fraFundRegister", "dailyNavReporting", "publicNavSnapshots", "fraAggregateReport", "iInvestPlatform", "debtSecurities", "sovereignTbillSecondaryMarket", "sovereignTbillPrimaryAuctions", "historicalAuctionPages"];
for (const key of required) if (!audit.findings[key]) throw new Error(`Missing debt/fund finding: ${key}`);
if (audit.findings.fraFundRegister.status !== "official_fund_registry_and_product_documents_public") throw new Error("FRA registry status changed");
if (audit.findings.dailyNavReporting.status !== "regulatory_daily_reporting_obligation_documented") throw new Error("Daily NAV reporting contract must remain distinct from public history");
if (audit.findings.publicNavSnapshots.status !== "selected_fund_manager_public_nav_snapshots_observed") throw new Error("Public NAV snapshots must remain selected examples");
if (audit.findings.iInvestPlatform.status !== "official_platform_announced_public_access_not_verified_by_this_audit") throw new Error("Do not overstate I Invest public access");
if (audit.findings.sovereignTbillSecondaryMarket.status !== "official_daily_secondary_market_aggregate_data_observed_historical_export_unverified") throw new Error("Do not overstate CBE T-bill historical data access");
if (audit.findings.sovereignTbillSecondaryMarket.tenorBuckets.length !== 6) throw new Error("Expected six observed CBE T-bill tenor buckets");
if (audit.findings.sovereignTbillPrimaryAuctions.results.length !== 4) throw new Error("Expected four observed CBE T-bill primary auction results");
if (audit.findings.sovereignTbillPrimaryAuctions.status !== "official_primary_auction_issue_level_results_observed_historical_query_access_unverified") throw new Error("Do not conflate auction results with secondary-market data");
const result = { schemaVersion: 1, asOf: audit.asOf, status: audit.status, sourceCount: audit.sources.length, coveredClasses: audit.scope.coveredClasses, unverifiedClasses: audit.scope.notCoveredOrUnverified, partiallyCoveredClasses: audit.scope.partiallyCoveredClasses, primaryAuctionResultCount: audit.findings.sovereignTbillPrimaryAuctions.results.length, primaryAuctionAcceptedEgpMillion: audit.findings.sovereignTbillPrimaryAuctions.results.reduce((sum, row) => sum + row.acceptedAmountEgpMillion, 0), findings: Object.fromEntries(required.map(key => [key, audit.findings[key].status])), publicSnapshotProviders: audit.findings.publicNavSnapshots.examples.map(x => x.provider), reportedFunds: audit.findings.fraAggregateReport.reportedFunds, reportedTotalNavEgpBn: audit.findings.fraAggregateReport.reportedTotalNavEgpBn, moneyMarketNavEgpBn: audit.findings.fraAggregateReport.moneyMarketNavEgpBn, policy: audit.policy, engineControls: audit.engineControls };
if (out) await writeFile(out, JSON.stringify(result, null, 2) + "\n");
else process.stdout.write(JSON.stringify(result, null, 2) + "\n");
