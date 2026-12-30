import assert from "node:assert/strict";
import { buildCorporateActionPriceWindowAudit } from "./build-corporate-action-price-windows.mjs";
const dates=["2026-11-02","2026-11-03","2026-11-04","2026-11-11","2026-11-12","2026-11-13","2026-12-20","2026-12-21","2026-12-22","2026-12-23","2026-12-24"];
const index={asof:dates.at(-1),dates};
const documents={
 WKOL:{i:[0,1,2,3,4,5],c:[100,99,66,66,67,68]},
 CANA:{i:[0,1,2,3,4,5],c:[20,20,20,20,13.4,13.5]},
 MLIC:{i:[0,1,2,3,4,5],c:[50,49,5,0.4,0.41,0.42]},
 INEG:{i:[0,1,2,3,4,5],c:[1,1,1,1,1,1]},
 CIRA:{i:[6,7,8,9,10],c:[37.23,36.95,36.12,36.30,36.76]}
};
const register = {
  events: [
    {
      id: "bonus", reportedDate: "2026-11-04",
      identityDecisionAt:"2026-12-30T12:00:00Z", instrument: { ticker: "WKOL", isin:"EGS01071C017", name: "Wadi Kom Ombo", mappingStatus: "verified" },
      type: "stock_dividend",
      terms: { ratio1: 1, ratio2: 0.5, postActionSharesPerPreActionShare: 1.5, entitlementCutoff: "2026-11-03", distributionDate: "2026-11-04", exDividendDate: "2026-11-04" }
    },
    {
      id: "split", reportedDate: "2026-11-11",
      identityDecisionAt:"2026-12-30T12:00:00Z", instrument: { ticker: "MLIC", isin:"EGS385S1C012", name: "Misr Life", mappingStatus: "verified" },
      type: "stock_split",
      terms: { ratio1: 1, ratio2: 10, postActionSharesPerPreActionShare: 10, splitEffectiveDate: "2026-11-11" }
    },
    {
      id: "rights", reportedDate: "2026-11-22",
      identityDecisionAt:"2026-12-30T12:00:00Z", instrument: { ticker: "INEG", isin:"EGS3E3B1C014", name: "Integrated Engineering", mappingStatus: "verified" },
      type: "rights_issue",
      terms: { rightSharePrice: 0.1025, subscriptionEndDate: "2026-11-13" }
    },
    {
      id: "unmapped", reportedDate: "2026-11-30",
      instrument: { name: "Orascom", mappingStatus: "unresolved" },
      type: "capital_increase_unclassified",
      terms: {}
    },
    {
      id: "cira-cash-dividend", reportedDate: "2026-12-22",
      identityDecisionAt:"2026-12-30T12:00:00Z", instrument: { ticker: "CIRA", isin:"EGS65541C012", name: "CIRA Education", mappingStatus: "verified" },
      type: "cash_dividend",
      terms: {
        currency: "EGP",
        cashPerShareEgp: 0.5353554899,
        entitlementEndDate: "2026-12-21",
        exDividendDate: "2026-12-22",
        priceAdjustmentDate: "2026-12-22",
        paymentDate: "2026-12-24"
      }
    }
  ]
};
const invalidYearZero = buildCorporateActionPriceWindowAudit(
  index, documents,
  { events: [{ id: "year-zero-anchor", reportedDate: "0000-01-01", instrument: { ticker: "WKOL", isin: "EGS01071C017" }, type: "cash_dividend", terms: { exDividendDate: "0000-01-01" } }] },
  { records: [] }, { records: [] }
);
assert.equal(invalidYearZero.events[0].anchors.length, 0,
  "Year-zero event anchors must be rejected as invalid Gregorian dates.");

for (const malformedDates of [
  ["2026-11-02", "2026-02-31", "2026-11-04"],
  ["2026-11-02", "2026-11-02", "2026-11-04"],
  ["2026-11-04", "2026-11-03", "2026-11-05"]
]) {
  const malformedIndex = buildCorporateActionPriceWindowAudit(
    { dates: malformedDates }, documents, register,
    { records: [] }, { records: [] }
  );
  assert.equal(malformedIndex.priceIndexStatus, "blocked_invalid_or_nonchronological_dates",
    "Malformed, duplicate or nonchronological price-index sessions must be rejected.");
  assert.ok(malformedIndex.events.every(event => event.anchors.every(anchor =>
    anchor.observationStatus === "blocked_invalid_or_nonchronological_price_index")),
  "Invalid price-index dates must block every corporate-action price observation.");
}

