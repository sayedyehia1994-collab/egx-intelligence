import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const context={window:{}};
vm.runInNewContext(await readFile(new URL("../assets/research-rights-gate.js",import.meta.url),"utf8"),context);
const gate=context.window.EGXResearchRightsGate;
const deniedRegistry={sources:[
 {id:"issuer_ir",uses:{store:"denied",process:"denied",display:"denied"},approval:null},
 {id:"mubasher_market_data",uses:{store:"denied",process:"denied",display:"denied"},approval:null},
 {id:"tradingview_market_data",uses:{store:"prohibited",process:"prohibited",display:"denied"},approval:null}
]};
assert.equal(gate.issuerFinancialDisplayApproved(deniedRegistry),false);
assert.equal(gate.historicalTechnicalDisplayApproved(deniedRegistry),false);
const approved=(uses)=>({evidenceUrl:"https://issuer.example/permission.pdf",evidenceDocumentPath:"docs/rights/permission.pdf",evidenceSha256:"a".repeat(64),reviewer:"independent-reviewer",reviewedAt:"2027-01-02T10:00:00Z",scope:"Internal research and derived metric display for this project",uses});
const approvedRegistry={sources:[
 {id:"issuer_ir",uses:{store:"approved",process:"approved",display:"approved"},approval:approved(["store","process","display"])},
 {id:"mubasher_market_data",uses:{store:"approved",process:"approved",display:"approved"},approval:approved(["store","process","display"])},
 {id:"tradingview_market_data",uses:{store:"approved",process:"approved",display:"approved"},approval:approved(["store","process","display"])}
]};
assert.equal(gate.issuerFinancialDisplayApproved(approvedRegistry),true);
assert.equal(gate.historicalTechnicalDisplayApproved(approvedRegistry),true);
const missingEvidence={sources:[{id:"issuer_ir",uses:{store:"approved",process:"approved",display:"approved"},approval:{uses:["store","process","display"]}}]};
assert.equal(gate.issuerFinancialDisplayApproved(missingEvidence),false);
console.log("Research UI rights gate tests passed.");
