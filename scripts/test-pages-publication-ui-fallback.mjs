import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
const initStart = app.indexOf("async function init()");
const initEnd = app.indexOf("\nwindow.addEventListener", initStart);
assert.ok(initStart >= 0 && initEnd > initStart, "init function must exist");
const init = app.slice(initStart, initEnd);
const statusFetch = init.indexOf("fetch(DATA_FILES.publicationStatus");
const approvedGate = init.indexOf('if(state.data.publicationStatus?.status==="source_data_permissions_approved")');
assert.ok(statusFetch >= 0, "publication status must be fetched");
assert.ok(approvedGate > statusFetch, "market datasets must load only after explicit approval");
assert.match(init, /Publication status unavailable; data loading blocked/);
assert.ok(app.includes('publication?.status==="source_data_permissions_approved"'), "pages must fail closed without approval");
assert.ok(app.includes("PUBLICATION SAFETY GATE"), "safe page fallback must be visible");
assert.ok(app.includes('role="status"'), "fallback must be announced accessibly");
assert.ok(app.includes("لن يتم عرض لقطة قديمة"), "fallback must explain stale data is not shown");
assert.ok(app.includes('if(publicationApproved || state.page==="methodology" || state.page==="dataCenter")'), "static methodology and Data Center must remain accessible while source-derived data is withheld");
console.log("Publication status is fetched first; source-derived pages fail closed without approval while static methodology remains accessible.");

assert.ok(app.includes('state.page==="dataCenter"'), "Data Center governance page must remain accessible while market data is withheld");
assert.ok(app.includes('["sourcePermissions","updateStatus"]'), "source permissions and update ledger must load independently of market-data approval");
assert.ok(app.includes('dataCenter:"مركز البيانات"'), "Data Center must be registered as a page");
assert.ok(app.includes('sourcePermissions: "./data/reference/source-permissions.json"'), "Data Center must use the source permission registry");
assert.ok(app.includes('updateStatus: "./data/reference/update-status.json"'), "Data Center must use the update status ledger");
