#!/usr/bin/env node
import { readFile } from "node:fs/promises";

const ADMISSION_STATES = new Set([
  "candidate", "sample_received", "research_qualified",
  "production_licensed", "rejected_or_limited"
]);

export function validateSourceRegistry(registry) {
  const errors = [];
  if (!registry || typeof registry !== "object" || Array.isArray(registry)) {
    return { ok: false, errors: ["registry must be an object"], summary: null };
  }
  if (registry.schema_version !== 1) errors.push("schema_version must equal 1");
  if (!Array.isArray(registry.sources) || registry.sources.length === 0) {
    errors.push("sources must be a non-empty array");
  }

  const policy = registry.default_policy;
  if (!policy || typeof policy !== "object") {
    errors.push("default_policy must be an object");
  } else {
    for (const key of ["production_approved", "allow_automated_ingestion", "allow_public_redistribution", "allow_price_adjustment"]) {
      if (policy[key] !== false) errors.push("default_policy." + key + " must fail closed to false");
    }
    for (const key of ["require_written_license", "require_raw_payload_provenance"]) {
      if (policy[key] !== true) errors.push("default_policy." + key + " must be true");
    }
  }

  const free = registry.free_only_policy;
  if (!free || free.no_paid_calls !== true ||
      free.no_automated_ingestion_without_explicit_data_rights !== true ||
      !/\\bEGP\\s+0(?:\\s|$|[;,])/.test(free.user_budget || "")) {
    errors.push("free_only_policy must enforce EGP 0, no paid calls and explicit data rights");
  }

  const seen = new Set();
  const sources = Array.isArray(registry.sources) ? registry.sources : [];
  for (const source of sources) {
    if (!source || typeof source !== "object") {
      errors.push("source entry must be an object");
      continue;
    }
    const id = source.source_id;
    if (typeof id !== "string" || !id.trim()) {
      errors.push("source is missing source_id");
    } else if (seen.has(id)) {
      errors.push("duplicate source_id " + id);
    } else seen.add(id);

    if (typeof source.name !== "string" || !source.name.trim()) errors.push((id || "source") + ": missing name");
    if (!Array.isArray(source.evidence_urls) || source.evidence_urls.length === 0) {
      errors.push((id || "source") + ": evidence_urls must be a non-empty array");
    } else {
      for (const url of source.evidence_urls) {
        try {
          if (new URL(url).protocol !== "https:") errors.push((id || "source") + ": evidence URL must use HTTPS");
        } catch {
          errors.push((id || "source") + ": invalid evidence URL");
        }
      }
    }
    if (typeof source.license_status !== "string" || !source.license_status.trim()) {
      errors.push((id || "source") + ": license_status is required");
    }
    if (source.qualification_status && !ADMISSION_STATES.has(source.qualification_status) &&
        !["candidate_primary_evidence", "candidate_primary_macro", "candidate_secondary",
          "quarantined_not_approved", "rejected_for_automated_platform_ingestion",
          "excluded_from_production_ingestion", "excluded_from_platform_ingestion", "research_only_unverified",
          "not_evaluated_no_account_created"].includes(source.qualification_status)) {
      errors.push((id || "source") + ": unknown qualification_status " + source.qualification_status);
    }

    for (const key of ["production_approved", "allow_automated_ingestion", "allow_redistribution"]) {
      if (source[key] !== undefined && typeof source[key] !== "boolean") {
        errors.push((id || "source") + ": " + key + " must be a boolean when present");
      }
    }

    if (source.production_approved === true) {
      if (source.qualification_status !== "production_licensed") errors.push((id || "source") + ": production approval requires production_licensed status");
      if (source.license_status !== "approved_for_display") errors.push((id || "source") + ": production approval requires approved_for_display license");
      if (source.explicit_data_rights_verified !== true) errors.push((id || "source") + ": production approval requires explicit_data_rights_verified");
    }
    if (source.allow_automated_ingestion === true &&
        (source.production_approved !== true || source.explicit_data_rights_verified !== true)) {
      errors.push((id || "source") + ": automated ingestion requires production approval and explicit data rights");
    }
    if (source.allow_redistribution === true &&
        (source.production_approved !== true || source.explicit_redistribution_rights_verified !== true)) {
      errors.push((id || "source") + ": redistribution requires explicit redistribution rights and production approval");
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    summary: {
      sources: sources.length,
      uniqueSourceIds: seen.size,
      productionApproved: sources.filter(s => s?.production_approved === true).length,
      automatedIngestionEnabled: sources.filter(s => s?.allow_automated_ingestion === true).length,
      redistributionEnabled: sources.filter(s => s?.allow_redistribution === true).length
    }
  };
}

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node scripts/validate-data-source-registry.mjs <registry.json>");
    process.exitCode = 2;
    return;
  }
  const registry = JSON.parse(await readFile(file, "utf8"));
  const result = validateSourceRegistry(registry);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
