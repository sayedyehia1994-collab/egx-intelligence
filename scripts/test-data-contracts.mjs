import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import {
  CONTRACT_DIR,
  loadContracts,
  validateBatch,
  validateProvenance,
  validatePermissionUse,
  validateRecord
} from "./validate-data-contracts.mjs";
import { loadRegistry } from "./source-permission-gate.mjs";

const contracts = await loadContracts();
const permissions = await loadRegistry();
const exampleDir = new URL("examples/", CONTRACT_DIR);
const exampleFiles = (await readdir(exampleDir)).filter(name => name.endsWith(".json"));

// 1. All nine decision-bearing entities have a contract, and each one is usable.
const expected = ["bar", "corporate-action", "data-admission-outcome", "instrument", "quality-report", "session", "source-record", "source-refresh-outcome", "update-run"];
assert.deepEqual([...contracts.keys()].sort(), expected);
for (const [name, schema] of contracts) {
  assert.ok(schema.title, name + " needs a title");
  assert.equal(schema.type, "object", name + " must describe an object record");
  assert.ok(schema.required.includes("sourceId"), name + " must require sourceId");
  assert.ok(schema.required.includes("asOf"), name + " must require asOf");
  assert.ok(schema.required.includes("retrievedAt"), name + " must require retrievedAt");
  assert.equal(schema.additionalProperties, false, name + " must reject unknown fields");
}

// 2. One example per contract, and every example is valid.
assert.equal(exampleFiles.length, expected.length, "every contract needs exactly one example");
const examples = new Map();
for (const file of exampleFiles) {
  const entity = file.replace(/\.example\.json$/, "");
  const record = JSON.parse(await readFile(new URL(file, exampleDir), "utf8"));
  examples.set(entity, record);
  assert.deepEqual(validateRecord(contracts.get(entity), record), [], file + " must validate");
  assert.deepEqual(validateProvenance(permissions, record), [], file + " must name a registered source");
}

const bar = () => structuredClone(examples.get("bar"));
const instrument = () => structuredClone(examples.get("instrument"));

 // Refresh success is not admission, and blocked sources never reach adapters.
const refreshOutcome = () => structuredClone(examples.get("source-refresh-outcome"));
const admissionOutcome = () => structuredClone(examples.get("data-admission-outcome"));
const invokedWhileBlocked = refreshOutcome();
invokedWhileBlocked.adapterInvoked = true;
assert.match(validateRecord(contracts.get("source-refresh-outcome"), invokedWhileBlocked).join("\\n"), /blocked refresh must not invoke an adapter/);
const refreshPretendsAdmitted = refreshOutcome();
refreshPretendsAdmitted.dataAdmission = { status: "accepted", admitted: true };
assert.match(validateRecord(contracts.get("source-refresh-outcome"), refreshPretendsAdmitted).join("\\n"), /refresh outcome must never imply data admission/);
const successWithoutBatch = refreshOutcome();
successWithoutBatch.status = "succeeded";
successWithoutBatch.adapterInvoked = true;
assert.match(validateRecord(contracts.get("source-refresh-outcome"), successWithoutBatch).join("\\n"), /needs batchId and non-negative recordCount/);
const succeededWithoutAdapter = refreshOutcome();
succeededWithoutAdapter.status = "succeeded";
succeededWithoutAdapter.adapterInvoked = false;
succeededWithoutAdapter.batchId = "synthetic-batch";
succeededWithoutAdapter.recordCount = 1;
assert.match(validateRecord(contracts.get("source-refresh-outcome"), succeededWithoutAdapter).join("\\n"), /attempted refresh must record adapterInvoked=true/);
const partialWithoutAdapter = refreshOutcome();
partialWithoutAdapter.status = "partial";
partialWithoutAdapter.adapterInvoked = false;
assert.match(validateRecord(contracts.get("source-refresh-outcome"), partialWithoutAdapter).join("\\n"), /attempted refresh must record adapterInvoked=true/);
const failedWithoutAdapter = refreshOutcome();
failedWithoutAdapter.status = "failed";
failedWithoutAdapter.adapterInvoked = false;
failedWithoutAdapter.failureReason = "synthetic_failure";
assert.match(validateRecord(contracts.get("source-refresh-outcome"), failedWithoutAdapter).join("\\n"), /attempted refresh must record adapterInvoked=true/);
const failedRefreshNoReason = refreshOutcome();
failedRefreshNoReason.status = "failed";
failedRefreshNoReason.failureReason = null;
assert.match(validateRecord(contracts.get("source-refresh-outcome"), failedRefreshNoReason).join("\\n"), /failed refresh needs failureReason/);
const acceptedWithUnassessedCoverage = admissionOutcome();
acceptedWithUnassessedCoverage.status = "accepted";
acceptedWithUnassessedCoverage.admitted = true;
acceptedWithUnassessedCoverage.checks = { rights: "passed", provenance: "passed", session: "passed", identity: "passed", quality: "passed", coverage: "not_assessed" };
acceptedWithUnassessedCoverage.reasons = [];
assert.match(validateRecord(contracts.get("data-admission-outcome"), acceptedWithUnassessedCoverage).join("\\n"), /every gate, including coverage, to pass/);
const rejectedWithoutReason = admissionOutcome();
rejectedWithoutReason.reasons = [];
assert.match(validateRecord(contracts.get("data-admission-outcome"), rejectedWithoutReason).join("\\n"), /rejected admission needs at least one reason/);
const missingAdmissionScope = admissionOutcome();
delete missingAdmissionScope.scope;
assert.match(validateRecord(contracts.get("data-admission-outcome"), missingAdmissionScope).join("\\n"), /missing required field scope/);
const invalidAdmissionScope = admissionOutcome();
invalidAdmissionScope.scope = "public_display_without_approval";
assert.match(validateRecord(contracts.get("data-admission-outcome"), invalidAdmissionScope).join("\\n"), /must be one of bounded_internal_research, production/);
const notEvaluatedButAdmitted = admissionOutcome();
notEvaluatedButAdmitted.status = "not_evaluated";
notEvaluatedButAdmitted.admitted = true;
assert.match(validateRecord(contracts.get("data-admission-outcome"), notEvaluatedButAdmitted).join("\\n"), /not-evaluated admission cannot be admitted/);

