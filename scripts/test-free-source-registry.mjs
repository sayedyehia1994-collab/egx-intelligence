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
 assert.ok(["not_verified","candidate_for_sandbox_test_only","experimental_only","blocked_pending_identity_and_contract_review","blocked_by_published_terms","blocked_pending_api_key_and_rights_approval","bounded_internal_research_only_after_terms_review","bounded_research_only_terms_prohibit_bulk_copy"].includes(source.automation_status),"unknown automation status must not be silently approved");
 assert.ok(["not_verified","personal_use_only_claimed_by_site; automated_platform_storage_and_redisplay_not_verified","personal_use_terms_must_be_reviewed","no_automated_scraping_or_data_republication_per_published_terms","reasonable_bounded_query_results_for_internal_research_only; no_bulk_archive_replication","no_bulk_copy_or_resale; internal_bounded_queries_only_subject_to_provider_terms"].includes(source.storage_rights),"unexpected storage-rights state");
 if(source.id==="datacedar_free") assert.equal(source.display_rights,"raw_data_redistribution_prohibited");
 else if(source.id==="egx_mcp_unofficial") assert.equal(source.display_rights,"redistribution_not_authorized_by_exchange");
 else assert.equal(source.display_rights,"not_verified");
}
for(const id of ["egx_official","fra_official","mcdr_official","issuer_ir","egx0_eod","datacedar_free","yahoo_yfinance","arab_finance","egxapi_unverified","egx_mcp_unofficial","egid_authorized_distributor"])assert.ok(ids.includes(id),"missing required source: "+id);
assert.ok(registry.explicit_exclusions.includes("EGID_paid_products"));
assert.ok(registry.invariants.includes("egid_is_egx_market_data_distribution_route_but_not_automatically_licensed"));
assert.ok(registry.explicit_exclusions.includes("ICE_paid_products"));
assert.ok(registry.invariants.includes("free_access_does_not_imply_automation_permission"));
assert.ok(registry.invariants.includes("public_view_does_not_imply_storage_or_redistribution_rights"));
assert.equal(registry.sources.find(s=>s.id==="egxapi_unverified").automation_status,"blocked_pending_identity_and_contract_review");
assert.equal(registry.sources.find(s=>s.id==="egx0_eod").automation_status,"blocked_by_published_terms");
assert.equal(registry.sources.find(s=>s.id==="egx0_eod").storage_rights,"no_automated_scraping_or_data_republication_per_published_terms");
const dc=registry.sources.find(s=>s.id==="datacedar_free");
assert.equal(dc.automation_status,"bounded_internal_research_only_after_terms_review");
assert.match(dc.storage_rights,/internal_research_only/);
assert.equal(dc.display_rights,"raw_data_redistribution_prohibited");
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

assert.deepEqual(dc.coverage.slice(0,3),[
 "provider_directory_lists_261_EGX_listings_as_of_2026-12-29",
 "only_3_of_261_listings_have_enough_recent_daily_prices_for_a_full_data_page_as_of_2026-12-29",
 "directory_size_is_not_bar_coverage_or_continuous_history"
]);
assert.equal(dc.terms_review.reviewed_at,"2026-12-29");
assert.equal(dc.terms_review.project_credentials,"not_supplied");
assert.equal(dc.terms_review.live_requests,"not_performed");
assert.match(dc.admission,/not_suitable_for_full_universe_EGX_technical_engine/);
assert.ok(registry.invariants.includes("datacedar_egx_directory_lists_261_but_only_3_have_sufficient_recent_daily_coverage_as_of_2026-12-29"));
assert.ok(registry.invariants.includes("datacedar_terms_allow_bounded_internal_research_but_prohibit_substantial_archive_replication_and_raw_data_redistribution"));
assert.ok(registry.invariants.includes("datacedar_project_has_no_api_key_and_no_live_requests_have_been_performed"));

console.log("Free-source registry PASS: unique IDs, official/free candidates, and conservative source rights gates.");
