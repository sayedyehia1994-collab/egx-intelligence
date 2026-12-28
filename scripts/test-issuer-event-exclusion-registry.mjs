import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const path = new URL("../data/reference/research-exclusion-events.json", import.meta.url);
const register = JSON.parse(await readFile(path, "utf8"));
const events = register.events || [];
const byId = new Map(events.map(event => [event.id, event]));
const hardRegimeClassifications = new Set([
  "reported_final_delisting",
  "inactive_market_mandatory_delisting_process",
  "special_trading_mechanism_review"
]);
for (const event of events.filter(item => hardRegimeClassifications.has(item.classification))) {
  assert.equal(typeof event.sourceQuality, "string", `${event.id} must state evidence quality`);
  assert.equal(typeof event.primarySourceVerified, "boolean", `${event.id} must state primary-source verification`);
}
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
  "GPIM-EGM-failed-quorum-2026-12-21-study-window",
  "FTNS-proposed-rights-issue-2025-08-study-window",
  "MAAL-bonus-share-2-for-5-2022-study-window",
  "IEEC-relisting-2021-trading-commencement-study-window",
  "CFGH-AIVC-demerger-ticker-change-2024-study-window"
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
const dgtzProceedings = byId.get("DGTZ-mandatory-delisting-proceedings-2026");
assert.ok(dgtzProceedings);
assert.equal(dgtzProceedings.ticker, "DGTZ");
assert.equal(dgtzProceedings.from, "2026-12-09");
assert.equal(dgtzProceedings.to, "2026-12-27");
assert.equal(dgtzProceedings.classification, "inactive_market_mandatory_delisting_process");
assert.equal(dgtzProceedings.primarySourceVerified, true);
const suceDelisting = byId.get("SUCE-reported-final-delisting-2021");
assert.ok(suceDelisting);
assert.equal(suceDelisting.ticker, "SUCE");
assert.equal(suceDelisting.from, "2021-02-08");
assert.equal(suceDelisting.to, "2026-12-24");
assert.equal(suceDelisting.classification, "reported_final_delisting");
assert.equal(suceDelisting.primarySourceVerified, false);
assert.equal(suceDelisting.sourceQuality, "secondary_reproduction_of_egx_listing_committee_final_delisting_decision");
assert.ok(suceDelisting.source.includes("/news/3759818/"));
assert.ok(suceDelisting.note.includes("/news/3835894/"));

const pachDelisting = byId.get("PACH-reported-final-delisting-2023");
assert.ok(pachDelisting);
assert.equal(pachDelisting.ticker, "PACH");
assert.equal(pachDelisting.from, "2023-11-17");
assert.equal(pachDelisting.classification, "reported_final_delisting");
assert.equal(pachDelisting.primarySourceVerified, false);
assert.equal(pachDelisting.sourceQuality, "secondary_reproduction_of_egx_listing_committee_final_delisting_decision");
assert.ok(pachDelisting.source.includes("/news/4215774/"));
assert.ok(pachDelisting.reason.includes("19 November 2023"));

const cosgAuction = byId.get("EGX-2022-auction-price-discovery-COSG");
assert.ok(cosgAuction);
assert.equal(cosgAuction.ticker, "COSG");
assert.equal(cosgAuction.from, "2022-11-06");
assert.equal(cosgAuction.to, "2022-11-10");
assert.equal(cosgAuction.classification, "special_trading_mechanism_review");
assert.equal(cosgAuction.primarySourceVerified, true);
assert.ok(cosgAuction.source.includes("EGX-annual-report-2022.pdf"));

const reacAuction = byId.get("EGX-2022-auction-price-discovery-REAC");
assert.ok(reacAuction);
assert.equal(reacAuction.ticker, "REAC");
assert.equal(reacAuction.classification, "special_trading_mechanism_review");
assert.equal(reacAuction.primarySourceVerified, true);

const appcDelisting = byId.get("APPC-reported-compulsory-delisting-2020");
assert.ok(appcDelisting);
assert.equal(appcDelisting.ticker, "APPC");
assert.equal(appcDelisting.from, "2020-12-11");
assert.equal(appcDelisting.classification, "reported_final_delisting");
assert.equal(appcDelisting.primarySourceVerified, false);
assert.ok(appcDelisting.source.includes("/news/3733081/"));

