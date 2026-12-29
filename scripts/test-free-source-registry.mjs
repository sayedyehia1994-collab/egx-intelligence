import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const registry=JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json",import.meta.url),"utf8"));
assert.equal(registry.schema_version,"1.0.0");
assert.equal(registry.policy,"free_sources_first");
assert.ok(Array.isArray(registry.sources)&&registry.sources.length>=9);
const ids=registry.sources.map(s=>s.id);
assert.equal(new Set(ids).size,ids.length,"source IDs must be unique");

const allowedAutomation=[
  "not_verified",
  "candidate_for_sandbox_test_only",
  "experimental_only",
  "blocked_pending_identity_and_contract_review",
  "blocked_by_published_terms",
  "blocked_pending_api_key_and_rights_approval",
  "bounded_internal_research_only_after_terms_review",
  "bounded_research_only_terms_prohibit_bulk_copy",
];
const allowedStorage=[
  "not_verified",
  "personal_use_only_claimed_by_site; automated_platform_storage_and_redisplay_not_verified",
  "personal_use_terms_must_be_reviewed",
  "no_automated_scraping_or_data_republication_per_published_terms",
  "reasonable_bounded_query_results_for_internal_research_only; no_bulk_archive_replication",
  "no_bulk_copy_or_resale; internal_bounded_queries_only_subject_to_provider_terms",
  "personal_use_only; public_repository_storage_and_redistribution_not_verified",
];
for(const source of registry.sources){
  assert.ok(source.id&&source.name&&source.class&&source.access&&source.admission,"each source needs identity, access and admission policy");
  assert.ok(allowedAutomation.includes(source.automation_status),"unknown automation status must not be silently approved");
  assert.ok(allowedStorage.includes(source.storage_rights),"unexpected storage-rights state");
  if(source.id==="datacedar_free") assert.equal(source.display_rights,"raw_data_redistribution_prohibited");
  else if(source.id==="egx_mcp_unofficial") assert.equal(source.display_rights,"redistribution_not_authorized_by_exchange");
  else assert.equal(source.display_rights,"not_verified");
}
for(const id of ["cbe_official_sovereign_debt","egx_official","fra_official","mcdr_official","issuer_ir","egx0_eod","datacedar_free","yahoo_yfinance","arab_finance","egxapi_unverified","egx_mcp_unofficial"]){
  assert.ok(ids.includes(id),"missing required source: "+id);
}
assert.ok(registry.explicit_exclusions.includes("EGID_paid_products"));
assert.ok(registry.explicit_exclusions.includes("ICE_paid_products"));
assert.ok(registry.invariants.includes("free_access_does_not_imply_automation_permission"));
assert.ok(registry.invariants.includes("public_view_does_not_imply_storage_or_redistribution_rights"));

const cbe=registry.sources.find(s=>s.id==="cbe_official_sovereign_debt");
assert.equal(cbe.automation_status,"not_verified");
assert.equal(cbe.storage_rights,"personal_use_only; public_repository_storage_and_redistribution_not_verified");
assert.equal(cbe.display_rights,"not_verified");
assert.match(cbe.admission,/blocked_pending_written_permission_and_private_storage/);
assert.ok(cbe.urls.includes("https://www.cbe.org.eg/en/auctions/egp-t-bills"));
assert.ok(registry.invariants.includes("cbe_website_disclaimer_does_not_explicitly_authorize_automated_capture_or_public_redistribution"));
assert.ok(registry.invariants.includes("public_repository_must_not_store_or_redistribute_source_data_without_explicit_rights"));

assert.equal(registry.sources.find(s=>s.id==="egxapi_unverified").automation_status,"blocked_pending_identity_and_contract_review");
assert.equal(registry.sources.find(s=>s.id==="egx0_eod").automation_status,"blocked_by_published_terms");
const dc=registry.sources.find(s=>s.id==="datacedar_free");
assert.equal(dc.automation_status,"bounded_internal_research_only_after_terms_review");
assert.match(dc.storage_rights,/internal_research_only/);
assert.equal(dc.display_rights,"raw_data_redistribution_prohibited");
assert.ok(registry.invariants.includes("datacedar_free_tier_is_historical_research_data_not_official_realtime_feed"));
assert.ok(registry.invariants.includes("datacedar_terms_prohibit_bulk_archive_replication_and_raw_data_redistribution"));
assert.ok(registry.invariants.includes("datacedar_adapter_is_bounded_internal_research_only_not_production_ingestion"));
assert.ok(registry.invariants.includes("egx0_terms_prohibit_automated_scraping_and_data_republication"));
const egxMcp=registry.sources.find(s=>s.id==="egx_mcp_unofficial");
assert.equal(egxMcp.automation_status,"bounded_research_only_terms_prohibit_bulk_copy");
assert.ok(registry.invariants.includes("egx_mcp_is_unofficial_and_exchange_has_not_authorized_redistribution"));

console.log("Free-source registry PASS: unique IDs and conservative source rights gates.");
