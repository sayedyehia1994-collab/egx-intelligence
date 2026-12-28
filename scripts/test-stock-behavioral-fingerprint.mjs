import assert from "node:assert/strict";
import { buildBehavioralFingerprint, detectConfirmedPivots, evaluateTouchOutcomes, summarizeTouchOutcomes, splitChronologicalEvents } from "./stock-behavioral-fingerprint.mjs";

const bars=[];
for(let i=0;i<150;i++){
  const close=100+2*Math.sin(i*2*Math.PI/12);
  bars.push({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),open:close,high:close+.25,low:close-.25,close,volume:1000+i});
}
const options={left:2,right:2,atrPeriod:5,zoneAtr:1.5,minPivots:2,cooldownBars:4};
const pivots=detectConfirmedPivots(bars,options);
assert.ok(pivots.some(p=>p.type==="high"));
assert.ok(pivots.some(p=>p.type==="low"));
assert.ok(pivots.every(p=>p.confirmationIndex===p.pivotIndex+options.right));
assert.ok(pivots.every(p=>p.confirmationDate===bars[p.confirmationIndex].date));

const full=buildBehavioralFingerprint(bars,{ticker:"TEST",...options});
assert.equal(full.status,"research_only_unvalidated");
assert.equal(full.methodology.entryOrTradeSignal,false);
assert.ok(full.events.length>0);
assert.ok(full.events.every(e=>e.availableAt===bars[e.index].date));
assert.ok(full.events.every(e=>e.distinctHistoricalPivots>=2));
assert.ok(full.events.every(e=>e.regionId===`${e.side === "support_test" ? "low" : "high"}:${Math.min(...e.pivotIndices)}`));
// Cooldown is attached to the stable region identity, not its changing member-pivot list.
const eventsByRegion = new Map();
for (const event of full.events) {
  if (!eventsByRegion.has(event.regionId)) eventsByRegion.set(event.regionId, []);
  eventsByRegion.get(event.regionId).push(event);
}
for (const group of eventsByRegion.values()) {
  const ordered = group.sort((a,b) => a.index-b.index);
  for (let i=1;i<ordered.length;i++) assert.ok(ordered[i].index-ordered[i-1].index>=options.cooldownBars);
}
assert.ok(full.events.some(e=>e.side==="support_test"));
assert.ok(full.events.some(e=>e.side==="resistance_test"));

// Appending future observations must not rewrite any earlier event or timeline snapshot.
const prefixLength=110;
const prefix=buildBehavioralFingerprint(bars.slice(0,prefixLength),{ticker:"TEST",...options});
assert.deepEqual(full.events.filter(e=>e.index<prefixLength),prefix.events);
assert.deepEqual(full.timeline.slice(0,prefixLength),prefix.timeline);

// A pivot cannot be available before its right-side confirmation bars have closed.
for(const p of pivots){
  const atConfirmation=full.timeline[p.confirmationIndex];
  assert.ok(atConfirmation.confirmedPivotCount>0);
  if(p.confirmationIndex>0) {
    const before=full.timeline[p.confirmationIndex-1];
    assert.ok(before.confirmedPivotCount<=atConfirmation.confirmedPivotCount);
  }
}

assert.throws(()=>buildBehavioralFingerprint([...bars].reverse(),options),/strictly increasing/);
assert.throws(()=>buildBehavioralFingerprint([{...bars[0],high:1,low:2}],options),/invalid OHLC range/);
assert.throws(()=>buildBehavioralFingerprint([{...bars[0],open:0}],options),/invalid open/);
assert.throws(()=>buildBehavioralFingerprint([{...bars[0],volume:undefined}],options),/invalid volume/);
assert.throws(()=>buildBehavioralFingerprint([{...bars[0],open:bars[0].high+1}],options),/invalid OHLC range/);

const outcomeBars = [
  {date:"2024-01-01",open:100,high:101,low:99,close:100,volume:100},
  {date:"2024-01-02",open:100,high:105,low:98,close:104,volume:100},
  {date:"2024-01-03",open:104,high:106,low:102,close:105,volume:100},
  {date:"2024-01-04",open:105,high:107,low:103,close:106,volume:100}
];
const touchEvents = [
  {index:0,date:outcomeBars[0].date,side:"support_test"},
  {index:0,date:outcomeBars[0].date,side:"resistance_test"}
];
const measured = evaluateTouchOutcomes(outcomeBars,touchEvents,{horizons:[2,5]});
assert.equal(measured[0].measurements[0].favorableExcursionPct,6);
assert.equal(measured[0].measurements[0].adverseExcursionPct,-2);
assert.equal(measured[1].measurements[0].favorableExcursionPct,2.0408);
assert.equal(measured[1].measurements[0].adverseExcursionPct,-5.6604);
assert.equal(measured[0].measurements[1].censored,true);
assert.equal(measured[0].measurements[1].observedBars,3);
assert.equal(measured[0].measurements[0].outcomeAvailableAt,"2024-01-03");
assert.throws(()=>evaluateTouchOutcomes(outcomeBars,[{index:0,side:"BUY"}]),/invalid touch event/);

console.log("Stock behavioral fingerprint PASS: causal pivots, ATR-normalized regions, censored forward outcomes, and per-ticker summaries.");