const identityLedger={schema_version:"1.0.0",records:[
  {record_id:"WKOL-identity",reuters_code:"WKOL.CA",isin:"EGS01071C017",canonical_instrument_id:"EGS01071C017",valid_from:"2020-01-01",valid_to_exclusive:null,known_from:"2020-01-01T00:00:00Z",known_to_exclusive:null},
  {record_id:"CANA-identity",reuters_code:"CANA.CA",isin:"EGS60231C015",canonical_instrument_id:"EGS60231C015",valid_from:"2020-01-01",valid_to_exclusive:null,known_from:"2020-01-01T00:00:00Z",known_to_exclusive:null},
  {record_id:"MLIC-identity",reuters_code:"MLIC.CA",isin:"EGS385S1C012",canonical_instrument_id:"EGS385S1C012",valid_from:"2020-01-01",valid_to_exclusive:null,known_from:"2020-01-01T00:00:00Z",known_to_exclusive:null},
  {record_id:"INEG-identity",reuters_code:"INEG.CA",isin:"EGS3E3B1C014",canonical_instrument_id:"EGS3E3B1C014",valid_from:"2020-01-01",valid_to_exclusive:null,known_from:"2020-01-01T00:00:00Z",known_to_exclusive:null},
  {record_id:"CIRA-identity",reuters_code:"CIRA.CA",isin:"EGS65541C012",canonical_instrument_id:"EGS65541C012",valid_from:"2020-01-01",valid_to_exclusive:null,known_from:"2020-01-01T00:00:00Z",known_to_exclusive:null}
]};
for(const record of identityLedger.records)record.evidence={source_url:"https://beta.egx.com.eg/en/listed/stocks",captured_at:"2020-01-01T00:00:00Z",capture_sha256:"a".repeat(64)};
for(const event of register.events)event.identityDecisionAt="2026-12-30T12:00:00Z";
const identityVerification={records:identityLedger.records.map(record=>({
  record_id:record.record_id,verified:true,source_url:record.evidence.source_url,
  sha256:record.evidence.capture_sha256,source_document_path:"fixtures/"+record.record_id+".bin",
  byte_length:100,verified_at:"2026-12-30T12:01:00Z"
}))};
const report=buildCorporateActionPriceWindowAudit(index,documents,register,identityLedger,identityVerification);
assert.equal(report.totals.registeredEvents,5);
assert.equal(report.totals.eventsWithPriceSeries,4);
assert.equal(report.totals.eventsWithoutPriceSeries,1);
const bonus=report.events.find(e=>e.eventId==="bonus");
assert.equal(bonus.anchors.find(a=>a.anchor==="reported_date").theoreticalMechanicalRatio,null);
assert.equal(bonus.anchors.find(a=>a.anchor==="exDividendDate").theoreticalMechanicalRatio,0.666667);
assert.equal(bonus.anchors.find(a=>a.anchor==="exDividendDate").theoreticalRatioBasis,"explicit_post_action_shares_per_pre_action_share");
assert.equal(bonus.anchors.find(a=>a.anchor==="reported_date").mechanicalComparison,"not_comparable");
assert.equal(bonus.anchors.find(a=>a.anchor==="exDividendDate").mechanicalComparison,"equal_at_reported_precision");
assert.equal(bonus.mechanicalComparisonSummary,"equal_at_reported_precision");
const split=report.events.find(e=>e.eventId==="split");
assert.equal(split.anchors.find(a=>a.anchor==="reported_date").theoreticalMechanicalRatio,null);
assert.equal(split.anchors.find(a=>a.anchor==="splitEffectiveDate").theoreticalMechanicalRatio,0.1);
assert.equal(split.anchors.find(a=>a.anchor==="splitEffectiveDate").theoreticalRatioBasis,"explicit_post_action_shares_per_pre_action_share");
assert.equal(split.anchors.find(a=>a.anchor==="splitEffectiveDate").mechanicalComparison,"observed_below_theoretical");
const cira=report.events.find(e=>e.eventId==="cira-cash-dividend");
assert.equal(cira.anchors.find(a=>a.anchor==="reported_date").theoreticalMechanicalRatio,null);
const ciraEx=cira.anchors.find(a=>a.anchor==="exDividendDate");
const expectedCiraRatio=(36.95-0.5353554899)/36.95;
assert.equal(ciraEx.eligibleAdjustmentAnchor,true);
assert.equal(ciraEx.theoreticalMechanicalRatio,Number(expectedCiraRatio.toFixed(6)));
assert.equal(ciraEx.theoreticalRatioBasis,"explicit_egp_cash_per_share_and_ex_dividend_date");
assert.equal(ciraEx.observedCloseRatio,Number((36.12/36.95).toFixed(6)));
assert.equal(ciraEx.mechanicalComparison,"observed_below_theoretical");
assert.equal(ciraEx.observationStatus,"diagnostic_only_not_adjustment_evidence");

