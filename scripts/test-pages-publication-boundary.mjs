import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DATASET_RULES, SAFE_DATA_FILES, SOURCE_DERIVED_DOCUMENT_RULES, SAFE_DOCUMENT_FILES, assertDatasetCoverage, assertDocumentCoverage, preparePagesPublication } from "./prepare-pages-publication.mjs";
import { loadRegistry } from "./source-permission-gate.mjs";

assert.ok(DATASET_RULES.some(dataset => dataset.sources.includes("tradingview_market_data")), "dataset rules must use the canonical TradingView source id");
assert.ok(DATASET_RULES.every(dataset => !dataset.sources.includes("tradingview")), "dataset rules must not use the obsolete TradingView alias");

const appSource = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
assert.match(appSource, /content\.innerHTML=pages\[state\.page\]\(\)/, "module pages must render even when unrelated datasets are withheld");
assert.doesNotMatch(appSource, /if\(publicationApproved \|\| state\.page===\"methodology\"/, "a global publication flag must not blank every analytical route");
assert.match(appSource, /publishedDatasets/, "the client must load only dataset groups retained in the publication artifact");
assert.match(appSource, /const search=\$\("#stockSearch"\)/, "screener search must be rebound after page rendering");
assert.match(appSource, /const sort=\$\("#sortSelect"\)/, "screener sort must be rebound after page rendering");
assert.match(appSource, /const dir=\$\("#directionSelect"\)/, "screener direction must be rebound after page rendering");
const pagesWorkflow = await readFile(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
assert.match(pagesWorkflow, /deploy:\n\s+if: github\.ref ===? ['"]refs\/heads\/main['"]/, "Pages deployment must be restricted to main, including manual workflow dispatch");

const repositoryCoverage = await assertDatasetCoverage({ root: process.cwd() });
assert.equal(repositoryCoverage.classified, repositoryCoverage.files);
const repositoryDocumentCoverage = await assertDocumentCoverage({ root: process.cwd() });
assert.equal(repositoryDocumentCoverage.classified, repositoryDocumentCoverage.files);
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
for (const safePath of SAFE_DATA_FILES) {
  const target = resolve(root, safePath);
  await mkdir(join(target, ".."), { recursive: true });
  await writeFile(target, "{}\n", "utf8");
}

for (const document of SOURCE_DERIVED_DOCUMENT_RULES) {
  const target = resolve(root, document.path);
  if (document.path.endsWith("/")) {
    await mkdir(target, { recursive: true });
    await writeFile(join(target, "sample.md"), "# Synthetic derived research\n", "utf8");
  } else {
    await mkdir(join(target, ".."), { recursive: true });
    await writeFile(target, "# Synthetic derived research\n", "utf8");
  }
}
for (const safePath of SAFE_DOCUMENT_FILES) {
  const target = resolve(root, safePath);
  await mkdir(join(target, ".."), { recursive: true });
  await writeFile(target, "# Safe methodology fixture\n", "utf8");
}

const coverage = await assertDatasetCoverage({ root });
assert.equal(coverage.classified, coverage.files);
const documentCoverage = await assertDocumentCoverage({ root });
assert.equal(documentCoverage.classified, documentCoverage.files);
const unexpected = join(root, "data/unclassified-source-derived.json");
await writeFile(unexpected, "{}\n", "utf8");
await assert.rejects(assertDatasetCoverage({ root }), /unclassified_data_files_block_publication/);
await rm(unexpected);
const unexpectedDocument = join(root, "docs/unclassified-derived-report.md");
await writeFile(unexpectedDocument, "# unclassified\n", "utf8");
await assert.rejects(assertDocumentCoverage({ root }), /unclassified_document_files_block_publication/);
await rm(unexpectedDocument);
const linkedDocument = join(root, "docs", "linked-methodology.md");
await symlink(resolve(root, SAFE_DOCUMENT_FILES[0]), linkedDocument);
await assert.rejects(assertDocumentCoverage({ root }), /symbolic_link_under_docs_block_publication/);
await rm(linkedDocument);
const linked = join(root, "data", "linked-governance.json");
await symlink(resolve(root, SAFE_DATA_FILES[0]), linked);
await assert.rejects(assertDatasetCoverage({ root }), /symbolic_link_under_data_block_publication/);
await rm(linked);

// Regression: a forged approval hash must block Pages before any dataset is removed.
await mkdir(join(root, "evidence"), { recursive: true });
await writeFile(join(root, "evidence/permission.txt"), "synthetic permission evidence; never a real approval", "utf8");
const forgedApproval = structuredClone(registry);
const egx = forgedApproval.sources.find(source => source.id === "egx_official");
egx.uses.store = "approved";
egx.approval = {
  evidenceUrl: "https://example.com/synthetic-approval",
  evidenceDocumentPath: "evidence/permission.txt",
  evidenceSha256: "0".repeat(64),
  reviewer: "synthetic test only",
  reviewedAt: "2026-12-30",
  scope: "synthetic fixture only",
  uses: ["store"]
};
await assert.rejects(
  preparePagesPublication({ root, registry: forgedApproval, generatedAt: "2026-12-30T00:00:00.000Z" }),
  /source_permission_evidence_invalid.*sha256_mismatch/
);
await access(resolve(root, "data/legacy-snapshot/sample.json"));
const status = await preparePagesPublication({ root, registry, generatedAt: "2026-12-30T00:00:00.000Z" });
assert.equal(status.status, "source_data_withheld_pending_permissions");
assert.equal(status.withheld.length, DATASET_RULES.length);
assert.equal(status.withheldDocuments.length, SOURCE_DERIVED_DOCUMENT_RULES.length);
assert.deepEqual(status.publishedDatasets, [], "no dataset group is published while every registered source use remains unapproved");
for (const dataset of DATASET_RULES) {
  await assert.rejects(access(resolve(root, dataset.path)), { code: "ENOENT" }, dataset.path + " must not enter the Pages artifact");
}
for (const safePath of SAFE_DATA_FILES) await access(resolve(root, safePath));
for (const document of SOURCE_DERIVED_DOCUMENT_RULES) {
  await assert.rejects(access(resolve(root, document.path)), { code: "ENOENT" }, document.path + " must not enter the Pages artifact");
}
for (const safePath of SAFE_DOCUMENT_FILES) await access(resolve(root, safePath));
const persisted = JSON.parse(await readFile(join(root, "data/reference/publication-status.json"), "utf8"));
assert.equal(persisted.withheld.length, DATASET_RULES.length);
assert.equal(persisted.withheldDocuments.length, SOURCE_DERIVED_DOCUMENT_RULES.length);
assert.ok(persisted.messageAr.includes("صلاحيات"));

// Regression: the generated publication-status.json must remain classified,
// so the exact prepare-then-test order used by the Pages workflow stays valid.
const postPreparationCoverage = await assertDatasetCoverage({ root });
assert.equal(postPreparationCoverage.classified, postPreparationCoverage.files);
const postPreparationDocumentCoverage = await assertDocumentCoverage({ root });
assert.equal(postPreparationDocumentCoverage.classified, postPreparationDocumentCoverage.files);

console.log(JSON.stringify({
  status: "pass",
  classifiedDataFiles: postPreparationCoverage.classified,
  classifiedDocuments: postPreparationDocumentCoverage.classified,
  datasetsWithheld: status.withheld.length,
  withheldDocuments: status.withheldDocuments.length,
  blockedDecisions: status.withheld.reduce((sum, item) => sum + item.blocked.length, 0),
  safeGovernanceFilesPreserved: SAFE_DATA_FILES.length,
  deploymentBranchGuard: "main_only"
}));
