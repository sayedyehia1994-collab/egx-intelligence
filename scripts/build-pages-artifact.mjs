#!/usr/bin/env node
/**
 * Assemble the Pages site from an explicit runtime allowlist only.
 * Repository documentation, workflows, contracts, scripts, tests and README
 * are never copied into the public artifact.
 */
import { access, copyFile, lstat, mkdir, readdir, readFile, rm } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { preparePagesPublication, SAFE_DATA_FILES, SAFE_DATA_PREFIXES, V1_NONPRICE_EXCLUDED_DATASETS } from "./prepare-pages-publication.mjs";
import { loadRegistry } from "./source-permission-gate.mjs";

// Governance evidence and owner decision records are required by the build,
 // but are not public website assets. Never copy retained approval bytes or
 // internal publication decisions into the static Pages artifact.
export const PRIVATE_DATA_PATHS = [
  "reference/approvals",
  "reference/owner-publication-decisions.json"
];

async function copyTree(source, destination, { relativePath = "", excludedPaths = [] } = {}) {
  const sourceStat = await lstat(source);
  if (sourceStat.isSymbolicLink() || !sourceStat.isDirectory()) throw new Error("pages_runtime_directory_must_be_real_directory: " + source);
  await mkdir(destination, { recursive: true });
  const entries = await readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    const childPath = relativePath ? relativePath + "/" + entry.name : entry.name;
    if (excludedPaths.some(excluded => childPath === excluded || childPath.startsWith(excluded + "/"))) continue;
    const from = resolve(source, entry.name);
    const to = resolve(destination, entry.name);
    if (entry.isSymbolicLink()) throw new Error("symbolic_link_in_pages_runtime_asset: " + from);
    if (entry.isDirectory()) await copyTree(from, to, { relativePath: childPath, excludedPaths });
    else if (entry.isFile()) {
      await mkdir(dirname(to), { recursive: true });
      await copyFile(from, to);
    } else throw new Error("unsupported_pages_runtime_entry: " + from);
  }
}

async function listRegularFiles(directory, root = directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error("symbolic_link_in_pages_artifact: " + path);
    if (entry.isDirectory()) files.push(...await listRegularFiles(path, root));
    else if (entry.isFile()) files.push(relative(root, path).split(sep).join("/"));
    else throw new Error("unsupported_pages_artifact_entry: " + path);
  }
  return files;
}

function isPrivateDataPath(path) {
  const relativePath = path.startsWith("data/") ? path.slice(5) : path;
  return PRIVATE_DATA_PATHS.some(excluded =>
    relativePath === excluded || relativePath.startsWith(excluded + "/")
  );
}

export async function assertPublicDataArtifactAllowlist({ dataRoot, publishedDatasets = [] } = {}) {
  const excludedPublished = publishedDatasets.filter(path => V1_NONPRICE_EXCLUDED_DATASETS.has(path));
  if (excludedPublished.length) {
    throw new Error("v1_nonprice_dataset_must_not_be_published: " + excludedPublished.join(","));
  }
  const files = await listRegularFiles(dataRoot);
  const unexpected = files.filter(path => {
    const publicPath = "data/" + path;
    if (isPrivateDataPath(publicPath)) return false;
    if (SAFE_DATA_FILES.includes(publicPath)) return true;
    if (SAFE_DATA_PREFIXES.some(prefix => publicPath.startsWith(prefix)) &&
        !isPrivateDataPath(publicPath)) return true;
    return publishedDatasets.some(dataset =>
      publicPath === dataset || publicPath.startsWith(dataset + "/")
    );
  });
  const blocked = files.filter(path => {
    const publicPath = "data/" + path;
    return !isPrivateDataPath(publicPath) &&
      !SAFE_DATA_FILES.includes(publicPath) &&
      !SAFE_DATA_PREFIXES.some(prefix => publicPath.startsWith(prefix)) &&
      !publishedDatasets.some(dataset =>
        publicPath === dataset || publicPath.startsWith(dataset + "/")
      );
  });
  if (blocked.length) throw new Error("unapproved_data_file_in_pages_artifact: " + blocked.join(","));
  return { classifiedFiles: files.length, publicFiles: files.filter(path => !isPrivateDataPath("data/" + path)).length };
}

