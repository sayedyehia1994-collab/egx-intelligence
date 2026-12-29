import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const path = new URL("../data/reference/research-exclusion-events.json", import.meta.url);
const register = JSON.parse(await readFile(path, "utf8"));
const events = register.events || [];
const byId = new Map(events.map(event => [event.id, event]));
assert.equal(byId.size, events.length, "exclusion event IDs must be unique");

const expectedWindows = [
  "EGX-2026-11-WKOL-stock-dividend-study-window",
  "EGX-2026-11-CANA-stock-dividend-study-window",
  "EGX-2026-11-MISRLIFE-stock-split-study-window",
  "EGX-2026-11-ORASCOMCONSTRUCTION-capital-increase-study-window",
  "RAYA-GPX-acquisition-announcement-2026-11-29-study-window",
  "EFIH-Tamweely-acquisition-share-issuance-2026-12-14-study-window",
  "DGTZ-mandatory-delisting-proceedings-notice-2026-12-09-study-window",
  "MLIC-ipo-trading-debut-2026-12-03-study-window",
  "BONY-employee-incentive-capital-increase-2026-12-08-study-window",
  "BQDC-ipo-trading-debut-2026-11-02-study-window",
  "BONY-cash-capital-increase-listing-2025-11-17-study-window",
  "VALU-Amazon-strategic-stake-and-ipo-debut-2025-06-23-study-window",
  "RMDA-Art-Pharma-preliminary-acquisition-approval-2026-10-26-study-window",
  "ETRS-NOSCO-acquisition-completion-announcement-2025-09-11-study-window",
  "VALU-1H25-first-listed-earnings-release-2025-08-13-study-window",
  "FWRY-1H25-earnings-release-2025-08-14-study-window",
  "HRHO-2Q25-earnings-release-2025-08-14-study-window",
  "FWRY-9M25-earnings-release-2025-11-13-study-window",
  "COMI-board-approved-bonus-capital-increase-2025-05-12-study-window",
  "COMI-ESOP-16th-tranche-capital-increase-2025-06-01-study-window",
  "COMI-bonus-share-capital-increase-effective-2025-12-17-study-window",
  "SKPC-board-approved-bonus-capital-increase-2025-05-07-study-window",
  "ORAS-OCI-proposed-combination-shareholder-approval-2026-01-22-study-window",
  "ORAS-OCI-combination-completion-2026-11-25-study-window",
  "POUL-five-subsidiary-merger-share-issuance-2026-09-27-study-window",
  "VALU-accelerated-bookbuild-secondary-share-sale-2026-04-19-study-window",
  "ATLC-AlBaraka-mandatory-tender-offer-approval-2026-08-17-study-window",
  "ATLC-AlBaraka-share-swap-tender-offer-execution-2026-09-21-study-window",
  "TMGH-ICON-Sovereign-Fund-Nile-project-partnership-2026-12-03-study-window",
  "MILS-CEO-resignation-and-interim-appointment-2026-12-03-study-window",
  "ORHD-Makadi-Heights-500m-loan-facility-2026-12-21-study-window",
  "GPIM-EGM-failed-quorum-2026-12-21-study-window"
];
for (const id of expectedWindows) {
  const event = byId.get(id);
  assert.ok(event, `missing issuer/corporate-action event window: ${id}`);
  assert.ok(event.ticker);
  assert.match(event.from, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(event.to, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(event.eventDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(event.from <= event.eventDate && event.eventDate <= event.to);
  assert.ok(event.eventId);
  assert.ok(event.eventType);
  assert.notEqual(event.classification, "reported_final_delisting",
    "event-study windows must remain soft sensitivities, not hard delisting exclusions");
}
const dgtzRegime = byId.get("DGTZ-inactive-market-mandatory-delisting-regime-2026");
assert.ok(dgtzRegime);
assert.equal(dgtzRegime.ticker, "DGTZ");
assert.equal(dgtzRegime.from, "2026-12-09");
assert.equal(dgtzRegime.to, "2026-12-27");
assert.equal(dgtzRegime.classification, "inactive_market_mandatory_delisting_process");
assert.equal(events.filter(event=>event.ticker==="DGTZ"&&event.classification==="inactive_market_mandatory_delisting_process").length,1,
  "one official disclosure must map to one canonical inactive-market regime entry");
const pachDelisting = byId.get("PACH-reported-final-delisting-2023");
assert.ok(pachDelisting);
assert.equal(pachDelisting.ticker,"PACH");
assert.equal(pachDelisting.from,"2023-11-19","first OTC/OPR session must be excluded, not the last EGX session");
assert.equal(pachDelisting.to,"2026-12-27");
assert.equal(pachDelisting.classification,"reported_final_delisting");
assert.equal(pachDelisting.primarySourceVerified,false,"reproduced exchange notice is not the original EGX notice");
assert.equal(pachDelisting.primaryOtcClassificationVerified,true);
assert.equal(pachDelisting.effectiveDatePrimarySourceVerified,false);
assert.ok(pachDelisting.source.includes("beta.egx.com.eg"));
for(const [ticker,id,from] of [["SUCE","SUCE-reported-final-delisting-2021","2021-02-08"],["TORA","TORA-reported-final-delisting-2021","2021-02-08"]]){
 const event=byId.get(id);
 assert.ok(event, ticker+" hard delisting event must be registered");
 assert.equal(event.ticker,ticker);
 assert.equal(event.from,from);
 assert.equal(event.classification,"reported_final_delisting");
 assert.equal(event.primaryOtcClassificationVerified,true);
 assert.equal(event.effectiveDatePrimarySourceVerified,false);
 assert.ok(event.source.includes("beta.egx.com.eg"));
const watpDelisting=byId.get("WATP-reported-final-delisting-2020");
assert.ok(watpDelisting);
assert.equal(watpDelisting.ticker,"WATP");
assert.equal(watpDelisting.from,"2020-12-03");
assert.equal(watpDelisting.classification,"reported_final_delisting");
assert.equal(watpDelisting.primaryOtcClassificationVerified,true);
assert.equal(watpDelisting.effectiveDatePrimarySourceVerified,false);
}
assert.ok(pachDelisting.reason.includes("236 later bars"));
const ciraPriceBasis = byId.get("CIRA-cash-dividend-ex-date-2026-12-22-price-basis");
assert.ok(ciraPriceBasis);
assert.equal(ciraPriceBasis.ticker, "CIRA");
assert.equal(ciraPriceBasis.from, "2026-12-22");
assert.equal(ciraPriceBasis.to, "2026-12-22");
assert.equal(ciraPriceBasis.classification, "unverified_corporate_action_price_discontinuity");
assert.equal(ciraPriceBasis.primarySourceVerified, true);

const eventWindows = events.filter(event => /-study-window$/.test(event.id));
assert.ok(eventWindows.length >= expectedWindows.length);
assert.ok(events.some(event => event.ticker === "RAYA" && event.eventType === "acquisition_announcement"));
assert.ok(events.some(event => event.ticker === "EFIH" && event.eventType === "acquisition_share_issuance"));
assert.ok(events.some(event => event.ticker === "BONY" && event.eventType === "employee_incentive_share_issuance"));
assert.ok(events.some(event => event.ticker === "BONY" && event.eventType === "cash_capital_increase_subscription"));
assert.ok(events.some(event => event.ticker === "VALU" && event.eventType === "ipo_trading_debut_with_strategic_stake"));
assert.ok(events.some(event => event.ticker === "VALU" && event.eventType === "earnings_release"));
assert.ok(events.some(event => event.ticker === "FWRY" && event.eventType === "earnings_release" && event.eventDate === "2025-08-14"));
assert.ok(events.some(event => event.ticker === "FWRY" && event.eventType === "earnings_release" && event.eventDate === "2025-11-13"));
assert.ok(events.some(event => event.ticker === "HRHO" && event.eventType === "earnings_release"));
assert.ok(events.some(event => event.ticker === "COMI" && event.eventType === "bonus_share_capital_increase_board_approval"));
assert.ok(events.some(event => event.ticker === "COMI" && event.eventType === "employee_stock_ownership_plan_share_issuance"));
assert.ok(events.some(event => event.ticker === "SKPC" && event.eventType === "bonus_share_capital_increase_board_approval"));
assert.ok(events.some(event => event.ticker === "ORAS" && event.eventType === "merger_combination_shareholder_approval"));
assert.ok(events.some(event => event.ticker === "POUL" && event.eventType === "merger_share_issuance"));
assert.ok(events.some(event => event.ticker === "VALU" && event.eventType === "accelerated_bookbuild_secondary_share_sale"));
assert.ok(events.some(event => event.ticker === "ATLC" && event.eventType === "mandatory_tender_offer_approval"));
assert.ok(events.some(event => event.ticker === "ATLC" && event.eventType === "mandatory_tender_offer_share_swap_execution_announcement"));
assert.ok(events.some(event => event.ticker === "RMDA" && event.eventType === "acquisition_announcement"));
assert.ok(events.some(event => event.ticker === "ETRS" && event.eventType === "acquisition_completion_announcement"));
assert.ok(events.some(event => event.ticker === "DGTZ" && event.classification === "inactive_market_mandatory_delisting_process"));
assert.ok(events.some(event => event.ticker === "TMGH" && event.eventType === "strategic_partnership_announcement"));
assert.ok(events.some(event => event.ticker === "MILS" && event.eventType === "chief_executive_resignation"));
assert.ok(events.some(event => event.ticker === "ORHD" && event.eventType === "subsidiary_financing_agreement"));
assert.ok(events.some(event => event.ticker === "GPIM" && event.eventType === "extraordinary_general_meeting_failed_quorum"));

console.log("Issuer event exclusion registry contract PASS.");
