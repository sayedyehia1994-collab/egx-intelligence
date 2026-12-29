import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const audit = readFileSync("docs/IMPLEMENTATION_COVERAGE_AUDIT_2026-12-29.md", "utf8");
const blueprint = readFileSync("docs/DECISION_INTELLIGENCE_BLUEPRINT.md", "utf8");
const rows = [...audit.matchAll(/^\|\s*(\d{1,2})\s*\|\s*([^|]+)\|/gm)].map(m => ({ id: Number(m[1]), name: m[2].trim() }));
assert.equal(rows.length, 75, "audit must classify all 75 decision capabilities");
assert.deepEqual(rows.map(r => r.id), Array.from({length:75}, (_,i) => i+1), "capability audit IDs must be ordered and contiguous");
for (const name of ["Canonical Identity & Data Admission Gate", "Critical blockers — ordered by dependency", "Next implementation tranche", "Safety boundary"]) {
  assert.ok(audit.includes(name), `missing required audit section: ${name}`);
}
for (const evidence of ["PR #109 — executable admission policy", "PR #110 — bitemporal identity validator", "PR #111 — temporal identity admission integration", "as-known-at-decision identity resolution", "no complete official effective-dated ledger is populated"]) {
  assert.ok(audit.toLowerCase().includes(evidence.toLowerCase()), `missing updated implementation evidence: ${evidence}`);
}
assert.ok(audit.includes("retained-original-byte SHA-256 verification"), "audit must capture PR #111 byte-verification integration");
for (const guard of ["long-only", "unlevered", "No short-selling recommendation", "No automatic order execution"]) {
  assert.ok(audit.toLowerCase().includes(guard.toLowerCase()), `missing safety boundary: ${guard}`);
}
assert.ok(blueprint.includes("75"), "audit must be paired with the 75-capability blueprint");
assert.ok(audit.includes("No capability is classified as fully decision-production-approved"));
console.log("Implementation coverage audit passed: all 75 capabilities classified with explicit blockers and safety boundaries.");
