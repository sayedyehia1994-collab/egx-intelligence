import assert from "node:assert/strict";
import { buildForwardOnlyWalkForwardSplits } from "./forward-walk-forward-validation.mjs";

const date = day => new Date(Date.UTC(2027, 0, day)).toISOString().slice(0, 10);
const samples = [
  { sampleId: "A", ticker: "AAA", signalDate: date(1), labelEndDate: date(2) },
  { sampleId: "B", ticker: "BBB", signalDate: date(2), labelEndDate: date(5) },
  { sampleId: "C", ticker: "AAA", signalDate: date(3), labelEndDate: date(3) },
  { sampleId: "D", ticker: "BBB", signalDate: date(4), labelEndDate: date(4) },
  { sampleId: "E", ticker: "AAA", signalDate: date(5), labelEndDate: date(6) },
  { sampleId: "F", ticker: "BBB", signalDate: date(6), labelEndDate: date(8) },
  { sampleId: "G", ticker: "AAA", signalDate: date(7), labelEndDate: date(7) },
  { sampleId: "H", ticker: "BBB", signalDate: date(8), labelEndDate: date(9) },
  { sampleId: "I", ticker: "AAA", signalDate: date(9), labelEndDate: date(10) },
  { sampleId: "J", ticker: "BBB", signalDate: date(10), labelEndDate: date(10) }
];
const folds = [
  { foldId: "first", trainStartDate: date(1), trainEndDate: date(5), testStartDate: date(6), testEndDate: date(7) },
  { foldId: "second", trainStartDate: date(1), trainEndDate: date(7), testStartDate: date(9), testEndDate: date(10) }
];
const report = buildForwardOnlyWalkForwardSplits(samples, { folds, embargoDays: 1 });
assert.equal(report.status, "forward_only_walk_forward_split_plan_research_only");
assert.equal(report.summary.leakageViolations, 0);
assert.equal(report.summary.eligibleFolds, 2);
assert.deepEqual(report.splits[0].testSampleIds, ["F", "G"]);
assert.ok(report.splits[0].purgedSampleIds.includes("E"), "labels reaching test start must be purged");
assert.ok(report.splits[0].embargoedSampleIds.includes("B"), "labels in the pre-test embargo must be excluded");
assert.ok(report.splits[0].trainSampleIds.includes("A"));
assert.ok(!report.splits[0].trainSampleIds.includes("E"), "signals after trainEndDate must never enter training");
assert.ok(report.splits[1].trainSampleIds.includes("A"), "expanding training windows may reuse earlier observations");
assert.ok(!report.splits[1].trainSampleIds.includes("F"), "a prior test sample may only re-enter later training after its label interval and embargo have elapsed");
assert.equal(report.performanceAssessment.status, "not_computed");
for (const split of report.splits) {
  const train = new Set(split.trainSampleIds), test = new Set(split.testSampleIds);
  assert.equal([...train].some(id => test.has(id)), false);
  assert.equal(split.leakageFree, true);
}
assert.throws(() => buildForwardOnlyWalkForwardSplits(samples), /folds/);
assert.throws(() => buildForwardOnlyWalkForwardSplits(samples, { folds, embargoDays: 366 }), /embargoDays/);
assert.throws(() => buildForwardOnlyWalkForwardSplits(samples, { folds, minTrainSamples: 0 }), /minTrainSamples/);
assert.throws(() => buildForwardOnlyWalkForwardSplits([...samples, samples[0]], { folds }), /duplicate sampleId/);
assert.throws(() => buildForwardOnlyWalkForwardSplits(samples, { folds: [
  { trainStartDate: date(1), trainEndDate: date(5), testStartDate: date(5), testEndDate: date(6) }
] }), /strictly before/);
assert.throws(() => buildForwardOnlyWalkForwardSplits(samples, { folds: [
  { trainStartDate: date(1), trainEndDate: date(4), testStartDate: date(6), testEndDate: date(8) },
  { trainStartDate: date(1), trainEndDate: date(7), testStartDate: date(8), testEndDate: date(9) }
] }), /non-overlapping/);
assert.throws(() => buildForwardOnlyWalkForwardSplits(samples, { folds: [
  { trainStartDate: "2027-02-30", trainEndDate: date(4), testStartDate: date(6), testEndDate: date(7) }
] }), /invalid trainStartDate/);
assert.throws(() => buildForwardOnlyWalkForwardSplits(samples, { folds: [
  { trainStartDate: "0000-01-01", trainEndDate: date(4), testStartDate: date(6), testEndDate: date(7) }
] }), /invalid trainStartDate/);
const yearOnePlan = buildForwardOnlyWalkForwardSplits([
  { sampleId: "year-one", signalDate: "0001-01-01", labelEndDate: "0001-01-02" },
  { sampleId: "year-one-test", signalDate: "0001-01-05", labelEndDate: "0001-01-06" }
], { embargoDays: 0, folds: [
  { trainStartDate: "0001-01-01", trainEndDate: "0001-01-02", testStartDate: "0001-01-05", testEndDate: "0001-01-06" }
] });
assert.equal(yearOnePlan.splits[0].eligible, true, "Gregorian year 0001 must remain valid");

console.log("Forward-only walk-forward validation PASS: strict chronology, label purging, pre-test embargo and expanding windows.");
