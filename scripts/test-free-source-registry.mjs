import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const registry=JSON.parse(await readFile(new URL("../data/reference/free-market-data-sources.json",import.meta.url),"utf8"));
assert.equal(registry.schema_version,"1.0.0");
assert.equal(registry.policy,"free_sources_first");
assert.ok(Array.isArray(registry.sources)&&registry.sources.length>=17);
const ids=registry.sources.map(s=>s.id);
assert.equal(new Set(ids).size,ids.length,"source IDs must be unique");
for(const source of registry.sources){
 assert.ok(source.id&&source.name&&source.class&&source.access&&source.admission,"each source needs identity, access and admission policy");
 assert.ok(["not_verified","blocked_paid_service_not_approved","candidate_for_sandbox_test_only","experimental_only","blocked_pending_identity_and_contract_review","blocked_by_published_terms","blocked_pending_api_key_and_rights_approval","bounded_internal_research_only_after_terms_review","bounded_research_only_terms_prohibit_bulk_copy","blocked_by_published_terms"].includes(source.automation_status),"unknown automation status must not be silently approved");
 assert.ok(["not_verified","personal_use_only_claimed_by_site; automated_platform_storage_and_redisplay_not_verified","personal_use_terms_must_be_reviewed","no_automated_scraping_or_data_republication_per_published_terms","reasonable_bounded_query_results_for_internal_research_only; no_bulk_archive_replication","no_bulk_copy_or_resale; internal_bounded_queries_only_subject_to_provider_terms","no_automated_scraping_or_data_republication_per_published_terms"].includes(source.storage_rights),"unexpected storage-rights state");
 if(source.id==="datacedar_free") assert.equal(source.display_rights,"raw_data_redistribution_prohibited");
 else if(source.id==="egx_mcp_unofficial") assert.equal(source.display_rights,"redistribution_not_authorized_by_exchange");
 else assert.equal(source.display_rights,"not_verified");
}
for(const id of ["egx_official","fra_official","mcdr_official","issuer_ir","egx0_eod","datacedar_free","yahoo_yfinance","arab_finance","egxapi_unverified","egx_mcp_unofficial","egid_authorized_distributor","egx_data_yahoo_proxy_demo","egx_news_paid","apify_egx_stock_data_actor","egxpy_tvdatafeed_demo","egxlytics_neurosystems_platform","sikafinance_egxidx_csv"])assert.ok(ids.includes(id),"missing required source: "+id);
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
console.log("Free-source registry PASS: unique IDs, official/free candidates, and conservative source rights gates.");

const egxDemo=registry.sources.find(s=>s.id==="egx_data_yahoo_proxy_demo");
assert.equal(egxDemo.automation_status,"experimental_only");
assert.match(egxDemo.access,/Yahoo Finance.*corsproxy\.io/);
assert.equal(egxDemo.storage_rights,"personal_use_terms_must_be_reviewed");
assert.match(egxDemo.admission,/not_an_independent_or_authoritative_source|reject_as_independent_or_authoritative_source/);
const egxNews=registry.sources.find(s=>s.id==="egx_news_paid");
assert.equal(egxNews.automation_status,"blocked_paid_service_not_approved");
assert.equal(egxNews.display_rights,"not_verified");
const apify=registry.sources.find(s=>s.id==="apify_egx_stock_data_actor");
assert.equal(apify.automation_status,"blocked_paid_service_not_approved");
assert.match(apify.admission,/upstream data rights or continuity/);
assert.equal(egid.additional_public_api_documentation.swagger_ui,"https://ticker.egidegypt.com/index.html");
assert.equal(egid.additional_public_api_documentation.integration_status,"public_documentation_discovered_not_authenticated_not_tested");
assert.ok(egid.additional_public_api_documentation.documented_endpoints.some(x=>x.path==="/api/Feed/GetSymbolHistory"));
assert.ok(registry.invariants.includes("public_swagger_documentation_does_not_grant_EGID_API_entitlement_or_data_rights"));
assert.ok(registry.explicit_exclusions.includes("YAHOO_FINANCE_PROXY_DEMOS_AS_AUTHORITY"));

const api=registry.sources.find(s=>s.id==="egxapi_unverified");
assert.equal(api.automation_status,"blocked_pending_identity_and_contract_review");
assert.equal(api.storage_rights,"not_verified");
assert.match(api.admission,/placeholder/);
assert.match(api.evidence.legal_observation,/placeholder/);
const egxpy=registry.sources.find(s=>s.id==="egxpy_tvdatafeed_demo");
assert.equal(egxpy.automation_status,"experimental_only");
assert.match(egxpy.admission,/MIT applies to wrapper code only/);
assert.match(egxpy.evidence.readme,/tvDatafeed/);
const neuro=registry.sources.find(s=>s.id==="egxlytics_neurosystems_platform");
assert.equal(neuro.automation_status,"blocked_by_published_terms");
assert.match(neuro.storage_rights,/no_automated_scraping/);
const sika=registry.sources.find(s=>s.id==="sikafinance_egxidx_csv");
assert.equal(sika.automation_status,"not_verified");
assert.match(sika.coverage.join(" "),/EGX 30 index/);
assert.match(sika.coverage.join(" "),/one month per download/);
for(const invariant of [
 "egxapi_terms_are_placeholder_draft_and_do_not_establish_data_or_api_licence",
 "egxpy_mit_client_code_does_not_license_tradingview_upstream_data",
 "egxlytics_terms_prohibit_automated_extraction_and_redistribution_of_platform_data",
 "sikafinance_EGXIDX_page_is_EGX30_index_only_with_one_month_download_window_not_full_stock_universe"
]) assert.ok(registry.invariants.includes(invariant),"missing invariant: "+invariant);
console.log("Additional source checks PASS: EGXAPI legal placeholder, EGXPY upstream rights, EGXLytics extraction restrictions, and Sika limited index coverage.");

const official=registry.sources.find(s=>s.id==="egx_official");
assert.ok(official.coverage.includes("daily_market_watch_snapshot_for_listed_securities"));
assert.ok(official.coverage.includes("official_monthly_market_reports_with_market_and_selected_stock_aggregates"));
assert.ok(official.coverage.includes("daily_index_since_inception_ohlc_pages"));
assert.match(official.admission,/not_a_substitute|supplementary|validation/);
for(const invariant of [
 "official_egx_index_history_is_not_individual_stock_ohlcv",
 "official_egx_monthly_reports_are_not_daily_per_stock_ohlcv",
 "capital_market_law_article_102_daily_bulletin_archive_and_reuse_rights_remain_unverified"
]) assert.ok(registry.invariants.includes(invariant),"missing official EGX invariant: "+invariant);
console.log("Official EGX public market-watch, index-history and monthly-report boundaries PASS.");
