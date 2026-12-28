import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const register = JSON.parse(await readFile("data/reference/issuer-events-register.json", "utf8"));
assert.equal(register.schemaVersion, 1);
assert.ok(Array.isArray(register.events));
const ids = register.events.map(event => event.id);
assert.equal(new Set(ids).size, ids.length, "issuer event IDs must be unique");
assert.ok(register.events.length >= 26, "curated register must retain the expanded event sample");

const required = [
  ["COMI-board-approved-bonus-capital-increase-2025-05-12", "COMI", "2025-05-12"],
  ["COMI-ESOP-16th-tranche-capital-increase-2025-06-01", "COMI", "2025-06-01"],
  ["COMI-bonus-share-capital-increase-effective-2025-12-17", "COMI", "2025-12-17"],
  ["SKPC-board-approved-bonus-capital-increase-2025-05-07", "SKPC", "2025-05-07"],
  ["VALU-accelerated-bookbuild-secondary-share-sale-2026-04-19", "VALU", "2026-04-19"],
  ["ORAS-OCI-combination-completion-2026-11-25", "ORAS", "2026-11-25"],
  ["TMGH-ICON-Sovereign-Fund-Nile-project-partnership-2026-12-03", "TMGH", "2026-12-03"],
  ["MILS-CEO-resignation-and-interim-appointment-2026-12-03", "MILS", "2026-12-03"],
  ["CIRA-cash-dividend-announcement-2026-12-09", "CIRA", "2026-12-09"]
];
for (const [id, ticker, date] of required) {
  const event = register.events.find(item => item.id === id);
  assert.ok(event, `missing required issuer event: ${id}`);
  assert.equal(event.ticker, ticker);
  assert.equal(event.studyDate, date);
  assert.match(event.primaryEvidenceUrl, /^https:\/\//);
  assert.ok(event.primaryEvidenceQuality?.includes("official"), `evidence quality must identify an official issuer or exchange source: ${id}`);
  assert.ok(["before_open", "during_session", "after_close", "unknown"].includes(event.announcementTiming));
}
const cibApproval = register.events.find(item => item.id === required[0][0]);
assert.equal(cibApproval.eventTerms.approvalStatus, "board_approved_subject_to_CBE_approval");
const cibEsop = register.events.find(item => item.id === required[1][0]);
assert.equal(cibEsop.eventTerms.tranche, "ESOP 16th tranche");
const cibEffective = register.events.find(item => item.id === required[2][0]);
assert.equal(cibEffective.eventTerms.bonusRatio, "1 free share for every 10 shares");
const sidpec = register.events.find(item => item.id === required[3][0]);
assert.equal(sidpec.eventTerms.approvalStatus, "board_approved_disclosure_report_for_required_procedures");
const valuAbb = register.events.find(item => item.id === required[4][0]);
assert.equal(valuAbb.eventTerms.transactionType, "secondary_share_sale");
assert.equal(valuAbb.eventTerms.sharesPlaced, 53800000);
const orasCompletion = register.events.find(item => item.id === required[5][0]);
assert.equal(orasCompletion.eventTerms.newSharesIssued, 97201359);
assert.equal(orasCompletion.eventTerms.transactionStatus, "principal_combination_step_completed");

const cira = register.events.find(item => item.id === "CIRA-cash-dividend-announcement-2026-12-09");
assert.equal(cira.eventTerms.couponNumber, 30);
assert.equal(cira.eventTerms.cashPerShareEgp, 0.5353554899);
assert.equal(cira.eventTerms.exDividendDate, "2026-12-22");
assert.equal(cira.announcementTiming, "during_session");
assert.equal(cira.primarySourceVerified, true);

const tmg = register.events.find(item => item.id === "TMGH-ICON-Sovereign-Fund-Nile-project-partnership-2026-12-03");
assert.equal(tmg.eventTerms.counterparty, "The Sovereign Fund of Egypt");
assert.equal(tmg.eventTerms.plannedHotelRooms, 1800);
assert.equal(tmg.announcementTiming, "before_open");
const mils = register.events.find(item => item.id === "MILS-CEO-resignation-and-interim-appointment-2026-12-03");
assert.equal(mils.announcementDate, "2026-12-02");
assert.equal(mils.announcementTiming, "after_close");
assert.equal(mils.studyDate, "2026-12-03");

const orhd = register.events.find(item => item.id === "ORHD-Makadi-Heights-500m-loan-facility-2026-12-21");
assert.equal(orhd.ticker, "ORHD");
assert.equal(orhd.studyDate, "2026-12-21");
assert.equal(orhd.eventTerms.facilityAmountEgp, 500000000);
assert.equal(orhd.primarySourceVerified, false);
assert.ok(orhd.primaryEvidenceQuality.includes("republished"));
const gpim = register.events.find(item => item.id === "GPIM-EGM-failed-quorum-2026-12-21");
assert.equal(gpim.ticker, "GPIM");
assert.equal(gpim.studyDate, "2026-12-21");
assert.equal(gpim.eventTerms.outcome, "legal_quorum_not_achieved");
assert.equal(gpim.primarySourceVerified, false);

const atLeaseApproval = register.events.find(item => item.id === "ATLC-AlBaraka-mandatory-tender-offer-approval-2026-08-17");
const atLeaseExecution = register.events.find(item => item.id === "ATLC-AlBaraka-share-swap-tender-offer-execution-2026-09-21");
assert.ok(atLeaseApproval && atLeaseExecution, "both tender-offer phases must remain registered");
assert.equal(atLeaseApproval.ticker, "ATLC");
assert.equal(atLeaseApproval.primarySourceVerified, false);
assert.ok(atLeaseApproval.primaryEvidenceQuality.includes("not_directly_verified"));
assert.equal(atLeaseExecution.eventTerms.sharesTendered, 273722117);
assert.equal(atLeaseExecution.primarySourceVerified, false);
assert.ok(atLeaseExecution.primaryEvidenceQuality.includes("republished"));

console.log(`Issuer event register PASS: ${register.events.length} unique events; CIB, Sidpec, Valu, AT Lease and Orascom/OCI transaction phases retained with evidence grades.`);