async function countFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error("symbolic_link_in_pages_artifact: " + path);
    if (entry.isDirectory()) count += await countFiles(path);
    else if (entry.isFile()) count += 1;
    else throw new Error("unsupported_pages_artifact_entry: " + path);
  }
  return count;
}

export async function buildPagesArtifact({
  root = process.cwd(),
  outputDir = resolve(root, "pages-artifact"),
  registry = null
} = {}) {
  const repositoryRoot = resolve(root);
  const output = resolve(outputDir);
  const outputRelative = relative(repositoryRoot, output);
  if (!outputRelative || outputRelative === ".." || outputRelative.startsWith(".." + sep)) {
    throw new Error("pages_artifact_output_must_be_inside_repository_but_outside_root");
  }
  if (["data", "assets", "docs", "scripts", ".github", "contracts"].some(name =>
    outputRelative === name || outputRelative.startsWith(name + sep)
  )) throw new Error("pages_artifact_output_overlaps_source_tree");

  const index = resolve(repositoryRoot, "index.html");
  const assets = resolve(repositoryRoot, "assets");
  const data = resolve(repositoryRoot, "data");
  for (const path of [index, assets, data]) await access(path);
  const indexStat = await lstat(index);
  if (indexStat.isSymbolicLink() || !indexStat.isFile()) throw new Error("pages_index_must_be_regular_file");
  const publication = await preparePagesPublication({ root: repositoryRoot, registry: registry || await loadRegistry() });
  const statusPath = resolve(data, "reference/publication-status.json");
  await access(statusPath);
  const persistedPublication = JSON.parse(await readFile(statusPath, "utf8"));
  if (persistedPublication.status !== publication.status) throw new Error("publication_status_changed_during_pages_build");
  if (!publication || typeof publication.status !== "string") {
    throw new Error("valid_publication_status_required_for_pages_artifact");
  }

  await rm(output, { recursive: true, force: true });
  try {
    await mkdir(output, { recursive: true });
    await copyFile(index, resolve(output, "index.html"));
    await copyTree(assets, resolve(output, "assets"));
    const dataAllowlist = await assertPublicDataArtifactAllowlist({ dataRoot: data, publishedDatasets: publication.publishedDatasets || [] });
    await copyTree(data, resolve(output, "data"), { excludedPaths: PRIVATE_DATA_PATHS });
    const artifactDataFiles = await listRegularFiles(resolve(output, "data"));
    const unexpectedArtifactFiles = artifactDataFiles.filter(path => !SAFE_DATA_FILES.includes("data/" + path) &&
      !SAFE_DATA_PREFIXES.some(prefix => ("data/" + path).startsWith(prefix)) &&
      !(publication.publishedDatasets || []).some(dataset => "data/" + path === dataset || ("data/" + path).startsWith(dataset + "/")));
    if (unexpectedArtifactFiles.length) throw new Error("unapproved_data_file_copied_to_pages_artifact: " + unexpectedArtifactFiles.join(","));

    for (const withheld of publication.withheld || []) {
      const candidate = resolve(output, withheld.path);
      const candidateRelative = relative(output, candidate);
      if (!candidateRelative || candidateRelative === ".." || candidateRelative.startsWith(".." + sep)) {
        throw new Error("unsafe_withheld_dataset_path_in_publication_status: " + withheld.path);
      }
      try {
        await access(candidate);
        throw new Error("withheld_dataset_present_in_pages_artifact: " + withheld.path);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }

    const topLevel = (await readdir(output)).sort();
    const expected = ["assets", "data", "index.html"];
    if (JSON.stringify(topLevel) !== JSON.stringify(expected)) {
      throw new Error("pages_artifact_contains_unexpected_top_level_entries: " + topLevel.join(","));
    }
    const fileCount = 1 + await countFiles(resolve(output, "assets")) + await countFiles(resolve(output, "data"));
    return {
      status: "pass",
      output: outputRelative,
      includedTopLevel: expected,
      excludedRepositoryAreas: [".github", "contracts", "docs", "scripts", "README.md"],
      excludedPrivateData: PRIVATE_DATA_PATHS.map(path => "data/" + path),
      dataAllowlist,\n      dataAllowlist,
      fileCount,
      publicationStatus: publication.status,
      withheldDatasets: (publication.withheld || []).length,
      withheldDocuments: (publication.withheldDocuments || []).length
    };
  } catch (error) {
    await rm(output, { recursive: true, force: true });
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const report = await buildPagesArtifact();
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
}
