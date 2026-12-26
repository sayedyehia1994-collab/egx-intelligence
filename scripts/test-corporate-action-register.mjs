import assert from "node:assert/strict";
import { auditCorporateActions } from "./audit-corporate-action-register.mjs";
import { readFile } from "node:fs/promises";

const register = JSON.parse(await readFile("data/reference/corporate-actions-register.json", "utf8"));
const report = auditCorporateActions(register);
assert.equal(report.status, "valid_research_register_adjustment_blocked");
assert.equal(report.totalEvents, 5);
assert.equal(report.unmappedEvents, 1);
assert.equal(report.events.filter(event => event.mappingStatus === "verified").length, 4);
assert.deepEqual(report.events.filter(event => event.mappingStatus !== "verified").map(event => event.id), ["EGX-2026-11-ORASCOMCONSTRUCTION-capital-increase"]);
assert.equal(report.adjustmentReadyEvents, 0);
assert.equal(report.automaticAdjustmentEnabled, false);
assert.equal(report.eventsByType.stock_dividend, 2);
assert.equal(report.eventsByType.stock_split, 1);
assert.equal(report.eventsByType.right_issue, 1);
assert.equal(report.eventsByType.capital_increase_unclassified, 1);
assert.equal(register.events.find(event => event.instrument.ticker === "WKOL").terms.priceAdjustmentDate, "2026-11-04");
assert.equal(register.events.find(event => event.instrument.ticker === "CANA").terms.entitlementCutoff, "2026-11-11");
assert.equal(register.events.find(event => event.instrument.ticker === "MLIC").terms.splitEffectiveDate, "2026-11-11");
const ineg = register.events.find(event => event.instrument.ticker === "INEG");
assert.equal(ineg.terms.sharesCovered, 390398475);
assert.equal(ineg.terms.sharesRemaining, 9601525);
assert.equal(ineg.terms.coverageRatio, 0.9759961875);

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
guessedTicker.events[0].instrument.ticker = "WKOL";
guessedTicker.events[0].instrument.mappingStatus = "unresolved";
assert.ok(auditCorporateActions(guessedTicker).errors.some(error => error.includes("mapping is verified")));

console.log("Corporate action register audit PASS: source/date/ISIN validation, duplicate detection and fail-closed adjustment gate.");
