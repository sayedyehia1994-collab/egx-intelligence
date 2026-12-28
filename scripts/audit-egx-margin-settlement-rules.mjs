import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const d = JSON.parse(await readFile("data/reference/egx-margin-settlement-rules.json", "utf8"));
const margin = d.sources.find((x) => x.id === "fra_margin_decision_76_2014_amended_2023");
const mcdr = d.sources.find((x) => x.id === "mcdr_clearing_settlement");
const ccp = d.sources.find((x) => x.id === "fra_ccp_decree_68_2024");
const egxBoard = d.sources.find((x) => x.id === "egx_current_most_active_board_t0_t1_margin");
const output = {
  asOf: d.asOf,
  status: d.status,
  sourceCount: d.sources.length,
  currentCombinedT0T1MarginBoardCount: egxBoard.displayedCount,
  historicalEligibilitySeriesVerified: egxBoard.historicalEligibilitySeriesVerified,
  marginRuleVersion: margin.lastAmended,
  settlementCycles: Object.keys(mcdr.settlement.cycles),
  minimumEquityClientContributionPct: margin.rules.minimumClientCashOrCollateralPct.equities,
  equityMarginCallDebtPct: margin.rules.marginCallDebtPctOfMarketValue.equities,
  equityForcedLiquidationDebtPct: margin.rules.forcedLiquidationDebtPctOfMarketValue.equities,
  ccpSettlementCapacityMultiple: ccp.rules.ccpMemberSettlementRequestsUpToMultipleOfSubscription,
  unavailableDataClasses: d.unavailable.length,
  policy: "regulatory_contract_only_no_client_position_or_execution_inference"
};
const oi = process.argv.indexOf("--out");
if (oi >= 0) await writeFile(resolve(process.argv[oi + 1]), JSON.stringify(output, null, 2) + "\n");
console.log(JSON.stringify(output, null, 2));
