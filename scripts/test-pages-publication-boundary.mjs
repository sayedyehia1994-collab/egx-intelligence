import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
const artifactBlock = workflow.match(/uses: actions\/upload-pages-artifact@v3[\s\S]*?with:\n([\s\S]*?)(?=\n  deploy:)/)?.[1];
assert.ok(artifactBlock, "Pages artifact upload configuration must exist");
assert.match(workflow, /rsync -a[^\n]*--exclude='\/data\/market-data\/\*\*'[^\n]*\.\/ site-artifact\//,
  "the public site staging copy must exclude the complete market-data storage tree");
assert.match(artifactBlock, /path:\s*site-artifact\s*(?:\n|$)/,
  "Pages must upload only the staged public-site directory");
const marketDataPath = new URL("../site-artifact/data/market-data/", import.meta.url);
async function filesBelow(path) {
  let entries;
  try { entries = await readdir(path, { withFileTypes: true }); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
  const nested = await Promise.all(entries.map(entry => entry.isDirectory()
    ? filesBelow(new URL(entry.name + "/", path))
    : [entry.name]));
  return nested.flat();
}
assert.deepEqual(await filesBelow(marketDataPath), [],
  "the staged public site must contain no files from the restricted market-data store");
assert.match(workflow, /group: \$\{\{ github\.event_name == 'pull_request' && format\('pages-pr-\{0\}', github\.event\.pull_request\.number\) \|\| 'pages' \}\}/,
  "pull-request validation must use a separate concurrency group from production deployments");
assert.match(workflow, /if: github\.event_name != 'pull_request'/,
  "pull-request validation must never deploy Pages");
console.log(JSON.stringify({status:"pass",restrictedPathExcluded:"data/market-data/**",pullRequestDeploy:"disabled"}));
