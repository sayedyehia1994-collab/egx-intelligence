import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
const initStart = app.indexOf("async function init()");
const initEnd = app.indexOf("\\nwindow.addEventListener", initStart);
assert.ok(initStart >= 0 && initEnd > initStart, "init function must exist");
const init = app.slice(initStart, initEnd);
assert.ok(init.indexOf("fetch(DATA_FILES.publicationStatus") >= 0, "publication status must be fetched first");
assert.ok(init.indexOf("if(state.data.publicationStatus?.status===\\"source_data_permissions_approved\\")") > init.indexOf("fetch(DATA_FILES.publicationStatus"), "market datasets must load only after explicit approval");
assert.match(init, /Publication status unavailable; data loading blocked/);
assert.match(app, /publication\?\.status===\\"source_data_permissions_approved\\"/);
assert.match(app, /PUBLICATION SAFETY GATE/);
assert.match(app, /role=\\"status\\"/);
assert.match(app, /will not be displayed|لن يتم عرض لقطة قديمة/);
console.log("Publication status is fetched first; all market-data loading and page rendering fail closed without explicit approval.");
