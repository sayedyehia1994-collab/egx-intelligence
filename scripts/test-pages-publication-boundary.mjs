import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
const artifactBlock = workflow.match(/uses: actions\/upload-pages-artifact@v3[\s\S]*?with:\n([\s\S]*?)(?=\n  deploy:)/)?.[1];
assert.ok(artifactBlock, "Pages artifact upload configuration must exist");
assert.match(workflow, /rsync -a[^\n]*--exclude='\/data\/market-data\/\*\*'[^\n]*\.\/ site-artifact\//,
  "the public site staging copy must exclude the complete market-data storage tree");
assert.match(artifactBlock, /path:\s*site-artifact\s*(?:\n|$)/,
  "Pages must upload only the staged public-site directory");
assert.match(workflow, /if: github\.event_name != 'pull_request'/,
  "pull-request validation must never deploy Pages");
console.log(JSON.stringify({status:"pass",restrictedPathExcluded:"data/market-data/**",pullRequestDeploy:"disabled"}));
