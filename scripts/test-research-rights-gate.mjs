import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={window:{}};
vm.runInNewContext(await readFile(new URL("../assets/research-rights-gate.js",import.meta.url),"utf8"),context);
const gate=context.window.EGXResearchRightsGate;
const pending={dataRights:{status:"withheld_pending_written_permission",historicalResearchProcessingEnabled:false,sources:{
  mubasher:{status:"pending",internalResearchProcessing:false,derivedMetricsDisplay:false},
  tradingview:{status:"pending",internalResearchProcessing:false,derivedMetricsDisplay:false}
}}};
const deniedRegistry={sources:[
 {id:"issuer_ir",uses:{store:"denied",process:"denied",display:"denied"},approval:null},
 {id:"tradingview_market_data",uses:{store:"prohibited",process:"prohibited",display:"denied"},approval:null}
]};
assert.equal(gate.issuerFinancialDisplayApproved(deniedRegistry),false);
assert.equal(gate.historicalTechnicalDisplayApproved(pending,deniedRegistry),false);
const approved=(uses)=>({evidenceUrl:"https://issuer.example/permission.pdf",evidenceDocumentPath:"docs/rights/permission.pdf",evidenceSha256:"a".repeat(64),reviewer:"independent-reviewer",reviewedAt:"2027-01-02T10:00:00Z",scope:"Internal research and derived metric display for this project",uses});
const approvedRegistry={sources:[
 {id:"issuer_ir",uses:{store:"approved",process:"approved",display:"approved"},approval:approved(["store","process","display"])},
 {id:"tradingview_market_data",uses:{store:"approved",process:"approved",display:"approved"},approval:approved(["store","process","display"])}
]};
assert.equal(gate.issuerFinancialDisplayApproved(approvedRegistry),true);
const approvedResearch={dataRights:{status:"approved",historicalResearchProcessingEnabled:true,sources:{
  mubasher:{status:"approved",internalResearchProcessing:true,derivedMetricsDisplay:true},
  tradingview:{status:"approved",internalResearchProcessing:true,derivedMetricsDisplay:true}
}}};
assert.equal(gate.historicalTechnicalDisplayApproved(approvedResearch,approvedRegistry),true);
const missingEvidence={sources:[{id:"issuer_ir",uses:{store:"approved",process:"approved",display:"approved"},approval:{uses:["store","process","display"]}}]};
assert.equal(gate.issuerFinancialDisplayApproved(missingEvidence),false);
console.log("Research UI rights gate tests passed.");
