import assert from "node:assert/strict";
import { buildPriceDiscontinuityAudit } from "./build-price-discontinuity-audit.mjs";
const dates=Array.from({length:12},(_,i)=>new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10));
const index={asof:dates.at(-1),dates,tickers:["CLEAN","JUMP","GAP","INVALID","MISMATCH","EMPTY","MISSING_ARRAYS","BAD_TYPE","DUPLICATE_INDEX","NEGATIVE_VOLUME","INVERTED_RANGE","CLOSE_OUTSIDE_RANGE","MISSING_VOLUME","MISSING"]};
const clean={i:[7,8,9,10,11],h:[101,102,103,104,105],l:[99,100,101,102,103],c:[100,101,102,103,104],v:[100,100,100,100,100]};
const jump={i:[7,8,9,10,11],h:[101,102,103,104,160],l:[99,100,101,102,150],c:[100,101,102,103,155],v:[100,100,100,100,100]};
const gap={i:[1,2,3,4,11],h:[101,102,103,104,105],l:[99,100,101,102,103],c:[100,101,102,103,104],v:[100,100,100,100,100]};
const invalid={i:[7,8],h:[101,99],l:[99,100],c:[100,100],v:[100,100]};
const mismatch={i:[7,8,9],h:[101,102],l:[99,100,101],c:[100,101,102],v:[100,100,100]};
const empty={i:[],h:[],l:[],c:[],v:[]};
const missingArrays={i:[],h:[],l:[],c:[]};
const missingVolume={i:[7,8],h:[101,102],l:[99,100],c:[100,101]};
const badType={i:[7],h:[101],l:[99],c:["100"],v:[100]};
const duplicateIndex={i:[7,7],h:[101,102],l:[99,100],c:[100,101],v:[100,100]};
const negativeVolume={i:[7],h:[101],l:[99],c:[100],v:[-1]};
const invertedRange={i:[7],h:[99],l:[101],c:[100],v:[100]};
const closeOutsideRange={i:[7],h:[101],l:[99],c:[102],v:[100]};
const report=buildPriceDiscontinuityAudit(index,{CLEAN:clean,JUMP:jump,GAP:gap,INVALID:invalid,MISMATCH:mismatch,EMPTY:empty,MISSING_ARRAYS:missingArrays,BAD_TYPE:badType,DUPLICATE_INDEX:duplicateIndex,NEGATIVE_VOLUME:negativeVolume,INVERTED_RANGE:invertedRange,CLOSE_OUTSIDE_RANGE:closeOutsideRange,MISSING_VOLUME:missingVolume,MISSING:null});
assert.equal(report.totals.tickers,14);
assert.equal(report.totals.loaded,13);
assert.equal(report.totals.missing,1);
assert.ok(report.totals.extremeCloseMoves>=1);
assert.ok(report.totals.largeSessionGaps>=1);
assert.ok(report.events.some(e=>e.ticker==="JUMP"&&e.flags.includes("extreme_close_move")));
assert.ok(report.events.some(e=>e.ticker==="GAP"&&e.flags.includes("large_session_gap")));
assert.equal(report.totals.invalidBars,11,"malformed OHLCV, unpaired rows, empty/missing arrays, non-numeric values, duplicate indices, negative volume and inconsistent ranges must be counted");
assert.equal(report.invalidSamples.find(x=>x.reason==="invalid_index_or_ohlcv_contract").ticker,"INVALID");
const mismatchSample=report.invalidSamples.find(x=>x.reason==="ohlcv_array_length_mismatch");
assert.equal(mismatchSample.ticker,"MISMATCH");
assert.equal(mismatchSample.unpairedRows,1);
assert.deepEqual(mismatchSample.arrayLengths,{i:3,h:2,l:3,c:3,v:3});
assert.deepEqual(mismatchSample.missingArrays,[]);
const emptySample=report.invalidSamples.find(x=>x.ticker==="EMPTY"&&x.reason==="ohlcv_arrays_empty");
assert.ok(emptySample,"all-empty OHLCV documents must be visible as invalid samples");
const missingArraySample=report.invalidSamples.find(x=>x.ticker==="MISSING_ARRAYS"&&x.reason==="ohlcv_arrays_empty");
assert.deepEqual(missingArraySample.missingArrays,["v"]);
const missingVolumeSample=report.invalidSamples.find(x=>x.ticker==="MISSING_VOLUME"&&x.reason==="ohlcv_array_length_mismatch");
assert.deepEqual(missingVolumeSample.missingArrays,["v"]);
assert.equal(missingVolumeSample.unpairedRows,2);
assert.deepEqual(missingVolumeSample.arrayLengths,{i:2,h:2,l:2,c:2,v:0});
for(const ticker of ["BAD_TYPE","DUPLICATE_INDEX","NEGATIVE_VOLUME","INVERTED_RANGE","CLOSE_OUTSIDE_RANGE"]){
  assert.ok(report.invalidSamples.some(x=>x.ticker===ticker&&x.reason==="invalid_index_or_ohlcv_contract"),`${ticker} must be reported as an invalid bar`);
}
assert.ok(report.events.every(e=>e.corporateActionStatus==="unverified"));
assert.equal(report.policy.automaticPriceAdjustment,false);
assert.equal(report.policy.corporateActionBasisVerified,false);

