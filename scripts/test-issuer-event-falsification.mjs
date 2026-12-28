import assert from "node:assert/strict";
import { buildIssuerEventFalsification } from "./issuer-event-study.mjs";

const dates = Array.from({ length: 220 }, (_, i) =>
  new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10)
);
const index = { asof: dates.at(-1), dates, tickers: ["AAA"] };
const benchmark = {
  symbol: "EGX30",
  sessions: dates.map((d, i) => ({ d, c: 1000 + i * 1.5 + Math.sin(i / 7) }))
};
const document = { i: [], h: [], l: [], c: [], v: [] };
for (let i = 0; i < dates.length; i++) {
  const close = 20 + i * 0.08 + Math.sin(i / 5) * 0.4;
  document.i.push(i);
  document.h.push(close + 0.3);
  document.l.push(close - 0.3);
  document.c.push(close);
  document.v.push(1000 + (i % 9) * 100);
}
const events = [
  {
    id: "EVT-A",
    ticker: "AAA",
    type: "acquisition_announcement",
    studyDate: dates[100],
    primarySourceVerified: true,
    primaryEvidenceUrl: "https://example.org/event-a",
    primaryEvidenceQuality: "official_egx_disclosure"
  },
  {
    id: "EVT-B",
    ticker: "AAA",
    type: "earnings_release",
    studyDate: dates[145],
    primarySourceVerified: true,
    primaryEvidenceUrl: "https://example.org/event-b",
    primaryEvidenceQuality: "official_egx_disclosure"
  }
];
const report = buildIssuerEventFalsification(
  index, benchmark, { AAA: document }, { events }, { events: [] }
);
assert.equal(report.status, "exploratory_issuer_event_date_shift_placebo_audit_not_inferential");
assert.equal(report.audit.registeredEvents, 2);
assert.equal(report.audit.descriptiveEventsEligibleForControls, 2);
assert.equal(report.audit.eventsWithAtLeastTwoControls, 2);
assert.equal(report.audit.retainedPlaceboControls, 4);
assert.equal(report.audit.skippedControls, 4);
assert.equal(report.audit.skippedReasons.placebo_window_confounded, 4);
assert.equal(report.events.length, 2);
for (const event of report.events) {
  assert.equal(event.controlsRetained, 2);
  assert.ok(event.comparisons.every(row => row.inferenceStatus === "descriptive_negative_control_not_a_p_value"));
  assert.equal("pValue" in event, false);
}
assert.equal(report.aggregate.find(row => row.offsetSessions === 0).eventCount, 2);
assert.equal(report.aggregate.find(row => row.offsetSessions === 1).eventCount, 2);
assert.equal(report.aggregate.find(row => row.offsetSessions === 5).eventCount, 2);
assert.equal(report.aggregate.find(row => row.offsetSessions === 20).eventCount, 1,
  "aggregate requires at least two available placebo controls for each outcome window");
assert.ok(report.aggregate.every(row => row.inferenceStatus === "descriptive_only_no_p_value_or_causal_claim"));
assert.ok(report.protocol.controlOffsetsTickerSessions.join(",") === "-60,-45,45,60");
console.log("Issuer event date-shift falsification contract PASS.");
