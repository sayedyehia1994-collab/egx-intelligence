import assert from "node:assert/strict";
import { buildPriceDiscontinuityAudit } from "./build-price-discontinuity-audit.mjs";
const dates=Array.from({length:12},(_,i)=>new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10));
const index={asof:dates.at(-1),dates,tickers:["CLEAN","JUMP","GAP","INVALID","MISSING"]};
const clean={i:[7,8,9,10,11],h:[101,102,103,104,105],l:[99,100,101,102,103],c:[100,101,102,103,104],v:[100,100,100,100,100]};
const jump={i:[7,8,9,10,11],h:[101,102,103,104,160],l:[99,100,101,102,150],c:[100,101,102,103,155],v:[100,100,100,100,100]};
const gap={i:[1,2,3,4,11],h:[101,102,103,104,105],l:[99,100,101,102,103],c:[100,101,102,103,104],v:[100,100,100,100,100]};
const invalid={i:[7,8],h:[101,99],l:[99,100],c:[100,100],v:[100,100]};
const report=buildPriceDiscontinuityAudit(index,{CLEAN:clean,JUMP:jump,GAP:gap,INVALID:invalid,MISSING:null});
assert.equal(report.totals.tickers,5);
assert.equal(report.totals.loaded,4);
assert.equal(report.totals.missing,1);
assert.ok(report.totals.extremeCloseMoves>=1);
assert.ok(report.totals.largeSessionGaps>=1);
assert.ok(report.events.some(e=>e.ticker==="JUMP"&&e.flags.includes("extreme_close_move")));
assert.ok(report.events.some(e=>e.ticker==="GAP"&&e.flags.includes("large_session_gap")));
assert.equal(report.totals.invalidBars,1);
assert.equal(report.invalidSamples[0].ticker,"INVALID");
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
  issuerCorroborationUrl:"https://example.invalid/issuer-corroboration",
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
assert.equal(secondary.corporateActionEvidence.issuerCorroborationUrl,"https://example.invalid/issuer-corroboration");
assert.equal(secondary.corporateActionEvidence.referencePriceEgp,45.61);
assert.equal(secondary.disposition,"quarantine_from_validated_performance_until_primary_source_reconciliation");
assert.equal(secondaryOnly.policy.automaticPriceAdjustment,false);
console.log("Price discontinuity audit PASS: full transition ledger, gap/jump flags and no automatic corporate-action adjustment.");
