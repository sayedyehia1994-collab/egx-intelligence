import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPagesArtifact } from "./build-pages-artifact.mjs";
import { loadRegistry } from "./source-permission-gate.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-pages-artifact-"));
try {
  await mkdir(join(root, "assets"), { recursive: true });
  await mkdir(join(root, "data/reference"), { recursive: true });
  await mkdir(join(root, "data/legacy-snapshot"), { recursive: true });
  await mkdir(join(root, "docs/research"), { recursive: true });
  await mkdir(join(root, "scripts"), { recursive: true });
  await mkdir(join(root, "contracts"), { recursive: true });
  await mkdir(join(root, ".github/workflows"), { recursive: true });
  await writeFile(join(root, "index.html"), "<main>site</main>\n");
  await writeFile(join(root, "assets/app.js"), "window.site = true;\n");
  await writeFile(join(root, "assets/styles.css"), "body { margin: 0; }\n");
  await writeFile(join(root, "data/reference/source-permissions.json"), "{\"sources\":[]}\n");
  const policyPath = "data/reference/rights-audience-overrides.json";
  const policy = "{\"overrides\":[]}\n";
  await writeFile(join(root, policyPath), policy);
  await writeFile(join(root, "data/legacy-snapshot/should-not-be-present.json"), "{}\n");
  await writeFile(join(root, "docs/research/report.md"), "derived report\n");
  await writeFile(join(root, "scripts/test-fixture.mjs"), "const confidentialFixture = true;\n");
  await writeFile(join(root, "contracts/schema.json"), "{}\n");
  await writeFile(join(root, ".github/workflows/pages.yml"), "workflow\n");
  await writeFile(join(root, "README.md"), "repository notes\n");

  const output = join(root, "pages-artifact");
  const registry = structuredClone(await loadRegistry());
  for (const source of registry.sources) {
    source.approval = null;
    for (const use of registry.uses) source.uses[use] = "denied";
  }
  const report = await buildPagesArtifact({ root, outputDir: output, registry });
  assert.equal(report.status, "pass");
  assert.deepEqual(report.includedTopLevel, ["assets", "data", "index.html"]);
  assert.ok(report.excludedRepositoryAreas.includes("scripts"));
  assert.ok(report.excludedRepositoryAreas.includes("docs"));
  assert.equal(report.withheldDatasets, 12);
  assert.equal(report.withheldDocuments, 29);

  const entries = (await readdir(output)).sort();
  assert.deepEqual(entries, ["assets", "data", "index.html"]);
  await access(join(output, "index.html"));
  await access(join(output, "assets/app.js"));
  await access(join(output, "data/reference/source-permissions.json"));
  await assert.rejects(access(join(output, policyPath)), { code: "ENOENT" });
  assert.equal(await readFile(join(root, policyPath), "utf8"), policy, "the build must preserve the source policy");
  assert.equal(await readFile(join(root, "data/legacy-snapshot/should-not-be-present.json"), "utf8"), "{}\\n",
    "withheld source datasets must remain untouched in the repository");
  assert.equal(await readFile(join(root, "docs/research/report.md"), "utf8"), "derived report\\n",
    "withheld source documents must remain untouched in the repository");
  await assert.rejects(access(join(output, "docs")));
  await assert.rejects(access(join(output, "scripts")));
  await assert.rejects(access(join(output, "contracts")));
  await assert.rejects(access(join(output, ".github")));
  await assert.rejects(access(join(output, "README.md")));
  await assert.rejects(access(join(output, "data/legacy-snapshot/should-not-be-present.json")));

  const symlinkRoot = join(root, "symlink-case");
  await mkdir(join(symlinkRoot, "assets"), { recursive: true });
  await mkdir(join(symlinkRoot, "data/reference"), { recursive: true });
  await writeFile(join(symlinkRoot, "index.html"), "<main></main>\n");
  await symlink(join(root, "assets/app.js"), join(symlinkRoot, "assets", "linked.js"));
  await assert.rejects(buildPagesArtifact({ root: symlinkRoot, registry }), /symbolic_link_in_pages_runtime_asset/);
  await assert.rejects(access(join(symlinkRoot, "pages-artifact")));

  console.log(JSON.stringify({
    status: "pass",
    allowlistedRuntime: report.includedTopLevel,
    excludedRepositoryAreas: report.excludedRepositoryAreas,
    fileCount: report.fileCount,
    withheldDatasets: report.withheldDatasets,
    withheldDocuments: report.withheldDocuments,
    symlinkPolicy: "fail_closed"
  }));
} finally {
  await rm(root, { recursive: true, force: true });
}
