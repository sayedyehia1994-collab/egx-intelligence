import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflow = await readFile(new URL("../.github/workflows/pages.yml", import.meta.url), "utf8");
const artifactBlock = workflow.match(/uses: actions\/upload-pages-artifact@v3[\s\S]*?with:\n([\s\S]*?)(?=\n  deploy:)/)?.[1];
assert.ok(artifactBlock, "Pages artifact upload configuration must exist");
assert.match(artifactBlock, /path:\s*\|\s*\n\s+\.\s*\n\s+!\.\/data\/market-data\/\*\*\s*(?:\n|$)/,
  "the complete market-data storage tree must be excluded from the public Pages artifact");
assert.doesNotMatch(artifactBlock, /path:\s*\.\s*(?:\n|$)/,
  "a plain whole-repository artifact path would publish restricted files");
assert.match(workflow, /if: github\.event_name != 'pull_request'/,
  "pull-request validation must never deploy Pages");
console.log(JSON.stringify({status:"pass",restrictedPathExcluded:"data/market-data/**",pullRequestDeploy:"disabled"}));
