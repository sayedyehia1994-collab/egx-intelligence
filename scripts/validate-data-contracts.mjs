#!/usr/bin/env node
/**
 * Contract validator for the version 1 data contracts.
 *
 * The schemas in contracts/v1 are the single source of truth: this file does not
 * restate them. It implements the subset of JSON Schema the contracts use, plus
 * the two project keywords that encode rules a plain schema cannot express:
 *
 *   x-invariants  named cross-field rules (missing is not zero, a high is not below
 *                 its low, an applied adjustment needs evidence, and so on)
 *   x-uniqueBy    the fields that must be unique across a batch
 *
 * Every record must name a registered source. With --strict-permissions a record
 * that claims a use must also hold that permission in source-permissions.json.
 */
import { readFile, readdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { loadRegistry, decide } from "./source-permission-gate.mjs";

export const CONTRACT_DIR = new URL("../contracts/v1/", import.meta.url);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const PRICE_FIELDS = ["open", "high", "low", "close", "volume", "turnover"];

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
}

function matchesType(value, expected) {
  const actual = typeOf(value);
  if (expected === "number") return actual === "number" || actual === "integer";
  return actual === expected;
}

function checkFormat(value, format) {
  if (format === "date") return DATE.test(value);
  if (format === "date-time") return DATE_TIME.test(value);
  return true;
}

function validateNode(schema, value, path, errors) {
  if (schema.const !== undefined) {
    if (value !== schema.const) errors.push(path + ": expected " + JSON.stringify(schema.const) + ", got " + JSON.stringify(value));
    return;
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(path + ": must be one of " + schema.enum.join(", ") + " (got " + JSON.stringify(value) + ")");
    return;
  }
  if (schema.type) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!allowed.some(type => matchesType(value, type))) {
      errors.push(path + ": expected type " + allowed.join(" or ") + ", got " + typeOf(value));
      return;
    }
  }
  if (value === null) return;

  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(path + ": shorter than " + schema.minLength + " characters");
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(path + ": does not match " + schema.pattern);
    if (schema.format && !checkFormat(value, schema.format)) errors.push(path + ": is not a valid " + schema.format);
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(path + ": below the minimum " + schema.minimum);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(path + ": above the maximum " + schema.maximum);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) errors.push(path + ": must be greater than " + schema.exclusiveMinimum);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(path + ": needs at least " + schema.minItems + " items");
    if (schema.uniqueItems && new Set(value.map(item => JSON.stringify(item))).size !== value.length) errors.push(path + ": contains duplicate items");
    if (schema.items) value.forEach((item, index) => validateNode(schema.items, item, path + "[" + index + "]", errors));
  }
  if (typeOf(value) === "object") {
    const properties = schema.properties || {};
    for (const key of schema.required || []) {
      if (!(key in value)) errors.push(path + ": missing required field " + key);
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!(key in properties)) errors.push(path + ": unexpected field " + key);
      }
    }
    for (const [key, subSchema] of Object.entries(properties)) {
      if (key in value) validateNode(subSchema, value[key], path + "." + key, errors);
    }
    if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
      for (const key of Object.keys(value)) {
        if (!(key in properties)) validateNode(schema.additionalProperties, value[key], path + "." + key, errors);
      }
    }
  }
}

