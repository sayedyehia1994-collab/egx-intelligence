import assert from "node:assert/strict";
import { auditCorporateActions } from "./audit-corporate-action-register.mjs";
import { readFile } from "node:fs/promises";

const register = JSON.parse(await readFile("data/reference/corporate-actions-register.json", "utf8"));
const report = auditCorporateActions(register);
assert.equal(report.status, "valid_research_register_adjustment_blocked");
assert.equal(report.asOf, "2026-12-27");
assert.equal(report.totalEvents, 7);
assert.equal(report.unmappedEvents, 0);
assert.equal(report.events.filter(event => event.mappingStatus === "verified").length, 7);
assert.equal(report.events.find(event => event.ticker === "ORAS").mappingStatus, "verified");
assert.equal(report.adjustmentReadyEvents, 0);
assert.equal(report.automaticAdjustmentEnabled, false);
assert.deepEqual(report.primaryEvidenceAudit, {
  status: "official_primary_reference_coverage_incomplete",
  eventCount: 7,
  officialPrimaryEventReferences: 6,
  officialPrimaryPageReferences: 5,
  officialPrimaryAttachmentReferences: 2,
  officialPeriodicalOnly: 0,
  issuerPrimaryDocumentReferences: 1,
  secondaryEventEvidenceOnly: 0,
  missingEventSpecificEvidence: 0,
  officialPrimaryCoveragePct: 85.71,
  allEventContentIndependentlyVerified: false,
  warnings: ["One or more events lack an event-specific official EGX page or attachment reference; secondary and periodical sources are not equivalent to the original event circular."]
});
assert.equal(report.events.find(event => event.ticker === "WKOL").primaryEvidence.status, "official_primary_event_page_reference_present");
assert.equal(report.events.find(event => event.ticker === "CANA").primaryEvidence.officialPrimaryAttachmentPresent, true);
assert.equal(report.events.find(event => event.ticker === "MLIC").primaryEvidence.status, "official_primary_attachment_reference_present");
assert.equal(report.events.find(event => event.ticker === "MLIC").primaryEvidence.officialPrimaryAttachmentPresent, true);
assert.ok(register.events.find(event => event.instrument.ticker === "MLIC").notes.includes("not the original split circular"));
assert.equal(report.events.find(event => event.ticker === "FERC").primaryEvidence.status, "issuer_primary_document_reference_present");
assert.equal(report.events.find(event => event.ticker === "FERC").primaryEvidence.issuerPrimaryDocumentReferencePresent, true);
assert.equal(report.events.find(event => event.ticker === "FERC").primaryEvidence.officialPrimaryReferencePresent, false);
assert.ok(register.events.find(event => event.instrument.ticker === "FERC").issuerPrimaryEvidenceUrl.includes("static.mubasher.info"));
assert.ok(register.events.find(event => event.instrument.ticker === "FERC").issuerPrimaryEvidenceQuality.includes("mirrored_by_market_information_provider"));
assert.equal(report.events.find(event => event.ticker === "FERC").primaryEvidence.officialPrimaryReferencePresent, false);
assert.equal(report.events.find(event => event.ticker === "CIRA").primaryEvidence.contentVerifiedByAudit, false);
const spoofedPrimary = structuredClone(register);
const spoofedWkol = spoofedPrimary.events.find(event => event.instrument.ticker === "WKOL");
spoofedWkol.primaryEvidenceUrl = "https://egx.com.eg.evil.example/notice";
spoofedWkol.primaryAttachmentUrl = null;
spoofedWkol.sourceUrl = "https://secondary.example/report";
spoofedWkol.eventEvidenceUrl = null;
const spoofedReport = auditCorporateActions(spoofedPrimary);
assert.equal(spoofedReport.events.find(event => event.ticker === "WKOL").primaryEvidence.status, "missing_event_specific_evidence",
  "a lookalike domain must not count as an official EGX primary reference");