// Summary contract: completed outcomes only determine rates/distributions;
// censored visits remain counted and are never silently treated as zero.
assert.deepEqual(summarizeTouchOutcomes([]), []);
const summaryInput = [
  {ticker:"AAA",side:"support_test",measurements:[
    {horizon:5,complete:true,censored:false,directionalCloseReturnPct:2,favorableExcursionPct:4,adverseExcursionPct:-1},
    {horizon:10,complete:false,censored:true}
  ]},
  {ticker:"AAA",side:"support_test",measurements:[
    {horizon:5,complete:true,censored:false,directionalCloseReturnPct:-1,favorableExcursionPct:3,adverseExcursionPct:-2}
  ]},
  {ticker:"BBB",side:"resistance_test",measurements:[
    {horizon:5,complete:false,censored:true}
  ]}
];
const summary = summarizeTouchOutcomes(summaryInput,{minSampleSize:2});
assert.equal(summary.length,3);
const aaa5 = summary.find(row=>row.ticker==="AAA"&&row.horizon===5);
assert.equal(aaa5.visits,2);
assert.equal(aaa5.completed,2);
assert.equal(aaa5.censored,0);
assert.equal(aaa5.favorableCloseRatePct,50);
assert.equal(aaa5.meanDirectionalCloseReturnPct,0.5);
assert.equal(aaa5.medianDirectionalCloseReturnPct,0.5);
assert.equal(aaa5.medianFavorableExcursionPct,3.5);
assert.equal(aaa5.medianAdverseExcursionPct,-1.5);
assert.equal(aaa5.evidenceStatus,"descriptive_only");
const aaa10 = summary.find(row=>row.ticker==="AAA"&&row.horizon===10);
assert.equal(aaa10.visits,1);
assert.equal(aaa10.completed,0);
assert.equal(aaa10.censored,1);
assert.equal(aaa10.favorableCloseRatePct,null);
assert.equal(aaa10.evidenceStatus,"insufficient_evidence");
const bbb5 = summary.find(row=>row.ticker==="BBB");
assert.equal(bbb5.completed,0);
assert.equal(bbb5.censored,1);
assert.throws(()=>summarizeTouchOutcomes(summaryInput,{minSampleSize:0}),/positive integer/);
assert.throws(()=>summarizeTouchOutcomes([{side:"support_test",measurements:[{horizon:1,complete:true}]}]),/finite outcome metrics/);


// Chronological partition contract: no random shuffling and no forward label
// may cross a development/validation/holdout boundary.
const splitEvents = [5, 87, 91, 95, 116, 122, 146].map(index => ({
  index, date: bars[index].date, side: index % 2 ? "support_test" : "resistance_test"
}));
const partitions = splitChronologicalEvents(bars, splitEvents, {
  developmentFraction: 0.6,
  validationFraction: 0.2,
  maxHorizon: 5,
  embargoBars: 2
});
assert.equal(partitions.boundaries.developmentEndExclusive, 90);
assert.equal(partitions.boundaries.validationEndExclusive, 120);
assert.equal(partitions.methodology.outcomeWindowsCrossPartitions, false);
assert.equal(partitions.methodology.randomShuffling, false);
const [development, validation, holdout] = partitions.splits;
assert.deepEqual(development.events.map(event => event.index), [5]);
assert.deepEqual(validation.events.map(event => event.index), [95]);
assert.deepEqual(holdout.events.map(event => event.index), [122]);
for (const split of partitions.splits) {
  for (const event of split.events) {
    assert.ok(event.index >= split.startIndex);
    assert.ok(event.index + 5 < split.endIndexExclusive);
  }
}
assert.ok(partitions.excludedEvents.some(event => event.eventIndex === 87 && event.reason === "outcome_window_crosses_partition_boundary"));
assert.ok(partitions.excludedEvents.some(event => event.eventIndex === 91 && event.reason === "embargo_after_previous_partition"));
assert.ok(partitions.excludedEvents.some(event => event.eventIndex === 116 && event.reason === "outcome_window_crosses_partition_boundary"));
assert.ok(partitions.excludedEvents.some(event => event.eventIndex === 146 && event.reason === "outcome_window_crosses_partition_boundary"));
assert.throws(() => splitChronologicalEvents(bars, splitEvents, { developmentFraction: 0.8, validationFraction: 0.3 }), /sum to less than one/);
assert.throws(() => splitChronologicalEvents(bars, splitEvents, { developmentEndIndex: 90 }), /supplied together as integers/);
const frozenPartitions = splitChronologicalEvents(bars, splitEvents, {
  developmentEndIndex: 90, validationEndIndex: 120, maxHorizon: 5, embargoBars: 2
});
const appendedBars = [...bars, ...Array.from({ length: 10 }, (_, offset) => {
  const source = bars[bars.length - 1];
  const date = new Date(Date.parse(source.date) + (offset + 1) * 86400000).toISOString().slice(0, 10);
  return { ...source, date };
})];
const appendedPartitions = splitChronologicalEvents(appendedBars, splitEvents, {
  developmentEndIndex: 90, validationEndIndex: 120, maxHorizon: 5, embargoBars: 2
});
assert.deepEqual(appendedPartitions.splits.slice(0, 2).map(split => split.events), frozenPartitions.splits.slice(0, 2).map(split => split.events));
// Development and validation boundaries are frozen. Holdout ends at the
// latest available bar, so appending data can complete a previously censored
// holdout event without changing either earlier partition.
assert.deepEqual(appendedPartitions.splits[2].events.map(event => event.index), [122, 146]);
assert.throws(() => splitChronologicalEvents(bars, splitEvents, { maxHorizon: 0 }), /maxHorizon must be positive/);
assert.throws(() => splitChronologicalEvents(bars, splitEvents, { embargoBars: 40 }), /embargo leaves no usable/);
assert.throws(() => splitChronologicalEvents(bars, [{ index: 0, side: "BUY" }]), /invalid event/);
