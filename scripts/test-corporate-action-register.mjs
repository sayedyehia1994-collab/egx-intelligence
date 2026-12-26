import assert from "node:assert/strict";
import { auditCorporateActions } from "./audit-corporate-action-register.mjs";
import { readFile } from "node:fs/promises";

const register = JSON.parse(await readFile("data/reference/corporate-actions-register.json", "utf8"));
const report = auditCorporateActions(register);
assert.equal(report.status, "valid_research_register_adjustment_blocked");
assert.equal(report.totalEvents, 5);
assert.equal(report.unmappedEvents, 5);
assert.equal(report.adjustmentReadyEvents, 0);
assert.equal(report.automaticAdjustmentEnabled, false);
assert.equal(report.eventsByType.stock_dividend, 2);
assert.equal(report.eventsByType.stock_split, 1);
assert.equal(report.eventsByType.right_issue, 1);
assert.equal(report.eventsByType.capital_increase_unclassified, 1);

const duplicate = structuredClone(register);
duplicate.events.push(structuredClone(duplicate.events[0]));
assert.ok(auditCorporateActions(duplicate).errors.some(error => error.includes("duplicate id")));

const badIsin = structuredClone(register);
badIsin.events[0].instrument.isin = "NOT-AN-ISIN";
assert.ok(auditCorporateActions(badIsin).errors.some(error => error.includes("invalid EGX ISIN")));

const unsafe = structuredClone(register);
unsafe.events[0].adjustmentStatus = "approved";
assert.ok(auditCorporateActions(unsafe).errors.some(error => error.includes("must remain blocked")));

const guessedTicker = structuredClone(register);
guessedTicker.events[0].instrument.ticker = "WKOL";
guessedTicker.events[0].instrument.mappingStatus = "unresolved";
assert.ok(auditCorporateActions(guessedTicker).errors.some(error => error.includes("mapping is verified")));

console.log("Corporate action register audit PASS: source/date/ISIN validation, duplicate detection and fail-closed adjustment gate.");