const attachmentOnly = structuredClone(register);
const attachmentEvent = attachmentOnly.events.find(event => event.instrument.ticker === "WKOL");
attachmentEvent.primaryEvidenceUrl = null;
attachmentEvent.primaryAttachmentUrl = "https://beta.egx.com.eg/downloads/circular.pdf";
const attachmentReport = auditCorporateActions(attachmentOnly);
assert.equal(attachmentReport.events.find(event => event.ticker === "WKOL").primaryEvidence.status, "official_primary_attachment_reference_present");
assert.equal(attachmentReport.events.find(event => event.ticker === "WKOL").primaryEvidence.officialPrimaryPagePresent, false);
assert.equal(report.eventsByType.stock_dividend, 2);
assert.equal(report.eventsByType.stock_split, 1);
assert.equal(report.eventsByType.right_issue, 1);
assert.equal(report.eventsByType.capital_increase_unclassified, 2);
assert.equal(report.eventsByType.cash_dividend, 1);
const cira = register.events.find(event => event.instrument.ticker === "CIRA");
assert.equal(cira.instrument.isin, "EGS65541C012");
assert.equal(cira.type, "cash_dividend");
assert.equal(cira.terms.cashPerShareEgp, 0.5353554899);
assert.equal(cira.terms.exDividendDate, "2026-12-22");
assert.equal(cira.adjustmentStatus, "pending_total_return_price_basis_reconciliation");
const oras = register.events.find(event => event.instrument.ticker === "ORAS");
assert.equal(oras.instrument.isin, "EGS95001C011");
assert.equal(oras.terms.transactionMechanism, "share_for_share_exchange");
assert.equal(oras.terms.exchangeRatioOrascomSharesPerOCINVShare, 0.4634);
assert.equal(oras.terms.listingAndTradingEffectiveDate, "2026-11-30");
assert.equal(oras.adjustmentStatus, "price_basis_reconciled_research_only_volume_methodology_pending");
assert.equal(oras.vendorParityDiagnostic.status, "strong_historical_price_basis_match_research_only");
assert.equal(oras.vendorParityDiagnostic.adjustmentReady, false);
assert.equal(oras.vendorParityDiagnostic.automaticAdjustmentEnabled, false);
const ferc = register.events.find(event => event.instrument.ticker === "FERC");
assert.equal(ferc.instrument.isin, "EGS385S1C012");
assert.equal(ferc.type, "capital_increase_unclassified");
assert.equal(ferc.reportedDate, "2025-09-09");
assert.equal(ferc.terms.capitalIncreaseListingDate, "2025-06-22");
assert.equal(ferc.terms.listingAndTradingEffectiveDate, "2025-09-10");
assert.equal(ferc.terms.openingReferencePriceEgp, 45.61);
assert.equal(ferc.terms.issuedCapitalBefore, 35100000);
assert.equal(ferc.terms.issuedCapitalAfter, 800000000);
assert.equal(ferc.terms.capitalIncreaseEgp, 764900000);
assert.equal(ferc.terms.sharesBefore, 17550000);
assert.equal(ferc.terms.sharesAfter, 400000000);
assert.equal(ferc.terms.shareIncrease, 382450000);
assert.equal(ferc.terms.newSharesListed, 382450000);
assert.equal(ferc.eventEvidenceQuality, "okaz_invest_secondary_reproduction_of_egx_operations_committee_notice");
assert.ok(ferc.notes.includes("reproduced by Okaz Invest"));
assert.ok(!ferc.notes.includes("reproduced by Mubasher"));
assert.equal(ferc.adjustmentStatus, "pending_original_egx_notice_and_vendor_price_basis_reconciliation");
assert.equal(ferc.vendorParityDiagnostic.adjustmentReady, false);
assert.equal(ferc.vendorParityDiagnostic.automaticAdjustmentEnabled, false);
assert.equal(register.events.find(event => event.instrument.ticker === "WKOL").terms.priceAdjustmentDate, "2026-11-04");
assert.equal(register.events.find(event => event.instrument.ticker === "CANA").terms.entitlementCutoff, "2026-11-11");
assert.equal(register.events.find(event => event.instrument.ticker === "MLIC").terms.splitEffectiveDate, "2026-11-11");
const ineg = register.events.find(event => event.instrument.ticker === "INEG");
assert.equal(ineg.terms.sharesCovered, 390398475);
assert.equal(ineg.terms.sharesRemaining, 9601525);
assert.equal(ineg.terms.coverageRatio, 0.9759961875);

const staleAsOf = structuredClone(register);
staleAsOf.asOf = "2026-11-30";
const staleAsOfReport = auditCorporateActions(staleAsOf);
assert.equal(staleAsOfReport.status, "invalid_register");
assert.ok(staleAsOfReport.errors.some(error => error.includes("reportedDate exceeds register asOf")));
const invalidAsOf = structuredClone(register);
invalidAsOf.asOf = "not-a-date";
assert.ok(auditCorporateActions(invalidAsOf).errors.some(error => error.includes("asOf must be YYYY-MM-DD")));

const duplicate = structuredClone(register);
duplicate.events.push(structuredClone(duplicate.events[0]));
assert.ok(auditCorporateActions(duplicate).errors.some(error => error.includes("duplicate id")));

const badIsin = structuredClone(register);
badIsin.events[0].instrument.isin = "NOT-AN-ISIN";
assert.ok(auditCorporateActions(badIsin).errors.some(error => error.includes("invalid EGX ISIN")));

const unsafe = structuredClone(register);
unsafe.events[0].adjustmentStatus = "approved";
assert.ok(auditCorporateActions(unsafe).errors.some(error => error.includes("must remain blocked")));

const missingMappingEvidence = structuredClone(register);
missingMappingEvidence.events[0].instrument.mappingEvidenceUrl = null;
assert.ok(auditCorporateActions(missingMappingEvidence).errors.some(error => error.includes("mapping requires source evidence URL")));

const guessedTicker = structuredClone(register);
guessedTicker.events[0].instrument.ticker = "FAKE";
guessedTicker.events[0].instrument.mappingStatus = "unresolved";
assert.ok(auditCorporateActions(guessedTicker).errors.some(error => error.includes("mapping is verified")));

console.log("Corporate action register audit PASS: source/date/ISIN validation, duplicate detection and fail-closed adjustment gate.");