const INVARIANTS = {
  // A field listed as missing must be null, and a null price field must be listed
  // as missing. Zero is a measurement, so it may never be filed under missing.
  missingFieldsAreNull(record, path, errors) {
    const missing = Array.isArray(record.missing) ? record.missing : [];
    for (const field of missing) {
      if (record[field] === 0) errors.push(path + "." + field + ": zero is a value, not a missing field");
      else if (record[field] !== null) errors.push(path + "." + field + ": is listed in missing but carries a value");
    }
    for (const field of PRICE_FIELDS) {
      if (record[field] === null && !missing.includes(field)) errors.push(path + "." + field + ": is null but is not listed in missing");
    }
  },
  zeroIsNotMissing(record, path, errors) {
    const missing = Array.isArray(record.missing) ? record.missing : [];
    for (const field of PRICE_FIELDS) {
      if (record[field] === 0 && missing.includes(field)) errors.push(path + "." + field + ": zero volume or price is a value, not absence");
    }
  },
  highNotBelowLow(record, path, errors) {
    if (typeof record.high === "number" && typeof record.low === "number" && record.high < record.low) {
      errors.push(path + ": high " + record.high + " is below low " + record.low);
    }
  },
  closeWithinRange(record, path, errors) {
    if (typeof record.close !== "number") return;
    if (typeof record.high === "number" && record.close > record.high) errors.push(path + ": close is above the high");
    if (typeof record.low === "number" && record.close < record.low) errors.push(path + ": close is below the low");
  },
  verifiedIdentityRequiresEvidence(record, path, errors) {
    if (record.identityStatus !== "verified_official_directory") return;
    if (!record.canonicalInstrumentId) errors.push(path + ": a verified identity needs canonicalInstrumentId");
    if (!record.evidence) errors.push(path + ": a verified identity needs evidence");
  },
  delistedRequiresEffectiveTo(record, path, errors) {
    if (record.listingStatus === "delisted" && !record.effectiveTo) errors.push(path + ": a delisted instrument needs effectiveTo");
  },
  appliedAdjustmentRequiresEvidence(record, path, errors) {
    if (record.adjustmentStatus === "adjustment_applied" && !record.evidence) errors.push(path + ": an applied adjustment needs evidence");
  },
  appliedAdjustmentRequiresEffectiveSession(record, path, errors) {
    if (record.adjustmentStatus === "adjustment_applied" && !record.effectiveSession) errors.push(path + ": an applied adjustment needs effectiveSession");
  },
  captureRequiresPermissionUse(record, path, errors) {
    if (!record.permissionUse) errors.push(path + ": a capture record must name the permission use it relies on");
  },
  blockedNeedsReason(record, path, errors) {
    if (record.status === "blocked" && (!Array.isArray(record.reasons) || record.reasons.length === 0)) errors.push(path + ": a blocked instrument needs at least one reason");
  },
  reviewNeedsReason(record, path, errors) {
    if (record.status === "review" && (!Array.isArray(record.reasons) || record.reasons.length === 0)) errors.push(path + ": a reviewed instrument needs at least one reason");
  },
  failedRunNeedsReason(record, path, errors) {
    if (record.status === "failed" && !record.failureReason) errors.push(path + ": a failed run needs failureReason");
  },
  skippedRunNeedsReason(record, path, errors) {
    if (typeof record.status === "string" && record.status.startsWith("skipped_") && !record.failureReason) errors.push(path + ": a skipped run needs failureReason");
  },
  successfulRunNeedsSession(record, path, errors) {
    if (record.status === "success" && !record.session) errors.push(path + ": a successful run must name the session it published");
  },
  blockedRefreshNeverInvokesAdapter(record, path, errors) {
    if (record.status === "blocked" && record.adapterInvoked !== false) errors.push(path + ": a blocked refresh must not invoke an adapter");
  },
  notConfiguredRefreshNeverInvokesAdapter(record, path, errors) {
    if (record.status === "not_configured" && record.adapterInvoked !== false) errors.push(path + ": an unconfigured refresh cannot invoke an adapter");
  },
  attemptedRefreshMustInvokeAdapter(record, path, errors) {
    if (["succeeded", "partial", "failed"].includes(record.status) && record.adapterInvoked !== true) {
      errors.push(path + ": an attempted refresh must record adapterInvoked=true");
    }
  },
  successfulRefreshNeedsBatch(record, path, errors) {
    if (record.status === "succeeded" && (!record.batchId || !Number.isSafeInteger(record.recordCount) || record.recordCount < 0)) errors.push(path + ": a succeeded refresh needs batchId and non-negative recordCount");
  },
  failedRefreshNeedsReason(record, path, errors) {
    if (record.status === "failed" && !record.failureReason) errors.push(path + ": a failed refresh needs failureReason");
  },
  refreshNeverImpliesAdmission(record, path, errors) {
    if (record.dataAdmission && (record.dataAdmission.status !== "not_evaluated" || record.dataAdmission.admitted !== false)) errors.push(path + ": refresh outcome must never imply data admission");
  },
  acceptedAdmissionNeedsAllChecks(record, path, errors) {
    if (record.status === "accepted" && record.checks && Object.values(record.checks).some(value => value !== "passed")) errors.push(path + ": accepted admission requires every gate, including coverage, to pass");
  },
  rejectedAdmissionNeedsReason(record, path, errors) {
    if (record.status === "rejected" && (!Array.isArray(record.reasons) || record.reasons.length === 0)) errors.push(path + ": rejected admission needs at least one reason");
  },
  notEvaluatedAdmissionCannotBeAdmitted(record, path, errors) {
    if (record.status === "not_evaluated" && record.admitted !== false) errors.push(path + ": not-evaluated admission cannot be admitted");
  },
  admissionScopeIsExplicit(record, path, errors) {
    if (!["bounded_internal_research", "production"].includes(record.scope)) errors.push(path + ": admission scope must be explicit");
  },
  admissionStatusMatchesDecision(record, path, errors) {
    if (record.status === "accepted" && record.admitted !== true) errors.push(path + ": accepted status requires admitted=true");
    if (record.status !== "accepted" && record.admitted !== false) errors.push(path + ": only accepted status may set admitted=true");
  }
};