// 3. Missing is not zero, and zero is not missing.
const unlistedNull = bar();
unlistedNull.missing = ["turnover"];
assert.match(validateRecord(contracts.get("bar"), unlistedNull).join("\n"), /open: is null but is not listed in missing/);

const listedValue = bar();
listedValue.open = 12.1;
assert.match(validateRecord(contracts.get("bar"), listedValue).join("\n"), /open: is listed in missing but carries a value/);

const zeroAsMissing = bar();
zeroAsMissing.volume = 0;
zeroAsMissing.missing = ["open", "turnover", "volume"];
assert.match(validateRecord(contracts.get("bar"), zeroAsMissing).join("\n"), /zero volume or price is a value, not absence/);

const zeroIsFine = bar();
zeroIsFine.volume = 0;
assert.deepEqual(validateRecord(contracts.get("bar"), zeroIsFine), [], "a real zero volume must validate");

// 4. Impossible prices are refused.
const inverted = bar();
inverted.high = 11.0;
assert.match(validateRecord(contracts.get("bar"), inverted).join("\n"), /high 11 is below low 11.9/);

const outsideRange = bar();
outsideRange.close = 13.0;
assert.match(validateRecord(contracts.get("bar"), outsideRange).join("\n"), /close is above the high/);

const negativeVolume = bar();
negativeVolume.volume = -1;
assert.match(validateRecord(contracts.get("bar"), negativeVolume).join("\n"), /below the minimum 0/);

// 5. Provenance and shape.
const noSource = bar();
delete noSource.sourceId;
assert.match(validateRecord(contracts.get("bar"), noSource).join("\n"), /missing required field sourceId/);

const unknownSource = bar();
unknownSource.sourceId = "made_up_source";
assert.match(validateProvenance(permissions, unknownSource).join("\n"), /not registered/);

const badDate = bar();
badDate.sessionDate = "29-12-2026";
assert.match(validateRecord(contracts.get("bar"), badDate).join("\n"), /not a valid date/);

const extraField = bar();
extraField.confidence = 0.9;
assert.match(validateRecord(contracts.get("bar"), extraField).join("\n"), /unexpected field confidence/);

// 6. A batch may not carry the same instrument twice on the same session.
const duplicate = validateBatch(contracts.get("bar"), [bar(), bar()]);
assert.match(duplicate.join("\n"), /duplicates instrumentId\+sessionDate/);

// 7. Identity and event rules.
const verifiedWithoutId = instrument();
verifiedWithoutId.identityStatus = "verified_official_directory";
assert.match(validateRecord(contracts.get("instrument"), verifiedWithoutId).join("\n"), /needs canonicalInstrumentId/);

const delistedWithoutEnd = instrument();
delistedWithoutEnd.listingStatus = "delisted";
assert.match(validateRecord(contracts.get("instrument"), delistedWithoutEnd).join("\n"), /needs effectiveTo/);

const appliedWithoutEvidence = structuredClone(examples.get("corporate-action"));
appliedWithoutEvidence.adjustmentStatus = "adjustment_applied";
assert.match(validateRecord(contracts.get("corporate-action"), appliedWithoutEvidence).join("\n"), /applied adjustment needs evidence/);

const blockedWithoutReason = structuredClone(examples.get("quality-report"));
blockedWithoutReason.status = "blocked";
blockedWithoutReason.reasons = [];
assert.match(validateRecord(contracts.get("quality-report"), blockedWithoutReason).join("\n"), /needs at least one reason/);

const failedWithoutReason = structuredClone(examples.get("update-run"));
failedWithoutReason.status = "failed";
failedWithoutReason.failureReason = null;
assert.match(validateRecord(contracts.get("update-run"), failedWithoutReason).join("\n"), /needs failureReason/);

const successWithoutSession = structuredClone(examples.get("update-run"));
successWithoutSession.status = "success";
assert.match(validateRecord(contracts.get("update-run"), successWithoutSession).join("\n"), /must name the session it published/);

// 8. A schema that names an invariant the validator does not implement must fail loudly.
const brokenSchema = { ...contracts.get("bar"), "x-invariants": ["notARealRule"] };
assert.match(validateRecord(brokenSchema, bar()).join("\n"), /unknown invariant notARealRule/);

// 9. Permission use is checked only when asked for, and then it is strict.
const capture = structuredClone(examples.get("source-record"));
assert.deepEqual(validateRecord(contracts.get("source-record"), capture), [], "shape validation alone does not judge permission");
assert.equal(validatePermissionUse(permissions, capture).length, 1);
assert.match(validatePermissionUse(permissions, capture).join("\n"), /may not collect \(DENIED\)/);
assert.match(validatePermissionUse(permissions, { ...capture, sourceId: "egx0_eod" }).join("\n"), /may not collect \(PROHIBITED\)/);

console.log(JSON.stringify({
  status: "pass",
  contracts: contracts.size,
  examples: examples.size
}));