const reconciled=buildPriceDiscontinuityAudit(index,{CLEAN:clean,JUMP:jump,GAP:gap,INVALID:invalid,MISSING:null},{},{
 events:[{
  id:"JUMP-2026-event",type:"capital_increase_unclassified",instrument:{ticker:"JUMP",mappingStatus:"verified"},
  terms:{splitEffectiveDate:dates[11]},adjustmentStatus:"price_basis_reconciled_research_only_volume_methodology_pending",
  primaryEvidenceUrl:"official-test-source",vendorParityDiagnostic:{status:"strong_historical_price_basis_match_research_only"}
 }]
});
const linked=reconciled.events.find(e=>e.ticker==="JUMP"&&e.date===dates[11]);
assert.equal(linked.corporateActionStatus,"registered_event_price_basis_reconciled_research_only");
assert.equal(linked.corporateActionEvidence.eventId,"JUMP-2026-event");
assert.equal(linked.disposition,"quarantine_from_validated_performance_until_volume_and_vendor_methodology_review");
assert.equal(reconciled.policy.automaticPriceAdjustment,false);
const unverifiedMapping=buildPriceDiscontinuityAudit(index,{CLEAN:clean,JUMP:jump,GAP:gap,INVALID:invalid,MISSING:null},{},{events:[{id:"unverified-map",type:"capital_increase_unclassified",instrument:{ticker:"JUMP",mappingStatus:"unverified"},terms:{splitEffectiveDate:dates[11]},primaryEvidenceUrl:"unverified-source"}]});
const unlinked=unverifiedMapping.events.find(e=>e.ticker==="JUMP"&&e.date===dates[11]);
assert.equal(unlinked.corporateActionStatus,"unverified");
assert.equal(unlinked.corporateActionEvidence,null);

const secondaryOnly=buildPriceDiscontinuityAudit(index,{CLEAN:clean,JUMP:jump,GAP:gap,INVALID:invalid,MISSING:null},{},{
 events:[{
  id:"JUMP-secondary-context",type:"capital_increase_unclassified",instrument:{ticker:"JUMP",mappingStatus:"verified"},
  terms:{listingAndTradingEffectiveDate:dates[11],openingReferencePriceEgp:45.61},
  adjustmentStatus:"pending_original_primary_notice",
  primaryEvidenceUrl:null,
  eventEvidenceUrl:"https://example.invalid/secondary",
  eventEvidenceQuality:"secondary_reproduction_of_exchange_notice",
  primaryEvidenceQuality:"original_exchange_notice_not_retrieved",
  vendorParityDiagnostic:{status:"reference_price_reset_supported_research_only"}
 }]
});
const secondary=secondaryOnly.events.find(e=>e.ticker==="JUMP"&&e.date===dates[11]);
assert.equal(secondary.corporateActionStatus,"registered_secondary_event_context_only");
assert.equal(secondary.corporateActionEvidence.primaryEvidenceAvailable,false);
assert.equal(secondary.corporateActionEvidence.eventEvidenceUrl,"https://example.invalid/secondary");
assert.equal(secondary.corporateActionEvidence.referencePriceEgp,45.61);
assert.equal(secondary.disposition,"quarantine_from_validated_performance_until_primary_source_reconciliation");
assert.equal(secondaryOnly.policy.automaticPriceAdjustment,false);
console.log("Price discontinuity audit PASS: full transition ledger, gap/jump flags and no automatic corporate-action adjustment.");
