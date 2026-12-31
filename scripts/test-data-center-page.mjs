import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
const status = JSON.parse(await readFile(new URL("../data/reference/update-status.json", import.meta.url), "utf8"));
const permissions = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));

// 1. The page is reachable from the menu and registered in the router.
assert.match(html, /data-page="dataCenter"/, "the menu must link to the data centre page");
assert.match(app, /dataCenter\s*}/, "the router must dispatch dataCenter");
assert.match(app, /dataCenter:"مركز البيانات"/, "the page needs a title");
assert.match(app, /function dataCenter\(\)/, "the page needs a render function");

// 2. It reads its numbers from files, not from the code.
assert.match(app, /sourcePermissions: "\.\/data\/reference\/source-permissions\.json"/, "the page must load the permission registry");
assert.match(app, /updateStatus: "\.\/data\/reference\/update-status\.json"/, "the page must load the update status file");
assert.match(app, /perm\.sources/, "the source list must come from the registry");
assert.match(app, /perm\.uses/, "the use list must come from the registry");

// 3. No source count, approval count or date is typed into the page.
const fnStart = app.indexOf("function dataCenter(){");
const fnEnd = app.indexOf("\nfunction render(){", fnStart);
const body = app.slice(fnStart, fnEnd);
for (const forbidden of [/\b11\b/, /\b2026-/, /معتمدين/, /مصدر معتمد/]) {
  assert.doesNotMatch(body, forbidden, "the page must not carry a hardcoded count or date: " + forbidden);
}
assert.match(body, /GitHub Actions artifact مؤقت/, "the page must explain that scheduled ledger output is a temporary audit artifact");
assert.match(body, /لا يجلب أسعارًا/, "the page must not imply that the scheduled ledger fetches market prices");

// 4. The update status is an explicit absence, never a silent success.
assert.equal(status.status, "not_yet_recorded", "no update run has been recorded yet");
assert.equal(status.asOf, null, "an unrecorded update has no session");
assert.deepEqual(status.sources, [], "an unrecorded update names no source");
assert.ok(typeof status.note === "string" && status.note.length > 10, "the absence must be explained");

// 5. The page and the registry agree on the five uses.
assert.deepEqual(permissions.uses, ["collect", "store", "process", "display", "redistribute"]);
assert.ok(permissions.sources.length > 0, "the registry must list sources");

// 6. Every source the page will render carries a decision for every use.
for (const source of permissions.sources) {
  for (const use of permissions.uses) {
    assert.ok(["approved", "denied", "prohibited"].includes(source.uses[use]), source.id + " needs a decision for " + use);
  }
}

console.log(JSON.stringify({ status: "pass", sources: permissions.sources.length, uses: permissions.uses.length, updateStatus: status.status }));
