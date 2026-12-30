import assert from "node:assert/strict";
import { auditCorporateActions } from "./audit-corporate-action-register.mjs";
import { readFile } from "node:fs/promises";

const register = JSON.parse(await readFile("data/reference/corporate-actions-register.json", "utf8"));
const report = auditCorporateActions(register);
assert.equal(report.status, "valid_research_register_adjustment_blocked");
assert.equal(report.totalEvents, 7);
assert.equal(report.unmappedEvents, 1);
assert.equal(report.events.filter(event => event.mappingStatus === "verified").length, 6);
assert.equal(report.events.find(event => event.ticker === "ORAS").mappingStatus, "verified");
assert.equal(report.adjustmentReadyEvents, 0);
assert.equal(report.automaticAdjustmentEnabled, false);
assert.equal(report.eventsByType.stock_dividend, 2);
assert.equal(report.eventsByType.stock_split, 1);
assert.equal(report.eventsByType.right_issue, 1);
assert.equal(report.eventsByType.capital_increase_unclassified, 2);
assert.equal(report.eventsByType.cash_dividend, 1);
const cira = register.events.find(event => event.instrument.ticker === "CIRA");
assert.equal(cira.instrument.isin, "EGS65541C012");
assert.equal(cira.instrument.mappingStatus, "verified");
assert.equal(cira.instrument.mappingEvidenceQuality, "explicit_isin_ticker_pair");
assert.equal(cira.type, "cash_dividend");
assert.equal(cira.terms.cashPerShareEgp, 0.5353554899);
assert.equal(cira.terms.exDividendDate, "2026-12-22");
assert.equal(cira.adjustmentStatus, "pending_total_return_price_basis_reconciliation");
const oras = register.events.find(event => event.instrument.ticker === "ORAS");
assert.equal(oras.instrument.isin, "EGS95001C011");
assert.equal(oras.instrument.mappingStatus, "verified");
assert.equal(oras.instrument.mappingEvidenceQuality, "explicit_isin_ticker_pair");
assert.equal(oras.terms.transactionMechanism, "share_for_share_exchange");
assert.equal(oras.terms.exchangeRatioOrascomSharesPerOCINVShare, 0.4634);
assert.equal(oras.terms.listingAndTradingEffectiveDate, "2026-11-30");
assert.equal(oras.adjustmentStatus, "price_basis_reconciled_research_only_volume_methodology_pending");
assert.equal(oras.vendorParityDiagnostic.status, "strong_historical_price_basis_match_research_only");
assert.equal(oras.vendorParityDiagnostic.adjustmentReady, false);
assert.equal(oras.vendorParityDiagnostic.automaticAdjustmentEnabled, false);
const ferc = register.events.find(event => event.instrument.ticker === "FERC");
assert.equal(ferc.instrument.isin, "EGS385S1C012");
assert.equal(ferc.instrument.mappingStatus, "verified");
assert.equal(ferc.instrument.mappingEvidenceQuality, "explicit_isin_ticker_pair");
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
assert.equal(register.events.find(event => event.instrument.ticker === "WKOL").instrument.mappingStatus, "verified");
assert.equal(register.events.find(event => event.instrument.ticker === "WKOL").instrument.mappingEvidenceQuality, "explicit_isin_ticker_pair");
assert.equal(register.events.find(event => event.instrument.ticker === "MLIC").instrument.mappingStatus, "verified");
assert.equal(register.events.find(event => event.instrument.ticker === "MLIC").instrument.mappingEvidenceQuality, "explicit_isin_ticker_pair");
assert.equal(register.events.find(event => event.instrument.ticker === "WKOL").terms.priceAdjustmentDate, "2026-11-04");
assert.equal(register.events.find(event => event.instrument.ticker === "CANA").terms.entitlementCutoff, "2026-11-11");
assert.equal(register.events.find(event => event.instrument.ticker === "MLIC").terms.splitEffectiveDate, "2026-11-11");
const ineg = register.events.find(event => event.instrument.ticker === "INEG");
assert.equal(ineg.instrument.mappingStatus, "verified");
assert.equal(ineg.instrument.mappingEvidenceQuality, "explicit_isin_ticker_pair");
assert.equal(ineg.terms.sharesCovered, 390398475);
assert.equal(ineg.terms.sharesRemaining, 9601525);
assert.equal(ineg.terms.coverageRatio, 0.9759961875);

const duplicate = structuredClone(register);
duplicate.events.push(structuredClone(duplicate.events[0]));
assert.ok(auditCorporateActions(duplicate).errors.some(error => error.includes("duplicate id")));

const impossibleReportedDate = structuredClone(register);
impossibleReportedDate.events[0].reportedDate = "2026-02-31";
assert.ok(auditCorporateActions(impossibleReportedDate).errors.some(error => error.includes("reportedDate must be a real Gregorian")));

const impossibleTermDate = structuredClone(register);
impossibleTermDate.events[0].terms.priceAdjustmentDate = "2026-02-31";
assert.ok(auditCorporateActions(impossibleTermDate).errors.some(error => error.includes("priceAdjustmentDate: must be a real Gregorian")));

const impossibleAsOf = structuredClone(register);
impossibleAsOf.asOf = "2026-13-01";
assert.ok(auditCorporateActions(impossibleAsOf).errors.some(error => error.includes("asOf must be a real Gregorian")));

const validLeapDay = structuredClone(register);
validLeapDay.asOf = "2024-02-29";
assert.equal(auditCorporateActions(validLeapDay).status, "valid_research_register_adjustment_blocked");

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
assert.ok(auditCorporateActions(guessedTicker).errors.some(error => error.includes("unresolved mapping cannot carry a ticker claim")));

console.log("Corporate action register audit PASS: source/date/ISIN validation, duplicate detection and fail-closed adjustment gate.");
