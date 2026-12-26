import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

globalThis.window = globalThis;
await import(pathToFileURL(resolve("assets/decision-engine.js")).href);
const rows = [{ticker:"TEST",name:"Test",price:100,turnover:9000000,relvol:1.5,sma20:99,sma50:98,sma200:95,rsi:60,adx:25}];
const signals = {tickers:{TEST:{ik:{s:"up",pos:"above"},st:{d:1},va:1}}};
const levels = {tickers:{TEST:{asof:"2026-12-24",sup:[{p:99}],res:[{p:104}]}}};
const status = {session:"2026-12-24",last_attempt_status:"success",freshness:{ok:true}};
const [result] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status);
assert.equal(result.ticker,"TEST");
assert.equal(result.target2,102);
assert.equal(result.target3,103);
assert.equal(typeof result.score,"number");
assert.ok(result.score>=0&&result.score<=100);
assert.equal(result.modelHorizonStatus,"not_calibrated");
assert.equal(result.tradable,false,"unverified instrument identity must block trade eligibility");
assert.ok(Array.isArray(result.reasons));\nconst verifiedMaster = {instruments:[{source_ticker:"TEST",identity_status:"verified",canonical_instrument_id:"EGX:TEST"}]};
const [verifiedResult] = globalThis.EGXDecisionEngine.evaluate(rows,signals,levels,status,verifiedMaster);
assert.equal(verifiedResult.identityVerified,true);
assert.equal(verifiedResult.tradable,true,"trade gate may open only when the identity is explicitly verified and all other gates pass");

console.log("Decision engine contract PASS: numeric explainable score, arithmetic target levels, and conservative trade gate.");
