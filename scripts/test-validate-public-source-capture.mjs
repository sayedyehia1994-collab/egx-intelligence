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
  assert.equal(await resolveSafeEvidencePath(root,"raw/fixture.txt"),path.join(root,"raw","fixture.txt"));
  await writeFile(path.join(outside,"outside.txt"),"outside");
  await (await import("node:fs/promises")).symlink(path.join(outside,"outside.txt"),path.join(root,"raw","escape.txt"));
  await assert.rejects(resolveSafeEvidencePath(root,"raw/escape.txt"),/path_traversal/);
  const badHash=structuredClone(base); badHash.captures[0].sha256="0".repeat(64);
  assert.equal(verifyCaptureHash(badHash.captures[0].sha256,bytes),false);
  assert.equal(verifyCaptureHash(sha256,bytes),true);
  assert.deepEqual(validateCaptureManifest({schemaVersion:1,captures:[null]},registry,root).errors,["captures[0]:invalid_capture_schema"]);
  assert.deepEqual(validateCaptureManifest({schemaVersion:1,captures:[base.captures[0]]},{},root),{
    status:"blocked",admitted:0,rejected:1,errors:["invalid_source_registry_schema"]
  });
  assert.deepEqual(validateCaptureManifest({schemaVersion:1,captures:[base.captures[0]]},{sources:[null]},root),{
    status:"blocked",admitted:0,rejected:1,errors:["invalid_source_registry_schema"]
  });
  assert.deepEqual(validateCaptureManifest({schemaVersion:1,captures:[base.captures[0]]},{sources:[registry.sources[0],{...registry.sources[0]}]},root),{
    status:"blocked",admitted:0,rejected:1,errors:["duplicate_source_registry_id"]
  });
  assert.deepEqual(validateCaptureManifest({schemaVersion:2,captures:[base.captures[0]]},registry,root),{
    status:"blocked",admitted:0,rejected:1,errors:["invalid_manifest_schema"]
  });
  for (const invalidTimestamp of [
    "2026-02-31T17:00:00Z",
    "2026-12-29T24:00:00Z",
    "2026-12-29T17:60:00Z",
    "2026-12-29T17:00:60Z",
    "2026-12-29T17:00:00+14:01",
    "2026-12-29"
  ]) {
    const invalidRetrieved = structuredClone(base);
    invalidRetrieved.captures[0].retrievedAt = invalidTimestamp;
    assert.ok(validateCaptureManifest(invalidRetrieved, registry, root).errors.includes("captures[0]:invalid_retrieval_timestamp"),
      "Invalid retrieval timestamps must be rejected: " + invalidTimestamp);
    const invalidPublished = structuredClone(base);
    invalidPublished.captures[0].publishedAt = invalidTimestamp;
    assert.ok(validateCaptureManifest(invalidPublished, registry, root).errors.includes("captures[0]:invalid_publication_timestamp"),
      "Invalid publication timestamps must be rejected: " + invalidTimestamp);
  }
  const futurePublication = structuredClone(base);
  futurePublication.captures[0].publishedAt = "2026-12-29T19:00:00Z";
  assert.ok(validateCaptureManifest(futurePublication, registry, root).errors.includes("captures[0]:publication_after_retrieval"),
    "A document cannot be published after the recorded retrieval time.");
  console.log("Public source capture gate PASS: primary-source allowlist, manual-only access, explicit rights, safe paths, malformed-manifest rejection and synthetic fixtures.");
} finally { await rm(root,{recursive:true,force:true}); await rm(outside,{recursive:true,force:true}); }
