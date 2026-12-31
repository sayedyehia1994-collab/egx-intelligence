import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
// Synthetic withheld archive metadata must never appear in the public ledger.
await writeFile(resolve(root, "data/legacy-snapshot/status.json"), JSON.stringify({
  session: "2099-12-31",
  expected_session: "2099-12-31",
  last_attempt_at: "2099-12-31T12:00:00.000Z",
  last_success_at: "2099-12-31T12:00:00.000Z",
  last_attempt_status: "success",
  last_failure: "PRIVATE_WITHHELD_ARCHIVE_DETAIL"
}) + "\n", "utf8");

for (const safePath of SAFE_DATA_FILES) {
  const target = resolve(root, safePath);
  await mkdir(join(target, ".."), { recursive: true });
  await writeFile(target, safePath === "data/reference/owner-publication-decisions.json"
    ? JSON.stringify({ schemaVersion: "1.0.0", decisions: [] }) + "\n"
    : "{}\n", "utf8");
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
  await access(resolve(root, dataset.path));
}
for (const safePath of SAFE_DATA_FILES) await access(resolve(root, safePath));
for (const document of SOURCE_DERIVED_DOCUMENT_RULES) {
  const sourcePath = resolve(root, document.path);
  await access(document.path.endsWith("/") ? join(sourcePath, "sample.md") : sourcePath);
}
for (const safePath of SAFE_DOCUMENT_FILES) await access(resolve(root, safePath));
const persisted = JSON.parse(await readFile(join(root, "data/reference/publication-status.json"), "utf8"));
assert.equal(persisted.withheld.length, DATASET_RULES.length);
assert.equal(persisted.withheldDocuments.length, SOURCE_DERIVED_DOCUMENT_RULES.length);
assert.ok(persisted.messageAr.includes("صلاحيات"));
const withheldLedger = JSON.parse(await readFile(join(root, "data/reference/update-status.json"), "utf8"));
const withheldArchive = withheldLedger.sources.find(source => source.id === "owner_published_archive");
assert.equal(withheldArchive.status, "not_published");
assert.equal(withheldArchive.lastAttemptAt, null);
assert.equal(withheldArchive.lastSuccessAt, null);
assert.equal(withheldArchive.lastSession, null);
assert.equal(withheldArchive.expectedSession, null);
assert.equal(withheldArchive.lagDays, null);
assert.equal(withheldArchive.failureReason, null);
assert.equal(withheldLedger.marketSession, null);
assert.doesNotMatch(JSON.stringify(withheldLedger), /PRIVATE_WITHHELD_ARCHIVE_DETAIL|2099-12-31/,
  "withheld archive metadata and raw failure details must not enter the public update ledger");

// Withheld datasets/documents remain in the repository working tree; the
// artifact builder applies the publication allowlist without destructive cleanup.

// Regression: the generated publication-status.json must remain classified,
// so the exact prepare-then-test order used by the Pages workflow stays valid.
const postPreparationCoverage = await assertDatasetCoverage({ root });
assert.equal(postPreparationCoverage.classified, postPreparationCoverage.files);
const postPreparationDocumentCoverage = await assertDocumentCoverage({ root });
assert.equal(postPreparationDocumentCoverage.classified, postPreparationDocumentCoverage.files);


