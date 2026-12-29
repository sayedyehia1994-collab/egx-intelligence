import assert from "node:assert/strict";
import {mkdtemp, mkdir, writeFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import {validateCaptureManifest} from "./validate-public-source-capture.mjs";

const root=await mkdtemp(path.join(tmpdir(),"egx-source-capture-"));
try {
  await mkdir(path.join(root,"raw"));
  const bytes=Buffer.from("synthetic fixture only; not EGX data");
  await writeFile(path.join(root,"raw","fixture.txt"),bytes);
  const sha256=createHash("sha256").update(bytes).digest("hex");
  const registry={sources:[{id:"egx_official",class:"official_primary",domains:["beta.egx.com.eg"],url:"https://beta.egx.com.eg/ar"}]};
  const base={schemaVersion:1,captures:[{
    sourceId:"egx_official",sourceUrl:"https://beta.egx.com.eg/ar/disclosure",accessMode:"manual_document_download",
    retrievedAt:"2026-12-29T18:00:00Z",publishedAt:"2026-12-29T17:00:00Z",relativePath:"raw/fixture.txt",sha256,
    sourceDocumentId:"fixture-001",publisher:"Synthetic EGX fixture",
    rights:{publicAccessObserved:true,storageAuthorized:true,automatedCollectionAuthorized:false,displayAuthorized:false,redistributionAuthorized:false}
  }]};
  assert.deepEqual(validateCaptureManifest(base,registry,root),{status:"validated",admitted:1,rejected:0,errors:[]});
  const noStorage=structuredClone(base); noStorage.captures[0].rights.storageAuthorized=false;
  assert.ok(validateCaptureManifest(noStorage,registry,root).errors.includes("captures[0]:storage_not_authorized"));
  const wrongHost=structuredClone(base); wrongHost.captures[0].sourceUrl="https://example.com/forged";
  assert.ok(validateCaptureManifest(wrongHost,registry,root).errors.includes("captures[0]:source_host_not_allowlisted"));
  const traversal=structuredClone(base); traversal.captures[0].relativePath="../outside.txt";
  assert.ok(validateCaptureManifest(traversal,registry,root).errors.includes("captures[0]:path_traversal"));
  const automation=structuredClone(base); automation.captures[0].rights.automatedCollectionAuthorized=true;
  assert.ok(validateCaptureManifest(automation,registry,root).errors.includes("captures[0]:automation_must_remain_disabled"));
  const badHash=structuredClone(base); badHash.captures[0].sha256="0".repeat(64);
  assert.ok(validateCaptureManifest(badHash,registry,root).status==="validated"); // byte hash is checked by the CLI runner, not the pure manifest contract
  console.log("Public source capture gate PASS: primary-source allowlist, manual-only access, explicit rights, safe paths and synthetic fixtures.");
} finally { await rm(root,{recursive:true,force:true}); }
