import assert from "node:assert/strict";
import {mkdtemp, mkdir, writeFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import {validateCaptureManifest, verifyCaptureHash, resolveSafeEvidencePath} from "./validate-public-source-capture.mjs";

const root=await mkdtemp(path.join(tmpdir(),"egx-source-capture-"));
const outside=await mkdtemp(path.join(tmpdir(),"egx-source-outside-"));
try {
  await mkdir(path.join(root,"raw"));
  const bytes=Buffer.from("synthetic fixture only; not EGX data");
  await writeFile(path.join(root,"raw","fixture.txt"),bytes);
  const sha256=createHash("sha256").update(bytes).digest("hex");
  const registry={sources:[{id:"egx_official",class:"official_primary",domains:["beta.egx.com.eg"],url:"https://beta.egx.com.eg/ar"}]};
  const permissionRegistry={schemaVersion:"1.0.0",uses:["collect","store","process","display","redistribute"],defaultDecision:"denied",sources:[{id:"egx_official",name:"Egyptian Exchange",class:"official_primary",reason:"Synthetic test approval covers only storage and processing for this test fixture.",approval:{evidenceUrl:"https://example.com/permission-letter",evidenceDocumentPath:"evidence/permission-letter.txt",evidenceSha256:"a".repeat(64),reviewer:"test reviewer",reviewedAt:"2026-12-29",scope:"synthetic test fixture only",uses:["store","process"]},uses:{collect:"denied",store:"approved",process:"approved",display:"denied",redistribute:"denied"}}]};
  const base={schemaVersion:1,captures:[{
    sourceId:"egx_official",sourceUrl:"https://beta.egx.com.eg/ar/disclosure",accessMode:"manual_document_download",
    retrievedAt:"2026-12-29T18:00:00Z",publishedAt:"2026-12-29T17:00:00Z",relativePath:"raw/fixture.txt",sha256,
    sourceDocumentId:"fixture-001",publisher:"Synthetic EGX fixture",
    rights:{publicAccessObserved:true,storageAuthorized:true,automatedCollectionAuthorized:false,displayAuthorized:false,redistributionAuthorized:false}
  }]};
  assert.deepEqual(validateCaptureManifest(base,registry,root,permissionRegistry),{status:"validated",admitted:1,rejected:0,errors:[]});
  const noStorage=structuredClone(base); noStorage.captures[0].rights.storageAuthorized=false;
  assert.ok(validateCaptureManifest(noStorage,registry,root,permissionRegistry).errors.includes("captures[0]:storage_not_authorized"));
  const wrongHost=structuredClone(base); wrongHost.captures[0].sourceUrl="https://example.com/forged";
  assert.ok(validateCaptureManifest(wrongHost,registry,root,permissionRegistry).errors.includes("captures[0]:source_host_not_allowlisted"));
  const traversal=structuredClone(base); traversal.captures[0].relativePath="../outside.txt";
  assert.ok(validateCaptureManifest(traversal,registry,root,permissionRegistry).errors.includes("captures[0]:path_traversal"));
  const automation=structuredClone(base); automation.captures[0].rights.automatedCollectionAuthorized=true;
  assert.ok(validateCaptureManifest(automation,registry,root,permissionRegistry).errors.includes("captures[0]:automation_must_remain_disabled"));
  assert.equal(await resolveSafeEvidencePath(root,"raw/fixture.txt"),path.join(root,"raw","fixture.txt"));
  await writeFile(path.join(outside,"outside.txt"),"outside");
  await (await import("node:fs/promises")).symlink(path.join(outside,"outside.txt"),path.join(root,"raw","escape.txt"));
  await assert.rejects(resolveSafeEvidencePath(root,"raw/escape.txt"),/path_traversal/);
  const badHash=structuredClone(base); badHash.captures[0].sha256="0".repeat(64);
  assert.equal(verifyCaptureHash(badHash.captures[0].sha256,bytes),false);
  assert.equal(verifyCaptureHash(sha256,bytes),true);
  assert.deepEqual(validateCaptureManifest({schemaVersion:1,captures:[null]},registry,root,permissionRegistry).errors,["captures[0]:invalid_capture_schema"]);
  const noPermission=structuredClone(permissionRegistry); noPermission.sources[0].uses.store="denied"; noPermission.sources[0].approval.uses=["process"];
  const rightsBypass=validateCaptureManifest(base,registry,root,noPermission);
  assert.equal(rightsBypass.status,"blocked");
  assert.ok(rightsBypass.errors.some(error=>error.includes("permission_store_denied")));
  assert.ok(validateCaptureManifest(base,registry,root,{schemaVersion:"bad"}).errors.includes("invalid_source_permissions_registry"));
  assert.deepEqual(validateCaptureManifest({schemaVersion:1,captures:[base.captures[0]]},{},root,permissionRegistry),{
    status:"blocked",admitted:0,rejected:1,errors:["invalid_source_registry_schema"]
  });
  assert.deepEqual(validateCaptureManifest({schemaVersion:2,captures:[base.captures[0]]},registry,root,permissionRegistry),{
    status:"blocked",admitted:0,rejected:1,errors:["invalid_manifest_schema"]
  });
  console.log("Public source capture gate PASS: primary-source allowlist, manual-only access, explicit rights, safe paths, malformed-manifest rejection and synthetic fixtures.");
} finally { await rm(root,{recursive:true,force:true}); await rm(outside,{recursive:true,force:true}); }
