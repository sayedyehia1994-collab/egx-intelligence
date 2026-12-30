import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
const status = JSON.parse(await readFile(new URL("../data/reference/update-status.json", import.meta.url), "utf8"));
const permissions = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));

assert.match(html, /data-page="dataCenter"/);
assert.match(app, /dataCenter\s*}/);
assert.match(app, /dataCenter:"مركز البيانات"/);
assert.match(app, /function dataCenter\(\)/);
assert.match(app, /sourcePermissions: "\.\/data\/reference\/source-permissions\.json"/);
assert.match(app, /updateStatus: "\.\/data\/reference\/update-status\.json"/);
assert.match(app, /perm\.sources/);
assert.match(app, /perm\.uses/);

const start = app.indexOf("function dataCenter(){");
const end = app.indexOf("\nfunction render(){", start);
const body = app.slice(start, end);
for (const forbidden of [/\b11\b/, /\b2026-/, /معتمدين/, /مصدر معتمد/]) assert.doesNotMatch(body, forbidden);

assert.equal(status.status, "not_yet_recorded");
assert.equal(status.asOf, null);
assert.deepEqual(status.sources, []);
assert.ok(typeof status.note === "string" && status.note.length > 10);
assert.deepEqual(permissions.uses, ["collect", "store", "process", "display", "redistribute"]);
assert.ok(permissions.sources.length > 0);
for (const source of permissions.sources) for (const use of permissions.uses) {
  assert.ok(["approved", "denied", "prohibited"].includes(source.uses[use]), source.id + " missing " + use);
}
console.log(JSON.stringify({status:"pass",sources:permissions.sources.length,uses:permissions.uses.length,updateStatus:status.status}));