// Legacy ratio1/ratio2 values are ambiguous and must never authorize a factor.
const ambiguousRatioRegister=structuredClone(register);
delete ambiguousRatioRegister.events.find(e=>e.id==="bonus").terms.postActionSharesPerPreActionShare;
delete ambiguousRatioRegister.events.find(e=>e.id==="split").terms.postActionSharesPerPreActionShare;
const ambiguousRatioReport=buildCorporateActionPriceWindowAudit(index,documents,ambiguousRatioRegister,identityLedger,identityVerification);
for(const id of ["bonus","split"]){
  const event=ambiguousRatioReport.events.find(e=>e.eventId===id);
  const factorAnchor=event.anchors.find(a=>a.theoreticalRatioBasis==="blocked_ambiguous_share_ratio_semantics");
  assert.ok(factorAnchor,"Ambiguous legacy ratios must be explicitly blocked.");
  assert.equal(factorAnchor.theoreticalMechanicalRatio,null);
}
// Cash dividend factors require an explicit EGP currency and matching ex-date.
const missingCurrencyRegister=structuredClone(register);
delete missingCurrencyRegister.events.find(e=>e.id==="cira-cash-dividend").terms.currency;
const missingCurrencyReport=buildCorporateActionPriceWindowAudit(index,documents,missingCurrencyRegister,identityLedger,identityVerification);
const missingCurrencyAnchor=missingCurrencyReport.events.find(e=>e.eventId==="cira-cash-dividend").anchors.find(a=>a.anchor==="exDividendDate");
assert.equal(missingCurrencyAnchor.theoreticalMechanicalRatio,null);
assert.equal(missingCurrencyAnchor.theoreticalRatioBasis,"blocked_missing_cash_dividend_terms_or_reference");
const rights=report.events.find(e=>e.eventId==="rights");
assert.ok(rights.anchors.every(a=>a.theoreticalMechanicalRatio===null));
assert.ok(rights.anchors.every(a=>a.mechanicalComparison==="not_comparable"));
assert.equal(report.events.find(e=>e.eventId==="unmapped").status,"blocked_unmapped_instrument");
assert.equal(report.policy.automaticAdjustmentEnabled,false);
assert.equal(report.policy.adjustmentReadyEvents,0);

for (const malformedDocument of [
  { i: [0, 1, 2], c: [10, 9] },
  { i: [0, 1, 1, 3], c: [10, 9, 8, 7] },
  { i: [0, 2, 1, 3], c: [10, 9, 8, 7] },
  { i: [0, 1, 2], c: [10, 0, 8] },
  { i: [0, 1, 2], c: [10, NaN, 8] },
  { i: [0, 1, 99], c: [10, 9, 8] }
]) {
  const malformedSeriesReport = buildCorporateActionPriceWindowAudit(
    index, { ...documents, WKOL: malformedDocument }, register,
    identityLedger, identityVerification
  );
  const malformedEvent = malformedSeriesReport.events.find(event => event.eventId === "bonus");
  assert.ok(malformedEvent.anchors.every(anchor =>
    anchor.priceSeriesStatus === "blocked_malformed_price_series_arrays" &&
    anchor.priceSeriesAvailable === false &&
    anchor.observationStatus === "blocked_malformed_price_series_arrays"),
  "Misaligned, duplicate, nonchronological, nonpositive, nonfinite or out-of-range price bars must block the complete series.");
}
assert.ok(report.events.every(e=>e.limitations.length>=5));

const tickerReuseRegister={events:[{id:"reuse",reportedDate:"2026-11-03",instrument:{ticker:"WKOL",isin:"EGS01071C017",name:"Reused symbol"}}]};
const tickerReuseLedger={records:[
  {record_id:"old",reuters_code:"OLD.CA",isin:"EGS01071C017",canonical_instrument_id:"EGS01071C017",valid_from:"2020-01-01",valid_to_exclusive:"2026-11-04",known_from:"2020-01-01T00:00:00Z",known_to_exclusive:null},
  {record_id:"new",reuters_code:"WKOL.CA",isin:"EGS60231C015",canonical_instrument_id:"EGS60231C015",valid_from:"2026-11-04",valid_to_exclusive:null,known_from:"2020-01-01T00:00:00Z",known_to_exclusive:null}
]};
for(const record of tickerReuseLedger.records)record.evidence={source_url:"https://beta.egx.com.eg/en/listed/stocks",captured_at:"2020-01-01T00:00:00Z",capture_sha256:"b".repeat(64)};
tickerReuseRegister.events[0].identityDecisionAt="2026-11-03T12:00:00Z";
for(const record of tickerReuseLedger.records){record.known_from="2020-01-01T00:00:00Z";record.known_to_exclusive=null;}
const reuseVerification={records:tickerReuseLedger.records.map(record=>({
  record_id:record.record_id,verified:true,source_url:record.evidence.source_url,
  sha256:record.evidence.capture_sha256,source_document_path:"fixtures/"+record.record_id+".bin",
  byte_length:100,verified_at:"2026-11-03T12:01:00Z"
}))};
const reuseReport=buildCorporateActionPriceWindowAudit(index,{OLD:{i:[0,1,2,3,4,5],c:[100,99,66,66,67,68]},WKOL:{i:[0,1,2,3,4,5],c:[500,500,500,500,500,500]}},tickerReuseRegister,tickerReuseLedger,reuseVerification);
assert.equal(reuseReport.events[0].anchors[0].resolvedPriceSeriesTicker,"OLD",
  "Effective-dated ISIN mapping must select the old ticker series, not the reused current symbol.");
