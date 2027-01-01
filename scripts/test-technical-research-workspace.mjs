import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const root=new URL("../",import.meta.url);
const [index,app,pagesWorkflow]=await Promise.all([
 readFile(new URL("index.html",root),"utf8"),
 readFile(new URL("assets/app.js",root),"utf8"),
 readFile(new URL(".github/workflows/pages.yml",root),"utf8")
]);

// The technical research workspace remains in source for a later, separately
// authorized price-data workstream, but it is not a V1 non-price product route.
assert.ok(index.includes('data-page="technicalResearch"'),"navigation shell keeps the route");
assert.ok(app.includes("function technicalResearchPage()"),"legacy implementation may remain for future re-scope");
assert.ok(app.includes('technicalResearch:()=>priceScopeExcludedPage('),"V1 route must show an explicit out-of-scope state");
assert.ok(app.includes('technicalResearch:[]'),"technical research route must not declare a publishable dataset dependency");
assert.ok(!app.includes('technicalResearch:"data/reference/technical-research-status.json"'),"V1 application must not load the derived technical research report");
assert.ok(!app.includes('status:"data/legacy-snapshot"')&&!app.includes('market:"data/legacy-snapshot"'),"legacy price snapshot must not be loaded");
assert.ok(!app.includes('backtest:"data/backtest-results.json"'),"historical backtest dataset must not be loaded");
assert.ok(!pagesWorkflow.includes("repository: sayedyehia1994-collab/egx-screener-site"));
assert.ok(!pagesWorkflow.includes("build-market-data-quality.mjs"));
assert.ok(pagesWorkflow.includes("scripts/prepare-pages-publication.mjs"));
assert.ok(pagesWorkflow.includes("scripts/test-pages-publication-boundary.mjs"));
assert.ok(pagesWorkflow.includes("scripts/build-pages-artifact.mjs"));
assert.ok(pagesWorkflow.includes("scripts/test-build-pages-artifact.mjs"));
assert.ok(pagesWorkflow.indexOf("prepare-pages-publication.mjs")<pagesWorkflow.indexOf("actions/upload-pages-artifact@v3"));
assert.ok(pagesWorkflow.includes("path: pages-artifact"));
assert.ok(!pagesWorkflow.includes("path: .\\n"));
console.log("Technical research workspace scope boundary PASS: no price-derived datasets are loaded or rendered by V1 non-price.");
