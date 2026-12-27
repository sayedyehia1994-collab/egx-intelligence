import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateSourceRegistry } from "./validate-data-source-registry.mjs";

const registry = JSON.parse(await readFile("data/reference/data-source-registry.json", "utf8"));
const valid = validateSourceRegistry(registry);
assert.equal(valid.ok, true, valid.errors.join("\n"));
assert.equal(valid.summary.sources, 13);
assert.equal(valid.summary.productionApproved, 0);
assert.equal(valid.summary.automatedIngestionEnabled, 0);
assert.equal(valid.summary.redistributionEnabled, 0);

const exactZeroBudget = structuredClone(registry);
exactZeroBudget.free_only_policy.user_budget = "EGP 0; no paid subscriptions";
assert.equal(validateSourceRegistry(exactZeroBudget).ok, true);

const nonZeroBudget = structuredClone(registry);
nonZeroBudget.free_only_policy.user_budget = "EGP 0.50";
assert.equal(validateSourceRegistry(nonZeroBudget).ok, false);

const omittedPermissions = structuredClone(registry);
delete omittedPermissions.sources[0].production_approved;
delete omittedPermissions.sources[0].allow_automated_ingestion;
delete omittedPermissions.sources[0].allow_redistribution;
assert.equal(validateSourceRegistry(omittedPermissions).ok, true);

for (const permission of ["production_approved", "allow_automated_ingestion", "allow_redistribution"]) {
  const invalidPermissionType = structuredClone(registry);
  invalidPermissionType.sources[0][permission] = "true";
  const result = validateSourceRegistry(invalidPermissionType);
  assert.equal(result.ok, false, permission + " must reject string booleans");
  assert.ok(result.errors.some(error => error.includes(permission + " must be a boolean")));
}

const excludedSource = registry.sources.find(source => source.source_id === "yahoo_finance_unofficial_wrappers");
assert.equal(excludedSource.qualification_status, "excluded_from_platform_ingestion");
assert.equal(excludedSource.production_approved, undefined);
assert.equal(excludedSource.allow_automated_ingestion, undefined);
assert.equal(excludedSource.allow_redistribution, undefined);

const paidCallsAllowed = structuredClone(registry);
paidCallsAllowed.free_only_policy.no_paid_calls = false;
assert.equal(validateSourceRegistry(paidCallsAllowed).ok, false);

const permissiveDefault = structuredClone(registry);
permissiveDefault.default_policy.allow_automated_ingestion = true;
assert.equal(validateSourceRegistry(permissiveDefault).ok, false);

const unlicensedProduction = structuredClone(registry);
unlicensedProduction.sources[0].production_approved = true;
assert.equal(validateSourceRegistry(unlicensedProduction).ok, false);

const duplicateId = structuredClone(registry);
duplicateId.sources[1].source_id = duplicateId.sources[0].source_id;
assert.equal(validateSourceRegistry(duplicateId).ok, false);

const redistributionWithoutRights = structuredClone(registry);
redistributionWithoutRights.sources[0].allow_redistribution = true;
assert.equal(validateSourceRegistry(redistributionWithoutRights).ok, false);

console.log("Data-source registry gates PASS: zero-cost policy, fail-closed defaults, unique identities, evidence URLs and licensing admission.");