assert.equal(reuseReport.events[0].anchors[0].identityRecordId,"old");
const noLedgerReport=buildCorporateActionPriceWindowAudit(index,documents,register);
assert.equal(noLedgerReport.totals.eventsWithPriceSeries,0,
  "A missing temporal identity ledger must block price-series selection rather than fall back to ticker.");
assert.equal(noLedgerReport.events.find(e=>e.eventId==="bonus").status,"blocked_temporal_identity_not_established");
const unverifiedReport=buildCorporateActionPriceWindowAudit(index,documents,register,identityLedger,{records:[]});
assert.equal(unverifiedReport.totals.eventsWithPriceSeries,0,"Identity records without retained-byte verification must not authorize price joins.");
const ambiguousLedger=structuredClone(identityLedger);
ambiguousLedger.records.push({...ambiguousLedger.records[0],record_id:"WKOL-duplicate"});
const ambiguousVerification={records:ambiguousLedger.records.map(record=>({record_id:record.record_id,verified:true}))};
const ambiguousReport=buildCorporateActionPriceWindowAudit(index,documents,register,ambiguousLedger,ambiguousVerification);
assert.equal(ambiguousReport.events.find(e=>e.eventId==="bonus").status,"blocked_temporal_identity_not_established",
  "Overlapping ISIN identity records must block resolution.");
const missingKnowledgeLedger=structuredClone(identityLedger);
delete missingKnowledgeLedger.records[0].known_from;
const missingKnowledgeReport=buildCorporateActionPriceWindowAudit(index,documents,register,missingKnowledgeLedger,identityVerification);
assert.equal(missingKnowledgeReport.events.find(e=>e.eventId==="bonus").status,"blocked_temporal_identity_not_established",
  "Identity records without knowledge-time bounds must not authorize historical joins.");
const knowledgeLateLedger=structuredClone(identityLedger);
knowledgeLateLedger.records[0].known_from="2026-12-31T00:00:00Z";
const knowledgeLateReport=buildCorporateActionPriceWindowAudit(index,documents,register,knowledgeLateLedger,identityVerification);
assert.equal(knowledgeLateReport.events.find(e=>e.eventId==="bonus").status,"blocked_temporal_identity_not_established",
  "Identity evidence not yet known at the decision time must not leak into historical analysis.");
const invalidDecisionRegister=structuredClone(register);
invalidDecisionRegister.events[0].identityDecisionAt="2026-12-30";
const invalidDecisionReport=buildCorporateActionPriceWindowAudit(index,documents,invalidDecisionRegister,identityLedger,identityVerification);
assert.equal(invalidDecisionReport.events.find(e=>e.eventId==="bonus").status,"blocked_temporal_identity_not_established",
  "A date-only identity decision must not be accepted as a timezone-aware timestamp.");
for(const invalidDecisionAt of [
  "2026-12-30T24:00:00Z",
  "2026-12-30T12:60:00Z",
  "2026-12-30T12:00:60Z",
  "2026-12-30T12:00:00+14:01",
  "2026-12-30T12:00:00+15:00",
  "2026-02-31T12:00:00Z"
]){
  const malformed=structuredClone(register);
  malformed.events[0].identityDecisionAt=invalidDecisionAt;
  const malformedReport=buildCorporateActionPriceWindowAudit(index,documents,malformed,identityLedger,identityVerification);
  assert.equal(malformedReport.events.find(e=>e.eventId==="bonus").status,"blocked_temporal_identity_not_established",
    "Invalid clock, UTC offset or Gregorian timestamp must not authorize a corporate-action identity join: "+invalidDecisionAt);
}
const forgedVerification={records:identityVerification.records.map(record=>({...record,sha256:"f".repeat(64)}))};
const forgedVerificationReport=buildCorporateActionPriceWindowAudit(index,documents,register,identityLedger,forgedVerification);
assert.equal(forgedVerificationReport.totals.eventsWithPriceSeries,0,
  "A verified flag with a byte hash that does not match the ledger must not authorize a price join.");



console.log("Corporate-action price-window diagnostics PASS: directional comparison, missing series, unmapped events and adjustment safety.");
