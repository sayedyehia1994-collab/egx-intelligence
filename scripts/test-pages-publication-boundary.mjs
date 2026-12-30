import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DATASET_RULES, preparePagesPublication } from "./prepare-pages-publication.mjs";
import { loadRegistry } from "./source-permission-gate.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-pages-rights-"));
const registry = await loadRegistry();
for (const dataset of DATASET_RULES) {
  const target = resolve(root, dataset.path);
  if (dataset.path.endsWith(".json")) {
    await mkdir(join(target, ".."), { recursive: true });
    await writeFile(target, "{}\n", "utf8");
  } else {
    await mkdir(target, { recursive: true });
    await writeFile(join(target, "sample.json"), "{}\n", "utf8");
  }
}
const safeRegistryPath = join(root, "data/reference/source-permissions.json");
await mkdir(join(root, "data/reference"), { recursive: true });
await writeFile(safeRegistryPath, "{}\n", "utf8");

const status = await preparePagesPublication({ root, registry, generatedAt: "2026-12-30T00:00:00.000Z" });
assert.equal(status.status, "source_data_withheld_pending_permissions");
assert.equal(status.withheld.length, DATASET_RULES.length);
for (const dataset of DATASET_RULES) {
  await assert.rejects(access(resolve(root, dataset.path)), { code: "ENOENT" }, dataset.path + " must not enter the Pages artifact");
}
await access(safeRegistryPath);
const persisted = JSON.parse(await readFile(join(root, "data/reference/publication-status.json"), "utf8"));
assert.equal(persisted.withheld.length, DATASET_RULES.length);
assert.ok(persisted.messageAr.includes("صلاحيات"));
console.log(JSON.stringify({
  status: "pass",
  datasetsChecked: DATASET_RULES.length,
  datasetsWithheld: status.withheld.length,
  blockedDecisions: status.withheld.reduce((sum, item) => sum + item.blocked.length, 0),
  safeGovernanceRegistryPreserved: true
}));
