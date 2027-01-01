import assert from "node:assert/strict";
import { buildSessionCoverage } from "./build-session-coverage.mjs";
const sessionDate="2026-12-30";
const universe={sessionDate,evidence:{verified:true,sourceUrl:"https://beta.egx.com.eg/en/listed/stocks",captureSha256:"a".repeat(64),byteLength:123},instruments:[
 {instrumentId:"EGS38191C010",status:"active"},
 {instrumentId:"EGS000000001",status:"active"},
 {instrumentId:"EGS000000002",status:"suspended",statusEvidenceId:"suspension-notice-1"},
 {instrumentId:"EGS000000003",status:"not_yet_listed",statusEvidenceId:"listing-notice-1"},
 {instrumentId:"EGS000000004",status:"delisted",statusEvidenceId:"delisting-notice-1"}
]};
const report=buildSessionCoverage({sessionDate,universe,
 bars:[{instrumentId:"EGS38191C010",date:sessionDate,open:10,high:11,low:9,close:10.5,volume:100}],
 noTradeEvidence:[{instrumentId:"EGS000000001",sessionDate,evidenceId:"official-no-trade-1"}]});
assert.equal(report.status,"PROVISIONAL_NOT_ADMITTED");
assert.equal(report.universeEvidenceVerificationClaimed,true);
assert.equal(report.universeCount,5);
assert.equal(report.eligibleInstrumentCount,2);
assert.equal(report.validBarCount,1);
assert.equal(report.evidencedNoTradeOrHaltCount,1);
assert.equal(report.providerMissingCount,0);
assert.equal(report.priceCoverage,0.5);
assert.equal(report.accountedActiveInstrumentCount,2);
assert.equal(report.unresolvedActiveInstrumentCount,0);
assert.equal(report.barCoverageOfActiveUniverse,0.5);
const credentialedEvidence=buildSessionCoverage({sessionDate,universe:{...universe,evidence:{...universe.evidence,sourceUrl:"https://user:pass@beta.egx.com.eg/en/listed/stocks"}},bars:[]});
assert.equal(credentialedEvidence.universeEvidenceVerificationClaimed,false,
  "official evidence URLs must not contain embedded credentials");
const nonstandardPortEvidence=buildSessionCoverage({sessionDate,universe:{...universe,evidence:{...universe.evidence,sourceUrl:"https://beta.egx.com.eg:8443/en/listed/stocks"}},bars:[]});
assert.equal(nonstandardPortEvidence.universeEvidenceVerificationClaimed,false,
  "official evidence URLs must not use non-standard ports");
assert.equal(report.sessionClassificationCoverageOfActiveUniverse,1,
  "a bar or separately evidenced no-trade/halt classification accounts for an active instrument");
assert.ok(report.limitations.some(x=>x.includes("opaque references only")),
  "coverage output must disclose that evidence IDs are not independently verified");
assert.equal(report.suspendedCount,1);
assert.equal(report.notYetListedCount,1);
assert.equal(report.delistedCount,1);
const missing=buildSessionCoverage({sessionDate,universe:{...universe,evidence:{...universe.evidence,verified:false}},bars:[]});
assert.equal(missing.status,"PROVISIONAL_NOT_ADMITTED");
assert.equal(missing.universeEvidenceVerificationClaimed,false);
assert.equal(missing.records.find(x=>x.instrumentId==="EGS38191C010").status,"provider_missing");
assert.equal(missing.accountedActiveInstrumentCount,0);
assert.equal(missing.unresolvedActiveInstrumentCount,2);
assert.equal(missing.barCoverageOfActiveUniverse,0);
assert.equal(missing.sessionClassificationCoverageOfActiveUniverse,0);
assert.throws(()=>buildSessionCoverage({sessionDate,universe,bars:[{instrumentId:"UNKNOWN",date:sessionDate,open:1,high:1,low:1,close:1,volume:0}]}),/outside the session universe/);
assert.throws(()=>buildSessionCoverage({sessionDate,universe,bars:[{instrumentId:"EGS38191C010",date:sessionDate,open:1,high:0,low:1,close:1,volume:0}]}),/invalid OHLCV/);
for (const invalidVolume of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.POSITIVE_INFINITY, Number.NaN]) {
  assert.throws(()=>buildSessionCoverage({sessionDate,universe,
    bars:[{instrumentId:"EGS38191C010",date:sessionDate,open:1,high:1,low:1,close:1,volume:invalidVolume}]}),
    /invalid OHLCV/, `unsafe volume must be rejected: ${String(invalidVolume)}`);
}
assert.doesNotThrow(()=>buildSessionCoverage({sessionDate,universe,
  bars:[{instrumentId:"EGS38191C010",date:sessionDate,open:1,high:1,low:1,close:1,volume:Number.MAX_SAFE_INTEGER}]}),
  "the largest safe integer volume remains valid");
