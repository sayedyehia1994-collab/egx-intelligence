import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const registry=JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json",import.meta.url),"utf8"));
assert.equal(registry.schema_version,"1.0.0");
assert.equal(registry.policy,"free_sources_first");
assert.ok(Array.isArray(registry.sources)&&registry.sources.length>=9);
const ids=registry.sources.map(s=>s.id);
assert.equal(new Set(ids).size,ids.length,"source IDs must be unique");
for(const source of registry.sources){
 assert.ok(source.id&&source.name&&source.class&&source.access&&source.admission,"each source needs identity, access and admission policy");
 assert.ok(typeof source.automation_status==="string"&&source.automation_status.trim(),"each source needs an explicit automation status");
 assert.ok(typeof source.storage_rights==="string"&&source.storage_rights.trim(),"each source needs an explicit storage-rights statement");
 assert.ok(typeof source.display_rights==="string"&&source.display_rights.trim(),"each source needs an explicit display-rights statement");
 assert.ok(!/approved/i.test(source.automation_status),"automation status must not imply permission approval");
 if(source.id==="egx0_eod") assert.match(source.storage_rights,/automated_scraping_and_data_republication_prohibited/);
 if(source.id==="datacedar_free") {
  assert.match(source.storage_rights,/internal_research_only/);
  assert.match(source.storage_rights,/no_bulk_archive_replication/);
  assert.match(source.display_rights,/redistribution_prohibited/);
 }
 if(source.id==="yahoo_yfinance") assert.match(source.storage_rights,/automated_collection/);
 if(source.id==="egx_mcp_unofficial") {
  assert.match(source.storage_rights,/no_bulk_copy/);
  assert.match(source.display_rights,/redistribution_not_authorized_by_exchange/);
 }
}
for(const id of ["egx_official","fra_official","mcdr_official","issuer_ir","egx0_eod","datacedar_free","yahoo_yfinance","arab_finance","egxapi_unverified","egx_mcp_unofficial","egid_authorized_distributor"])assert.ok(ids.includes(id),"missing required source: "+id);
assert.ok(registry.explicit_exclusions.includes("EGID_paid_products"));
assert.ok(registry.invariants.includes("egid_is_egx_market_data_distribution_route_but_not_automatically_licensed"));
assert.ok(registry.explicit_exclusions.includes("ICE_paid_products"));
assert.ok(registry.invariants.includes("free_access_does_not_imply_automation_permission"));
assert.ok(registry.invariants.includes("public_view_does_not_imply_storage_or_redistribution_rights"));
assert.equal(registry.sources.find(s=>s.id==="egxapi_unverified").automation_status,"blocked_pending_identity_and_contract_review");
assert.equal(registry.sources.find(s=>s.id==="egx0_eod").automation_status,"blocked_by_published_terms");
assert.match(registry.sources.find(s=>s.id==="egx0_eod").storage_rights,/automated_scraping_and_data_republication_prohibited/);
const dc=registry.sources.find(s=>s.id==="datacedar_free");
assert.equal(dc.automation_status,"bounded_internal_research_only_after_terms_review");
assert.match(dc.storage_rights,/internal_research_only/);
assert.match(dc.display_rights,/raw_or_substantially_similar_data_redistribution_prohibited/);
assert.ok(registry.invariants.includes("datacedar_free_tier_is_historical_research_data_not_official_realtime_feed"));
assert.ok(registry.invariants.includes("datacedar_terms_prohibit_bulk_archive_replication_and_raw_data_redistribution"));
assert.ok(registry.invariants.includes("datacedar_candidate_is_not_approved_for_platform_ingestion"));
assert.ok(registry.invariants.includes("egx0_terms_prohibit_automated_scraping_and_data_republication"));
const egxMcp=registry.sources.find(s=>s.id==="egx_mcp_unofficial");
assert.equal(egxMcp.automation_status,"bounded_research_only_terms_prohibit_bulk_copy");
assert.ok(registry.invariants.includes("egx_mcp_is_unofficial_and_exchange_has_not_authorized_redistribution"));
const egid=registry.sources.find(s=>s.id==="egid_authorized_distributor");
assert.equal(egid.free_access,"not_claimed; commercial and delayed-feed terms must be requested from EGID");
assert.equal(egid.url,"https://egidegypt.com/market-data.html");
assert.equal(egid.automation_status,"blocked_pending_api_key_and_rights_approval");
assert.equal(egid.storage_rights,"not_verified");
assert.equal(egid.display_rights,"not_verified");
assert.match(egid.access,/marketdata@egidegypt.com/);
assert.equal(egid.public_api_documentation.swagger_ui,"https://indx.egidegypt.com/index.html");
assert.equal(egid.public_api_documentation.openapi_document,"https://indx.egidegypt.com/swagger/v1/swagger.json");
assert.equal(egid.public_api_documentation.integration_status,"documentation_discovered_not_authenticated_not_tested");
assert.deepEqual(egid.public_api_documentation.documented_endpoints.map(x=>x.path),["/api/Feed/GetEGXINDICESDETAILS","/api/Settings/GetToken"]);
assert.equal(egid.public_api_documentation.credential_status,"no_project_credentials_supplied_or_requested");
assert.ok(registry.explicit_exclusions.includes("EGID_paid_products"));
console.log("Free-source registry PASS: unique IDs, official/free candidates, and conservative source rights gates.");