const iraxDelisting = byId.get("IRAX-reported-final-delisting-2023");
assert.ok(iraxDelisting);
assert.equal(iraxDelisting.ticker, "IRAX");
assert.equal(iraxDelisting.from, "2023-10-09");
assert.equal(iraxDelisting.classification, "reported_final_delisting");
assert.equal(iraxDelisting.primarySourceVerified, false);
assert.ok(iraxDelisting.source.includes("/news/4192138/"));
assert.ok(iraxDelisting.note.includes("rns-pdf.londonstockexchange.com"));

const gtheDelisting = byId.get("GTHE-reported-final-delisting-2019");
assert.ok(gtheDelisting);
assert.equal(gtheDelisting.ticker, "GTHE");
assert.equal(gtheDelisting.from, "2019-09-10");
assert.equal(gtheDelisting.classification, "reported_final_delisting");
assert.equal(gtheDelisting.primarySourceVerified, false);
assert.ok(gtheDelisting.source.includes("veon.com/newsroom/press-releases"));
assert.ok(gtheDelisting.note.includes("suspension notice is not treated as the final-delisting date"));

const dcrcDelisting = byId.get("DCRC-reported-final-delisting-2023");
assert.ok(dcrcDelisting);
assert.equal(dcrcDelisting.ticker, "DCRC");
assert.equal(dcrcDelisting.from, "2023-12-01");
assert.equal(dcrcDelisting.classification, "reported_final_delisting");
assert.equal(dcrcDelisting.primarySourceVerified, false);
assert.ok(dcrcDelisting.source.includes("NewsID=1274344"));
assert.ok(dcrcDelisting.note.includes("ent.news/2026/11/399.pdf"));

const ieecRelisting = byId.get("IEEC-relisting-2021-trading-commencement-study-window");
assert.ok(ieecRelisting);
assert.equal(ieecRelisting.ticker, "IEEC");
assert.equal(ieecRelisting.from, "2021-12-06");
assert.equal(ieecRelisting.to, "2021-12-27");
assert.equal(ieecRelisting.eventDate, "2021-12-27");
assert.equal(ieecRelisting.classification, "issuer_event_study_window");
assert.equal(ieecRelisting.primarySourceVerified, false);

const cfghDemerger = byId.get("CFGH-AIVC-demerger-ticker-change-2024-study-window");
assert.ok(cfghDemerger);
assert.equal(cfghDemerger.ticker, "CFGH");
assert.equal(cfghDemerger.from, "2024-03-17");
assert.equal(cfghDemerger.to, "2024-03-24");
assert.equal(cfghDemerger.eventDate, "2024-03-24");
assert.equal(cfghDemerger.classification, "issuer_event_study_window");
assert.equal(cfghDemerger.primarySourceVerified, true);
assert.ok(cfghDemerger.source.includes("concretefashiongroup.com"));

const maalBonus = byId.get("MAAL-bonus-share-2-for-5-2022-study-window");
assert.ok(maalBonus);
assert.equal(maalBonus.ticker, "MAAL");
assert.equal(maalBonus.from, "2022-01-11");
assert.equal(maalBonus.to, "2022-01-13");
assert.equal(maalBonus.eventDate, "2022-01-13");
assert.equal(maalBonus.eventType, "bonus_share_issue_2_for_5_secondary_adjusted_date");
assert.equal(maalBonus.classification, "issuer_event_study_window");
assert.equal(maalBonus.primarySourceVerified, false);
assert.ok(maalBonus.reason.includes("109.88% move is not explained"));

const watpDelisting = byId.get("WATP-reported-final-delisting-2020");
assert.ok(watpDelisting);
assert.equal(watpDelisting.ticker, "WATP");
assert.equal(watpDelisting.from, "2020-12-03");
assert.equal(watpDelisting.classification, "reported_final_delisting");
assert.equal(watpDelisting.primarySourceVerified, false);
assert.equal(watpDelisting.sourceQuality, "secondary_reproduction_of_egx_listing_committee_final_delisting_decision");
assert.ok(watpDelisting.source.includes("/announcements/1277216/"));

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
assert.ok(events.some(event => event.ticker === "FTNS" &&
  event.eventType === "proposed_cash_rights_issue_later_rejected" &&
  event.from === "2025-08-04" && event.to === "2025-08-31" &&
  event.classification === "issuer_event_study_window"));

console.log("Issuer event exclusion registry contract PASS.");
