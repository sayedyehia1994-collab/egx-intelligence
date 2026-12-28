import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const registry = JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json", import.meta.url), "utf8"));
assert.equal(registry.schema_version, "1.0.0");
assert.equal(registry.policy, "free_sources_first");
assert.ok(Array.isArray(registry.sources) && registry.sources.length >= 8);
const ids = registry.sources.map(source => source.id);
assert.equal(new Set(ids).size, ids.length, "source IDs must be unique");
for (const source of registry.sources) {
  assert.ok(source.id && source.name && source.class && source.access && source.admission, "each source needs identity, access and admission policy");
  assert.ok(["not_verified", "candidate_for_sandbox_test_only", "experimental_only", "blocked_pending_identity_and_contract_review", "blocked_by_published_terms", "blocked_pending_api_key_and_rights_approval", "bounded_internal_research_only_after_terms_review"].includes(source.automation_status), "unknown automation status must not be silently approved");
  assert.ok(["not_verified", "personal_use_only_claimed_by_site; automated_platform_storage_and_redisplay_not_verified", "personal_use_terms_must_be_reviewed", "no_automated_scraping_or_data_republication_per_published_terms", "reasonable_bounded_query_results_for_internal_research_only; no_bulk_archive_replication"].includes(source.storage_rights), "unexpected storage-rights state");
  if (source.id === "datacedar_free") assert.equal(source.display_rights, "raw_data_redistribution_prohibited");
  else assert.ok(source.display_rights === "not_verified", "display rights must remain explicitly unverified");
}
for (const id of ["egx_official", "fra_official", "mcdr_official", "issuer_ir", "egx0_eod", "datacedar_free", "yahoo_yfinance", "arab_finance", "egxapi_unverified"]) {
  assert.ok(ids.includes(id), "missing required source: " + id);
}
assert.ok(registry.explicit_exclusions.includes("EGID_paid_products"));
assert.ok(registry.explicit_exclusions.includes("ICE_paid_products"));
assert.ok(registry.invariants.includes("free_access_does_not_imply_automation_permission"));
assert.ok(registry.invariants.includes("public_view_does_not_imply_storage_or_redistribution_rights"));
const egxapi = registry.sources.find(source => source.id === "egxapi_unverified");
assert.equal(egxapi.automation_status, "blocked_pending_identity_and_contract_review");
const egx0 = registry.sources.find(source => source.id === "egx0_eod");
assert.equal(egx0.automation_status, "blocked_by_published_terms");
const datacedar = registry.sources.find(source => source.id === "datacedar_free");
assert.equal(datacedar.automation_status, "bounded_internal_research_only_after_terms_review");
assert.equal(datacedar.storage_rights, "not_verified");
assert.equal(datacedar.display_rights, "not_verified");
assert.ok(registry.invariants.includes("datacedar_free_tier_is_historical_research_data_not_official_realtime_feed"));\nassert.ok(registry.invariants.includes("datacedar_terms_prohibit_bulk_archive_replication_and_raw_data_redistribution"));\nassert.ok(registry.invariants.includes("datacedar_adapter_is_bounded_internal_research_only_not_production_ingestion"));
assert.ok(registry.invariants.includes("egx0_terms_prohibit_automated_scraping_and_data_republication"));
console.log("Free-source registry PASS: unique IDs, required official/free candidates, conservative rights and automation gates.");
