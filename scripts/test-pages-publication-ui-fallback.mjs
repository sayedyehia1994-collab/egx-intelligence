import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
assert.match(app, /state\.data\.publicationStatus\?\.status===["']source_data_withheld_pending_permissions["']/);
assert.match(app, /publicationNotice\.setAttribute\(["']role["'],["']status["']\)/);
assert.match(app, /content\.prepend\(publicationNotice\)/);
assert.match(app, /publicationNotice\.textContent=state\.data\.publicationStatus\.messageAr/);
console.log("Pages publication hold is announced on every rendered page.");
