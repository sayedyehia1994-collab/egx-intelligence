import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { loadContracts, validateRecord } from "./validate-data-contracts.mjs";

const CONTRACT_FILES = new Map([
  ["source-refresh-outcome", "source-refresh-outcomes"],
  ["data-admission-outcome", "data-admission-outcomes"]
]);

function validMonth(value) {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}$/.test(value)) return false;
  const [year, month] = value.split("-").map(Number);
  return year >= 1 && month >= 1 && month <= 12;
}

/**
 * Append versioned, metadata-only outcome records to a contract-specific JSONL
 * ledger. This adapter never receives or writes raw provider payloads.
 *
 * The caller owns the storage location and its access policy. This helper is
 * intentionally not wired to the public scheduled workflow or a production DB.
 */
export async function persistOutcomeRecords(records, { contractName, ledgerDir, contracts = null } = {}) {
  if (!Array.isArray(records) || records.length === 0) throw new TypeError("records must be a non-empty array");
  if (!CONTRACT_FILES.has(contractName)) throw new TypeError("unsupported outcome contract: " + contractName);
  if (typeof ledgerDir !== "string" || !ledgerDir.trim()) throw new TypeError("ledgerDir must be a non-empty path");

  const loaded = contracts || await loadContracts();
  const schema = loaded.get(contractName);
  if (!schema) throw new Error("outcome contract is not loaded: " + contractName);

  const month = records[0]?.asOf?.slice(0, 7);
  if (!validMonth(month)) throw new TypeError("outcome records require a valid asOf month");
  const seenBatch = new Set();
  for (const record of records) {
    const errors = validateRecord(schema, record);
    if (errors.length) throw new TypeError("outcome record violates " + contractName + ": " + errors.join("; "));
    if (record.asOf.slice(0, 7) !== month) throw new TypeError("one append batch cannot span multiple asOf months");
    if (seenBatch.has(record.runId)) throw new Error("duplicate_run_id_in_append_batch: " + record.runId);
    seenBatch.add(record.runId);
  }

  const targetDir = join(ledgerDir, CONTRACT_FILES.get(contractName));
  const targetPath = join(targetDir, month + ".jsonl");
  const existingText = await readFile(targetPath, "utf8").catch(error => error.code === "ENOENT" ? "" : Promise.reject(error));
  const existingByRunId = new Map();
  for (const [index, line] of existingText.split("\\n").filter(Boolean).entries()) {
    let existing;
    try { existing = JSON.parse(line); } catch { throw new Error("existing_outcome_ledger_has_invalid_json_at_line_" + (index + 1)); }
    const errors = validateRecord(schema, existing);
    if (errors.length) throw new Error("existing_outcome_ledger_record_invalid_at_line_" + (index + 1));
    if (existingByRunId.has(existing.runId)) throw new Error("existing_outcome_ledger_has_duplicate_run_id: " + existing.runId);
    existingByRunId.set(existing.runId, JSON.stringify(existing));
  }

  const append = [];
  let idempotent = 0;
  for (const record of records) {
    const serialized = JSON.stringify(record);
    const previous = existingByRunId.get(record.runId);
    if (previous !== undefined) {
      if (previous !== serialized) throw new Error("outcome_ledger_run_id_conflict: " + record.runId);
      idempotent += 1;
      continue;
    }
    append.push(serialized);
  }

  if (append.length) {
    await mkdir(targetDir, { recursive: true });
    await appendFile(targetPath, append.join("\\n") + "\\n", "utf8");
  }
  return { contractName, ledgerPath: targetPath, appended: append.length, idempotent, totalSubmitted: records.length };
}