// Per-dataset independence: an owner display decision publishes only the dataset
// it names, while every denied source keeps its own datasets withheld.
const decisionRoot = await mkdtemp(join(tmpdir(), "egx-pages-owner-decision-"));
async function seedDatasets(target) {
  for (const dataset of DATASET_RULES) {
    const path = resolve(target, dataset.path);
    if (dataset.path.endsWith(".json")) {
      await mkdir(join(path, ".."), { recursive: true });
      await writeFile(path, "{}\n", "utf8");
    } else {
      await mkdir(path, { recursive: true });
      await writeFile(join(path, "sample.json"), "{}\n", "utf8");
    }
  }
  await writeFile(resolve(target, "data/legacy-snapshot/status.json"), JSON.stringify({
    session: "2099-12-31",
    expected_session: "2099-12-31",
    last_attempt_at: "2099-12-31T12:00:00.000Z",
    last_success_at: "2099-12-31T12:00:00.000Z",
    last_attempt_status: "success",
    last_failure: "PRIVATE_WITHHELD_ARCHIVE_DETAIL"
  }) + "\n", "utf8");
  for (const safePath of SAFE_DATA_FILES) {
    if (safePath === "data/reference/owner-publication-decisions.json") continue;
    const path = resolve(target, safePath);
    await mkdir(join(path, ".."), { recursive: true });
    await writeFile(path, "{}\n", "utf8");
  }
  for (const document of SOURCE_DERIVED_DOCUMENT_RULES) {
    const path = resolve(target, document.path);
    if (document.path.endsWith("/")) {
      await mkdir(path, { recursive: true });
      await writeFile(join(path, "sample.md"), "# synthetic derived research\n", "utf8");
    } else {
      await mkdir(join(path, ".."), { recursive: true });
      await writeFile(path, "# synthetic derived research\n", "utf8");
    }
  }
  for (const safePath of SAFE_DOCUMENT_FILES) {
    const path = resolve(target, safePath);
    await mkdir(join(path, ".."), { recursive: true });
    await writeFile(path, "# safe methodology fixture\n", "utf8");
  }
}
try {
  await seedDatasets(decisionRoot);
  await mkdir(join(decisionRoot, "data/reference/approvals"), { recursive: true });
  const evidence = "owner display decision fixture; never a real approval\n";
  await writeFile(join(decisionRoot, "data/reference/approvals/owner.txt"), evidence, "utf8");
  const evidenceSha256 = createHash("sha256").update(evidence).digest("hex");
  const writeDecisions = async decisions => writeFile(
    join(decisionRoot, "data/reference/owner-publication-decisions.json"),
    JSON.stringify({ schemaVersion: "1.0.0", decisions }, null, 2) + "\n",
    "utf8"
  );
  const decision = uses => ({
    id: "owner-display-legacy",
    datasetPath: "data/legacy-snapshot",
    decision: "display_owner_published_archive",
    uses,
    decidedBy: "fixture owner",
    decidedAt: "2026-12-30",
    channel: "test",
    evidenceDocumentPath: "data/reference/approvals/owner.txt",
    evidenceSha256,
    upstreamRightsStatus: "unconfirmed"
  });
  const prepare = () => preparePagesPublication({ root: decisionRoot, registry, generatedAt: "2026-12-30T00:00:00.000Z" });

  await writeDecisions([{ ...decision(["store", "display"]), evidenceSha256: "0".repeat(64) }]);
  await assert.rejects(prepare(), /owner_publication_decisions_invalid.*evidence_sha256_mismatch/,
    "an owner decision without matching evidence bytes must fail closed");

  for (const forbidden of ["process", "redistribute", "collect"]) {
    await seedDatasets(decisionRoot);
    await writeDecisions([decision(["store", "display", forbidden])]);
    await assert.rejects(prepare(), /owner_publication_decisions_invalid.*owner_decision_may_not_open_/,
      "an owner decision must never open " + forbidden);
  }

  await seedDatasets(decisionRoot);
  await writeDecisions([decision(["display"])]);
  const partial = await prepare();
  assert.deepEqual(partial.publishedDatasets, [], "a decision that misses a required use must not publish");

  await seedDatasets(decisionRoot);
  await writeDecisions([decision(["store", "display"])]);
  const scoped = await prepare();
  assert.deepEqual(scoped.publishedDatasets, ["data/legacy-snapshot"], "only the decided dataset may publish");
  assert.equal(scoped.withheld.length, DATASET_RULES.length - 1, "every other dataset keeps its own denial");
  assert.equal(scoped.status, "source_data_published_with_owner_decisions");
  assert.equal(scoped.datasets[0].basis, "owner_display_decision");
  assert.ok(scoped.datasets[0].upstreamBlocked.length > 0, "upstream denials stay visible beside the owner decision");
  assert.ok(scoped.datasets[0].upstreamBlocked.every(item => item.code !== "APPROVED"));
  const newsWithheld = scoped.withheld.find(item => item.path === "data/news-feed.json");
  assert.ok(newsWithheld && newsWithheld.blocked.some(item => item.sourceId === "arab_finance" && item.use === "display"),
    "a denied source must withhold only its own dataset and name its missing right");
  const ledger = JSON.parse(await readFile(join(decisionRoot, "data/reference/update-status.json"), "utf8"));
  assert.equal(ledger.status, "recorded");
  assert.ok(ledger.sources.length > registry.sources.length, "the ledger covers the archive and every registered source");
  assert.ok(ledger.sources.every(source => typeof source.status === "string" && source.status.length > 3),
    "every source must carry an explicit status");
  assert.ok(ledger.sources.filter(source => source.kind === "upstream_source")
    .every(source => typeof source.failureReason === "string" && source.failureReason.length > 3),
    "every closed upstream source must name the missing right");

} finally {
  await rm(decisionRoot, { recursive: true, force: true });
}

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