export function validateRecord(schema, record, path = "record") {
  const errors = [];
  validateNode(schema, record, path, errors);
  // Do not execute cross-field invariants on values that already failed the object contract.
  // Malformed input must produce validation errors, never crash the validator.
  if (record !== null && typeof record === "object" && !Array.isArray(record)) {
    for (const name of schema["x-invariants"] || []) {
      const rule = INVARIANTS[name];
      if (!rule) errors.push(path + ": schema names an unknown invariant " + name);
      else rule(record, path, errors);
    }
  }
  return errors;
}

export function validateBatch(schema, records) {
  const errors = [];
  records.forEach((record, index) => {
    for (const message of validateRecord(schema, record, "record[" + index + "]")) errors.push(message);
  });
  const uniqueBy = schema["x-uniqueBy"];
  if (Array.isArray(uniqueBy) && uniqueBy.length) {
    const seen = new Map();
    records.forEach((record, index) => {
      const key = uniqueBy.map(field => record[field]).join("|");
      if (seen.has(key)) errors.push("record[" + index + "]: duplicates " + uniqueBy.join("+") + " of record[" + seen.get(key) + "] (" + key + ")");
      else seen.set(key, index);
    });
  }
  return errors;
}

export async function loadContracts(dir = CONTRACT_DIR) {
  const entries = await readdir(dir);
  const contracts = new Map();
  for (const entry of entries) {
    if (!entry.endsWith(".schema.json")) continue;
    const schema = JSON.parse(await readFile(new URL(entry, dir), "utf8"));
    if (!schema.title || !schema.type || !schema.properties) throw new Error("contract " + entry + " is missing title, type or properties");
    contracts.set(basename(entry, ".schema.json"), schema);
  }
  return contracts;
}

/** Every record must name a source that exists in the permission registry. */
export function validateProvenance(permissions, record, path = "record") {
  const errors = [];
  const sourceId = record && record.sourceId;
  if (!sourceId) errors.push(path + ": missing sourceId");
  else if (!(permissions.sources || []).some(source => source.id === sourceId)) {
    errors.push(path + ": sourceId " + sourceId + " is not registered in source-permissions.json");
  }
  return errors;
}

/** With permissions enforced, a record may only claim a use the source holds. */
export function validatePermissionUse(permissions, record, path = "record") {
  if (!record || !record.permissionUse) return [];
  const result = decide(permissions, record.sourceId, record.permissionUse);
  if (result.allowed) return [];
  return [path + ": source " + record.sourceId + " may not " + record.permissionUse + " (" + result.code + ")"];
}

async function main(argv) {
  const args = new Map();
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith("--")) continue;
    const key = argv[i].slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args.set(key, next);
      i += 1;
    } else {
      args.set(key, "true");
    }
  }
  const contracts = await loadContracts();
  if (args.has("list")) {
    process.stdout.write(JSON.stringify({ contracts: [...contracts.keys()].sort() }, null, 2) + "\n");
    return 0;
  }
  const permissions = await loadRegistry();
  const strict = args.has("strict-permissions");

  if (args.has("examples")) {
    const dir = new URL("examples/", CONTRACT_DIR);
    const files = (await readdir(dir)).filter(name => name.endsWith(".json"));
    const report = { checked: 0, failures: [] };
    for (const file of files) {
      const entity = file.replace(/\.example\.json$/, "");
      const schema = contracts.get(entity);
      if (!schema) {
        report.failures.push({ file, errors: ["no contract named " + entity] });
        continue;
      }
      const record = JSON.parse(await readFile(new URL(file, dir), "utf8"));
      const errors = [
        ...validateRecord(schema, record),
        ...validateProvenance(permissions, record),
        ...(strict ? validatePermissionUse(permissions, record) : [])
      ];
      report.checked += 1;
      if (errors.length) report.failures.push({ file, errors });
    }
    report.status = report.failures.length ? "fail" : "pass";
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    return report.failures.length ? 1 : 0;
  }

  const entity = args.get("entity");
  const file = args.get("file");
  if (!entity || !file) {
    process.stderr.write("usage: validate-data-contracts.mjs --list | --examples [--strict-permissions] | --entity <name> --file <path>\n");
    return 2;
  }
  const schema = contracts.get(entity);
  if (!schema) {
    process.stderr.write("unknown contract: " + entity + " (known: " + [...contracts.keys()].sort().join(", ") + ")\n");
    return 2;
  }
  const parsed = JSON.parse(await readFile(file, "utf8"));
  const errors = [
    ...validateRecord(schema, parsed),
    ...validateProvenance(permissions, parsed),
    ...(strict ? validatePermissionUse(permissions, parsed) : [])
  ];
  process.stdout.write(JSON.stringify({ entity, file, status: errors.length ? "fail" : "pass", errors }, null, 2) + "\n");
  return errors.length ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }).catch(error => {
    process.stderr.write(JSON.stringify({ status: "error", message: error.message }) + "\n");
    process.exitCode = 1;
  });
}
