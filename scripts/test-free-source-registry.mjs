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
 assert.ok(["not_verified","personal_use_only; automated_scraping_and_data_republication_prohibited","personal_use_only_claimed_by_site; automated_platform_storage_and_redisplay_not_verified","personal_use_terms_must_be_reviewed","no_automated_scraping_or_data_republication_per_published_terms","reasonable_bounded_query_results_for_internal_research_only; no_bulk_archive_replication","no_bulk_copy_or_resale; internal_bounded_queries_only_subject_to_provider_terms","internal_bounded_queries_only; reasonable query results and derived analytics may be retained for internal research; systematic acquisition, mirroring or maintaining a substitute for a substantial portion of the archive is prohibited without separate written order","automated_collection_and_database_or_archive_creation_restricted_by_yahoo_terms; redistribution_not_permitted_without_explicit_rights","prohibited_for_automated_collection_or_dataset_creation_without_express_prior_written_consent","MIT_license_covers_software_only; upstream_market_data_storage_rights_not_granted_by_borsa_license_and_must_be_verified_per_provider","not_verified_and_not_authorized_for_project_archiving","not_authorized; repository says browser fetch only and no storage, but that does not grant platform rights","not_verified; no Egypt-specific retention/archive permission established","personal-use FAQ explicitly permits private storage, manipulation, analysis, backtesting and automated calculations for one individual","not_verified_for_external_private_archive_or_systematic_EOD_collection"].includes(source.storage_rights),"unexpected storage-rights state");
 if(source.id==="datacedar_free") assert.equal(source.display_rights,"raw_or_substantially_similar_data_redistribution_prohibited; derived results must not expose or enable reconstruction of substantial records");
 else if(source.id==="egx_mcp_unofficial") assert.equal(source.display_rights,"redistribution_not_authorized_by_exchange");
 else if(source.id==="eodhd_global_api") assert.match(source.display_rights,/owner-only private display/);
 else assert.ok(typeof source.display_rights==="string"&&source.display_rights.length>0,"every source needs an explicit display-rights state");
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
assert.match(dc.storage_rights,/internal_bounded_queries_only/);
assert.match(dc.storage_rights,/systematic acquisition, mirroring or maintaining a substitute/);
assert.equal(dc.display_rights,"raw_or_substantially_similar_data_redistribution_prohibited; derived results must not expose or enable reconstruction of substantial records");
assert.ok(registry.invariants.includes("datacedar_free_tier_is_historical_research_data_not_official_realtime_feed"));
assert.ok(registry.invariants.includes("datacedar_terms_prohibit_bulk_archive_replication_and_raw_data_redistribution"));
assert.ok(registry.invariants.includes("datacedar_candidate_is_not_approved_for_platform_ingestion"));
assert.equal(dc.automation_status,"bounded_research_only_terms_prohibit_bulk_copy");
assert.match(dc.coverage.join(" "),/261_EGX_symbol_pages/);
assert.match(dc.admission,/not_admitted_for_full_universe_daily_ingestion/);
const eodhd=registry.sources.find(s=>s.id==="eodhd_global_api");
assert.equal(eodhd.automation_status,"not_admitted_free_plan_daily_quota_is_insufficient_for_documented_whole_exchange_bulk_request_and_277_symbol_coverage; paid_plans_excluded");
assert.match(eodhd.free_access,/20 API calls\/day/);
assert.match(eodhd.coverage.join(" "),/277_active_tickers/);
assert.match(eodhd.admission,/Do not integrate under current no-purchase policy/);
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
assert.equal(egid.public_api_documentation.feed_api_v1.swagger_ui,"https://ticker.egidegypt.com/index.html");
assert.equal(egid.public_api_documentation.feed_api_v1.openapi_document,"https://ticker.egidegypt.com/swagger/v1/swagger.json");
assert.equal(egid.public_api_documentation.feed_api_v1.integration_status,"documentation_discovered_not_authenticated_not_tested");
assert.equal(egid.public_api_documentation.feed_api_v1.rights_status,"no_free_personal_automation_storage_or_processing_entitlement_verified");
assert.deepEqual(egid.public_api_documentation.feed_api_v1.eod_research_routes.slice(0,4).map(x=>x.path),[
 "/api/Feed/GetAllSymbolsChartByDateRange",
 "/api/Feed/GetSymbolsChartByDateRange",
 "/api/Feed/GetSymbolHistory",
 "/api/Feed/GetSymbolHistories"
]);
assert.equal(egid.public_api_documentation.feed_api_v1.authentication_routes[0].path,"/api/Settings/GetToken");
assert.ok(egid.public_api_documentation.feed_api_v1.market_watch_routes.some(x=>x.path==="/api/Feed/GetAllMarketWatch"));
assert.ok(egid.public_api_documentation.feed_api_v1.delayed_feed_routes.some(x=>x.path==="/api/DelayedFeed/getSymbolHistory"));
assert.ok(egid.public_api_documentation.feed_api_v1.swagger_ui_observation.verified_schema_names.includes("SymbolChartByDateRequest"));
assert.equal(egid.public_api_documentation.feed_api_v1.schema_status,"schema_names_visible_in_public_UI; OpenAPI JSON body and detailed request/response schemas not retrieved or validated");
assert.equal(egid.public_api_documentation.feed_api_v1.full_universe_status,"not_verified; no authenticated call, response sample, symbol count, per-symbol completeness or end-of-day finalization check performed");
assert.match(egid.public_api_documentation.feed_api_v1.delayed_route_group,/No free access/);
assert.match(egid.public_api_documentation.feed_api_v1.observation,/not retrievable/);
assert.deepEqual(egid.uses,{collect:"denied",store:"denied",process:"denied",display:"denied",redistribute:"denied"});
assert.ok(registry.explicit_exclusions.includes("EGID_paid_products"));
console.log("Free-source registry PASS: unique IDs, official/free candidates, and conservative source rights gates.");