assert.throws(()=>buildSessionCoverage({sessionDate,universe,bars:[{instrumentId:"EGS000000002",date:sessionDate,open:1,high:1,low:1,close:1,volume:1}]}),/conflicts with non-active/);
assert.throws(()=>buildSessionCoverage({sessionDate,universe,
 bars:[{instrumentId:"EGS38191C010",date:sessionDate,open:10,high:11,low:9,close:10.5,volume:100}],
 noTradeEvidence:[{instrumentId:"EGS38191C010",sessionDate,evidenceId:"contradictory-no-trade"}]}),/conflicts with an admitted price bar/);
assert.throws(()=>buildSessionCoverage({sessionDate,universe,
 noTradeEvidence:[{instrumentId:"EGS000000002",sessionDate,evidenceId:"suspended-no-trade"}]}),/conflicts with non-active/);
assert.throws(()=>buildSessionCoverage({sessionDate,universe,noTradeEvidence:[{instrumentId:"EGS000000001",sessionDate,evidenceId:""}]}),/requires matching instrument/);
assert.throws(()=>buildSessionCoverage({sessionDate,universe:{...universe,instruments:[...universe.instruments,universe.instruments[0]]}}),/duplicate canonical/);
assert.throws(()=>buildSessionCoverage({sessionDate,universe:{...universe,instruments:[{instrumentId:"X",status:"suspended"}]}}),/statusEvidenceId/);

const scaleCount=10000;
const scaleUniverse={sessionDate,evidence:{verified:false},instruments:Array.from({length:scaleCount},(_,index)=>({
  instrumentId:`SCALE-${String(index).padStart(5,"0")}`,status:"active"
}))};
const scaleBars=scaleUniverse.instruments.map(item=>({
  instrumentId:item.instrumentId,date:sessionDate,open:10,high:11,low:9,close:10.5,volume:100
}));
const scaleReport=buildSessionCoverage({sessionDate,universe:scaleUniverse,bars:scaleBars});
assert.equal(scaleReport.universeCount,scaleCount);
assert.equal(scaleReport.validBarCount,scaleCount);
assert.equal(scaleReport.providerMissingCount,0);
assert.equal(scaleReport.barCoverageOfActiveUniverse,1,
  "large synthetic full-universe reconciliation must preserve exact coverage");
assert.equal(scaleReport.status,"PROVISIONAL_NOT_ADMITTED",
  "synthetic scale fixtures must never be admitted as market evidence");

// A large partial batch must distinguish missing bars from no-trade evidence.
const partialScaleBars=scaleBars.filter((_,index)=>index%2===0);
const partialScaleReport=buildSessionCoverage({sessionDate,universe:scaleUniverse,bars:partialScaleBars});
assert.equal(partialScaleReport.universeCount,scaleCount);
assert.equal(partialScaleReport.validBarCount,scaleCount/2);
assert.equal(partialScaleReport.providerMissingCount,scaleCount/2);
assert.equal(partialScaleReport.accountedActiveInstrumentCount,scaleCount/2);
assert.equal(partialScaleReport.unresolvedActiveInstrumentCount,scaleCount/2);
assert.equal(partialScaleReport.barCoverageOfActiveUniverse,0.5);
assert.equal(partialScaleReport.sessionClassificationCoverageOfActiveUniverse,0.5,
  "missing bars must remain unresolved rather than being inferred as no-trade");
assert.equal(partialScaleReport.status,"PROVISIONAL_NOT_ADMITTED");

console.log("Session coverage reconciliation tests PASS.");
