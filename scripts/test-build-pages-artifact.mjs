import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { buildPagesArtifact } from "./build-pages-artifact.mjs";

const root = await mkdtemp(join(tmpdir(), "egx-pages-artifact-"));
try {
  await mkdir(join(root, "assets"), { recursive: true });
  await mkdir(join(root, "data/reference"), { recursive: true });
  await mkdir(join(root, "data/legacy-snapshot"), { recursive: true });
  await mkdir(join(root, "docs"), { recursive: true });
  await mkdir(join(root, "scripts"), { recursive: true });
  await mkdir(join(root, "contracts"), { recursive: true });
  await mkdir(join(root, ".github/workflows"), { recursive: true });
  await writeFile(join(root, "index.html"), "<main>site</main>\n");
  await writeFile(join(root, "assets/app.js"), "window.site = true;\n");
  await writeFile(join(root, "assets/styles.css"), "body { margin: 0; }\n");
  await writeFile(join(root, "data/reference/source-permissions.json"), "{\"sources\":[]}\n");
  await writeFile(join(root, "data/reference/publication-status.json"), JSON.stringify({
    status: "source_data_withheld_pending_permissions",
    withheld: [{ path: "data/legacy-snapshot", blocked: [{ sourceId: "test", use: "display" }] }],
    withheldDocuments: [{ path: "docs/research/", blocked: [{ sourceId: "test", use: "display" }] }]
  }) + "\n");
  await writeFile(join(root, "data/market-data/should-not-be-present.json"), "{}\n");
  await writeFile(join(root, "docs/research.md"), "derived report\n");
  await writeFile(join(root, "scripts/test-fixture.mjs"), "const confidentialFixture = true;\n");
  await writeFile(join(root, "contracts/schema.json"), "{}\n");
  await writeFile(join(root, ".github/workflows/pages.yml"), "workflow\n");
  await writeFile(join(root, "README.md"), "repository notes\n");

  const output = join(root, ".pages-artifact");
  await assert.rejects(buildPagesArtifact({ root, outputDir: output }), /withheld_dataset_present_in_pages_artifact/);
  await rm(join(root, "data/legacy-snapshot"), { recursive: true, force: true });
  const report = await buildPagesArtifact({ root, outputDir: output });
  assert.equal(report.status, "pass");
  assert.deepEqual(report.includedTopLevel, ["assets", "data", "index.html"]);
  assert.ok(report.excludedRepositoryAreas.includes("scripts"));
  assert.ok(report.excludedRepositoryAreas.includes("docs"));
  assert.equal(report.withheldDatasets, 1);
  assert.equal(report.withheldDocuments, 1);

  const entries = (await readdir(output)).sort();
  assert.deepEqual(entries, ["assets", "data", "index.html"]);
  await access(join(output, "index.html"));
  await access(join(output, "assets/app.js"));
  await access(join(output, "data/reference/source-permissions.json"));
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
  await writeFile(join(symlinkRoot, "data/reference/publication-status.json"), "{\"status\":\"source_data_withheld_pending_permissions\",\"withheld\":[]}\n");
  await symlink(join(root, "assets/app.js"), join(symlinkRoot, "assets", "linked.js"));
  await assert.rejects(buildPagesArtifact({ root: symlinkRoot }), /symbolic_link_in_pages_runtime_asset/);
  await assert.rejects(access(join(symlinkRoot, ".pages-artifact")));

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
