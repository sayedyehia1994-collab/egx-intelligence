import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const app = await readFile(new URL("../assets/app.js", import.meta.url), "utf8");
const status = JSON.parse(await readFile(new URL("../data/reference/update-status.json", import.meta.url), "utf8"));
const permissions = JSON.parse(await readFile(new URL("../data/reference/source-permissions.json", import.meta.url), "utf8"));

// 1. The page is reachable from the menu and registered in the router.
assert.match(html, /data-page="dataCenter"/, "the menu must link to the data centre page");
assert.match(app, /dataCenter\s*}/, "the router must dispatch dataCenter");
assert.match(app, /dataCenter:"مركز البيانات"/, "the page needs a title");
assert.match(app, /function dataCenter\(\)/, "the page needs a render function");

// 2. It reads its numbers from files, not from the code.
assert.match(app, /sourcePermissions: "\.\/data\/reference\/source-permissions\.json"/, "the page must load the permission registry");
assert.match(app, /updateStatus: "\.\/data\/reference\/update-status\.json"/, "the page must load the update status file");
assert.match(app, /perm\.sources/, "the source list must come from the registry");
assert.match(app, /perm\.uses/, "the use list must come from the registry");
assert.match(app,/prov\.upstreamSources/,"the dataset ledger must expose recorded upstream provenance");
assert.match(app,/prov\.importedAt/,"the dataset ledger must expose the recorded import timestamp");
assert.match(app,/item\.sourceFileSha256/,"the dataset ledger must inspect loaded provenance for the source-file digest");
assert.match(app,/record\.status==="published"&&digests\.length/,"the ledger must not expose digests for withheld files");
assert.match(app,/بصمة SHA-256 الكاملة/,"the dataset table must label its complete file digest");
assert.doesNotMatch(app,/sourceFileSha256\.slice/,"the Data Center must not truncate the source-file digest");

const panelStart=app.indexOf("function datasetPanel(){");
const panelEnd=app.indexOf("\nfunction dataCenter(){",panelStart);
assert.ok(panelStart>=0&&panelEnd>panelStart,"dataset provenance panel must be defined before the Data Center page");
const panelSource=app.slice(panelStart,panelEnd);
const fullDigest="a".repeat(64);
const panelHtml=vm.runInNewContext(panelSource+"\ndatasetPanel()",{
 state:{data:{
  publicationStatus:{datasets:[{path:"data/financial-statements",status:"published",uses:["store","process","display"],declaredSources:["issuer_ir"],provenance:{upstreamSources:["issuer_ir"],originRepository:"issuer-site",importedAt:"2026-12-30T10:00:00Z"}}],withheld:[{path:"data/legacy-snapshot",status:"withheld",basis:"excluded_from_v1_nonprice_scope",reason:"excluded from V1",uses:["store","display"],declaredSources:["tradingview_market_data"],provenance:{upstreamSources:["tradingview_market_data"],originRepository:"legacy-repo",importedAt:"2026-12-29T00:00:00Z",sourceFileSha256:"b".repeat(64)}}]},
  auditedMetrics:{provenance:{upstreamSources:["issuer_ir"],originRepository:"issuer-site",importedAt:"2026-12-30T10:00:00Z",sourceFileSha256:fullDigest}}
 }},
 USE_AR:{store:"التخزين",process:"المعالجة",display:"العرض"},
 esc:value=>String(value??""),
 blockedRightsText:()=> "لا يوجد حق ناقص مسجل",
 section:(title,body)=>title+body,
 table:(headers,rows)=>headers.join("|")+rows.join("")
});
assert.ok(panelHtml.includes(fullDigest),"published dataset provenance must show the complete digest");
assert.ok(panelHtml.includes("issuer-site")&&panelHtml.includes("2026-12-30T10:00:00Z"));
assert.ok(panelHtml.includes("issuer_ir"));
assert.ok(panelHtml.includes("مستبعد من نطاق V1"));
assert.ok(panelHtml.includes("غير مسجل"),"withheld dataset files must not claim an available file digest");
assert.ok(!panelHtml.includes("b".repeat(64)),"a digest in withheld publication metadata must never be exposed as a loaded-file digest");


// 3. No source count, approval count or date is typed into the page.
const fnStart = app.indexOf("function dataCenter(){");
const fnEnd = app.indexOf("\nfunction render(){", fnStart);
const body = app.slice(fnStart, fnEnd);
for (const forbidden of [/\b11\b/, /\b2026-/, /معتمدين/, /مصدر معتمد/]) {
  assert.doesNotMatch(body, forbidden, "the page must not carry a hardcoded count or date: " + forbidden);
}

// 4. The update ledger records real per-source state, never a silent success.
assert.equal(status.status, "recorded", "the ledger is derived from the platform files");
assert.ok(typeof status.asOf === "string" && status.asOf.length >= 10, "the ledger carries its generation time");
assert.ok(Array.isArray(status.sources) && status.sources.length > permissions.sources.length,
  "the ledger covers the published archive and every registered source");
for (const source of status.sources) {
  assert.ok(typeof source.status === "string" && source.status.length > 3, source.id + " needs an explicit status");
  if (source.kind === "upstream_source") {
    assert.ok(typeof source.failureReason === "string" && source.failureReason.length > 3,
      source.id + " must name the missing right that keeps it closed");
  }
}
const archiveRow = status.sources.find(source => source.id === "owner_published_archive");
assert.ok(archiveRow, "the published archive needs its own ledger row");
assert.ok(archiveRow.lastSession && Number.isFinite(archiveRow.lagDays), "the archive row carries its session and lag in days");
assert.ok(typeof status.note === "string" && status.note.length > 10, "the ledger explains what it does not know");

// 5. The page and the registry agree on the five uses.
assert.deepEqual(permissions.uses, ["collect", "store", "process", "display", "redistribute"]);
assert.ok(permissions.sources.length > 0, "the registry must list sources");

// 6. Every source the page will render carries a decision for every use.
for (const source of permissions.sources) {
  for (const use of permissions.uses) {
    assert.ok(["approved", "denied", "prohibited"].includes(source.uses[use]), source.id + " needs a decision for " + use);
  }
}

console.log(JSON.stringify({ status: "pass", sources: permissions.sources.length, uses: permissions.uses.length, updateStatus: status.status }));
