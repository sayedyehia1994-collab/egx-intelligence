import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={window:{}};
vm.runInNewContext(await readFile(new URL("../assets/research-rights-gate.js",import.meta.url),"utf8"),context);
const gate=context.window.EGXResearchRightsGate;
const uses=["collect","store","process","display","redistribute"];
const deniedRegistry={sources:[
 {id:"issuer_ir",uses:{store:"denied",process:"denied",display:"denied"},approval:null},
 {id:"mubasher",uses:Object.fromEntries(uses.map(k=>[k,"denied"])),approval:null},
 {id:"tradingview_market_data",uses:Object.fromEntries(uses.map(k=>[k,"prohibited"])),approval:null}
]};
assert.equal(gate.issuerFinancialDisplayApproved(deniedRegistry),false);
assert.equal(gate.historicalTechnicalDisplayApproved(deniedRegistry),false);
const approved=(scopeUses)=>({evidenceUrl:"https://issuer.example/permission.pdf",evidenceDocumentPath:"docs/rights/permission.pdf",evidenceSha256:"a".repeat(64),reviewer:"independent-reviewer",reviewedAt:"2027-01-02T10:00:00Z",scope:"Synthetic test fixture only",uses:scopeUses});
const approvedRegistry={sources:[
 {id:"issuer_ir",uses:{store:"approved",process:"approved",display:"approved"},approval:approved(["store","process","display"])},
 {id:"mubasher",uses:Object.fromEntries(uses.map(k=>[k,"approved"])),approval:approved(uses)},
 {id:"tradingview_market_data",uses:Object.fromEntries(uses.map(k=>[k,"approved"])),approval:approved(uses)}
]};
assert.equal(gate.issuerFinancialDisplayApproved(approvedRegistry),true);
assert.equal(gate.historicalTechnicalDisplayApproved(approvedRegistry),true);
const prohibitedOverride={sources:[{id:"tradingview_market_data",uses:Object.fromEntries(uses.map(k=>[k,"approved"])),approval:approved(uses)}]};
prohibitedOverride.sources[0].uses.process="prohibited";
assert.equal(gate.sourceUseApproved(prohibitedOverride,"tradingview_market_data",uses),false,
 "a prohibited use must never be overridden by an approval record");
const missingEvidence={sources:[{id:"issuer_ir",uses:{store:"approved",process:"approved",display:"approved"},approval:{uses:["store","process","display"]}}]};
assert.equal(gate.issuerFinancialDisplayApproved(missingEvidence),false);
const partialApproval={sources:[
 {id:"mubasher",uses:Object.fromEntries(uses.map(k=>[k,"approved"])),approval:approved(uses)},
 {id:"tradingview_market_data",uses:Object.fromEntries(uses.map(k=>[k,"approved"])),approval:approved(uses.filter(k=>k!=="redistribute"))}
]};
assert.equal(gate.historicalTechnicalDisplayApproved(partialApproval),false,
 "every required historical source use must be explicitly approved");

const actualRegistry=JSON.parse(await readFile(new URL("../data/reference/source-permissions.json",import.meta.url),"utf8"));
assert.equal(gate.issuerFinancialDisplayApproved(actualRegistry),false,
 "the checked-in issuer source registry must remain closed without written approval");
assert.equal(gate.historicalTechnicalDisplayApproved(actualRegistry),false,
 "the actual Mubasher and TradingView registry must remain closed under current rights");
assert.equal(actualRegistry.sources.find(x=>x.id==="tradingview_market_data").uses.process,"prohibited");
assert.equal(actualRegistry.sources.find(x=>x.id==="mubasher").uses.process,"denied");
console.log("Research UI rights gate tests passed.");
