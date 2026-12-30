import { runSourceRefresh } from "./source-refresh-orchestrator.mjs";
import { persistOutcomeRecords } from "./persist-outcome-ledger.mjs";

/**
 * Execute the permission-gated refresh cycle and persist only its versioned,
 * raw-payload-free source outcome records. This does not admit or publish data.
 */
export async function runAndPersistSourceRefresh(options, { ledgerDir } = {}) {
  if (typeof ledgerDir !== "string" || !ledgerDir.trim()) {
    throw new TypeError("an explicit outcome ledger directory is required");
  }
  const report = await runSourceRefresh(options);
  const persistence = await persistOutcomeRecords(report.outcomeRecords, {
    contractName: "source-refresh-outcome",
    ledgerDir
  });
  return { ...report, persistence };
}
