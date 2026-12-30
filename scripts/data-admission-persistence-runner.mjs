import { toDataAdmissionOutcome } from "./source-outcome-pipeline.mjs";
import { persistOutcomeRecords } from "./persist-outcome-ledger.mjs";

/**
 * Persist the result of an already executed admission gate.
 * This function does not fetch, store, admit or publish market data.
 */
export async function persistEvaluatedAdmission(evaluation, metadata, { ledgerDir } = {}) {
  if (typeof ledgerDir !== "string" || !ledgerDir.trim()) {
    throw new TypeError("an explicit outcome ledger directory is required");
  }
  if (!evaluation || evaluation.mode !== metadata?.mode) {
    throw new TypeError("admission evaluation mode must match persisted outcome mode");
  }
  const outcome = toDataAdmissionOutcome({ evaluation, ...metadata });
  const persistence = await persistOutcomeRecords([outcome], {
    contractName: "data-admission-outcome",
    ledgerDir
  });
  return { outcome, persistence };
}
