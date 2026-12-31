import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const moduleSource = await readFile(new URL("../assets/snapshot-freshness.js", import.meta.url), "utf8");
const appSource = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const context = vm.createContext({});
vm.runInContext(moduleSource, context);
const evaluate = context.EGXSnapshotFreshness.evaluate;

const valid = {
  last_attempt_status: "success",
  freshness: {
    ok: true,
    checked_at: "2026-12-30T14:00:00Z",
    red_after: "2027-01-02T14:30:00Z"
  }
};
assert.equal(evaluate(valid, Date.parse("2026-12-31T12:00:00Z")).fresh, true);
assert.equal(evaluate(valid, Date.parse(valid.freshness.red_after)).reason, "expired");
assert.deepEqual(
  JSON.parse(JSON.stringify(evaluate(valid, Date.parse("2027-01-03T00:00:00Z")))),
  { fresh: false, reason: "expired" }
);
assert.equal(evaluate({ ...valid, freshness: { ...valid.freshness, red_after: null } }, Date.parse("2026-12-31T12:00:00Z")).reason, "missing_expiry");
assert.equal(evaluate({ ...valid, freshness: { ...valid.freshness, checked_at: "2027-01-01T00:00:00Z" } }, Date.parse("2026-12-31T12:00:00Z")).reason, "invalid_check_time");
assert.equal(evaluate({ ...valid, last_attempt_status: "failed" }, Date.parse("2026-12-31T12:00:00Z")).reason, "check_not_successful");
assert.equal(evaluate(null, Date.parse("2026-12-31T12:00:00Z")).reason, "missing_status");

// The browser must load the evaluator before the application, and the banner
// must use the expiry-aware result rather than the historical "ok" bit alone.
assert.ok(html.indexOf('src="./assets/snapshot-freshness.js"') < html.indexOf('src="./assets/app.js"'));
assert.match(appSource, /EGXSnapshotFreshness\?\.evaluate\(s\)/);
assert.doesNotMatch(appSource, /const ok=s\.freshness\?\.ok===true && s\.last_attempt_status==="success"/);
assert.match(appSource, /const statusFreshness=window\.EGXSnapshotFreshness\?\.evaluate\(status\)/);
assert.match(appSource, /حالة فحص الحداثة/);
assert.doesNotMatch(appSource, /status\.last_attempt_status==="success"\?"positive"/);

console.log("Snapshot freshness PASS: expired, missing, future-dated and failed checks never render as fresh.");
