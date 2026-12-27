import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const registry=JSON.parse(await readFile(new URL("../data/reference/technical-indicator-registry.json",import.meta.url),"utf8"));
assert.equal(registry.schema_version,1);
assert.equal(registry.status,"research_registry_not_production_approval");
assert.equal(registry.snapshot_asof,"2026-12-24");
assert.ok(Array.isArray(registry.governance)&&registry.governance.length>=4);
assert.ok(Array.isArray(registry.metrics)&&registry.metrics.length>=18);
const ids=registry.metrics.map(m=>m.id);
assert.equal(new Set(ids).size,ids.length,"metric IDs must be unique");
for(const metric of registry.metrics){
  for(const field of ["id","label","category","source","formula","parameters","inputs","warmup","missing","gaps","adjustment","lookahead","engine","parity","consumers"]){
    assert.ok(Object.hasOwn(metric,field),metric.id+" missing "+field);
  }
  assert.ok(["standard_definition","engine_convention_defined","rule_documented_algorithm_unverified","rule_documented_confirmation_semantics_require_audit","unverified","partial_rule_documented","partial_method_documented","partially_measured","model_recipe_documented","code_available_score_not_forecast","engine_available_data_limits","descriptive_code_available"].includes(metric.formula.status),metric.id+" has unrecognized formula status");
  assert.ok(Array.isArray(metric.inputs));
  assert.ok(Array.isArray(metric.consumers));
  assert.ok(typeof metric.lookahead==="string"&&metric.lookahead.length>0);
}
const byId=Object.fromEntries(registry.metrics.map(m=>[m.id,m]));
for(const id of ["sma_20","sma_50","sma_200","rsi_14","adx_14","atr_10_50","relative_volume_20_30","cci"]){
  assert.equal(byId[id].engine,"implemented_isolated",id+" should be isolated engine coverage");
}
for(const id of ["supertrend","chandelier","psar","swing_state","ichimoku"]){
  assert.equal(byId[id].engine,"imported_only",id+" must not be presented as independently implemented");
}
for(const id of ["supertrend","chandelier","psar","swing_state"]){
  assert.ok(Object.values(byId[id].parameters).every(v=>v===null),id+" unknown parameters must remain null");
}
assert.equal(byId.ichimoku.parameters.recentCrossSessions,5);
assert.ok(byId.ichimoku.parameters.tenkan===null&&byId.ichimoku.parameters.kijun===null&&byId.ichimoku.parameters.senkouB===null&&byId.ichimoku.parameters.displacement===null);
assert.equal(byId.opportunity_radar.formula.status,"code_available_score_not_forecast");
assert.equal(byId.probability_model.parameters.target,"+2% within 1 session");
assert.equal(byId.patterns.source.coverage.rows,91);
assert.equal(byId.patterns.source.coverage.measured,54);
assert.equal(byId.patterns.source.coverage.graded,24);
console.log("Technical metric registry contract PASS:",registry.metrics.length,"metrics.");
