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
      instrument: { ticker: "WKOL", name: "Wadi Kom Ombo", mappingStatus: "verified" },
      type: "stock_dividend",
      terms: { ratio1: 1, ratio2: 0.5, entitlementCutoff: "2026-11-03", distributionDate: "2026-11-04", exDividendDate: "2026-11-04" }
    },
    {
      id: "split", reportedDate: "2026-11-11",
      instrument: { ticker: "MLIC", name: "Misr Life", mappingStatus: "verified" },
      type: "stock_split",
      terms: { ratio1: 1, ratio2: 10, splitEffectiveDate: "2026-11-11" }
    },
    {
      id: "rights", reportedDate: "2026-11-22",
      instrument: { ticker: "INEG", name: "Integrated Engineering", mappingStatus: "verified" },
      type: "right_issue",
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
      instrument: { ticker: "CIRA", name: "CIRA Education", mappingStatus: "verified" },
      type: "cash_dividend",
      terms: {
        cashPerShareEgp: 0.5353554899,
        entitlementEndDate: "2026-12-21",
        exDividendDate: "2026-12-22",
        priceAdjustmentDate: "2026-12-22",
        paymentDate: "2026-12-24"
      }
    }
  ]
};
const report=buildCorporateActionPriceWindowAudit(index,documents,register);
assert.equal(report.totals.registeredEvents,5);
assert.equal(report.totals.eventsWithPriceSeries,4);
assert.equal(report.totals.eventsWithoutPriceSeries,1);
const bonus=report.events.find(e=>e.eventId==="bonus");
assert.equal(bonus.anchors.find(a=>a.anchor==="reported_date").theoreticalMechanicalRatio,null);
assert.equal(bonus.anchors.find(a=>a.anchor==="exDividendDate").theoreticalMechanicalRatio,0.666667);
assert.equal(bonus.anchors.find(a=>a.anchor==="reported_date").mechanicalComparison,"not_comparable");
assert.equal(bonus.anchors.find(a=>a.anchor==="exDividendDate").mechanicalComparison,"equal_at_reported_precision");
assert.equal(bonus.mechanicalComparisonSummary,"equal_at_reported_precision");
const split=report.events.find(e=>e.eventId==="split");
assert.equal(split.anchors.find(a=>a.anchor==="reported_date").theoreticalMechanicalRatio,null);
assert.equal(split.anchors.find(a=>a.anchor==="splitEffectiveDate").theoreticalMechanicalRatio,0.1);
assert.equal(split.anchors.find(a=>a.anchor==="splitEffectiveDate").mechanicalComparison,"observed_below_theoretical");
const cira=report.events.find(e=>e.eventId==="cira-cash-dividend");
assert.equal(cira.anchors.find(a=>a.anchor==="reported_date").theoreticalMechanicalRatio,null);
const ciraEx=cira.anchors.find(a=>a.anchor==="exDividendDate");
const expectedCiraRatio=(36.95-0.5353554899)/36.95;
assert.equal(ciraEx.eligibleAdjustmentAnchor,true);
assert.equal(ciraEx.theoreticalMechanicalRatio,Number(expectedCiraRatio.toFixed(6)));
assert.equal(ciraEx.observedCloseRatio,Number((36.12/36.95).toFixed(6)));
assert.equal(ciraEx.mechanicalComparison,"observed_below_theoretical");
assert.equal(ciraEx.observationStatus,"diagnostic_only_not_adjustment_evidence");

const rights=report.events.find(e=>e.eventId==="rights");
assert.ok(rights.anchors.every(a=>a.theoreticalMechanicalRatio===null));
assert.ok(rights.anchors.every(a=>a.mechanicalComparison==="not_comparable"));
assert.equal(report.events.find(e=>e.eventId==="unmapped").status,"blocked_unmapped_instrument");
assert.equal(report.policy.automaticAdjustmentEnabled,false);
assert.equal(report.policy.adjustmentReadyEvents,0);
assert.ok(report.events.every(e=>e.limitations.length>=5));
console.log("Corporate-action price-window diagnostics PASS: directional comparison, missing series, unmapped events and adjustment safety.");
