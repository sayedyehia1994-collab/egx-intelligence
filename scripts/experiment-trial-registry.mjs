import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const GENESIS = "GENESIS";
const HEX_40 = /^[a-f0-9]{40}$/i;
const HEX_64 = /^[a-f0-9]{64}$/i;
const ID = /^[A-Z0-9][A-Z0-9._-]{2,63}$/;

export function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonicalize(value[key])]));
  }
  return value;
}

export function sha256(value) {
  const source = typeof value === "string" ? value : JSON.stringify(canonicalize(value));
  return createHash("sha256").update(source).digest("hex");
}

function date(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}
function instant(value) {
  return typeof value === "string" && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && !Number.isNaN(Date.parse(value));
}
function addError(errors, message) { errors.push(message); }

function validateRegistration(payload, policy, errors) {
  if (!payload || typeof payload !== "object") { addError(errors, "trial_registered payload must be an object"); return; }
  if (!ID.test(payload.trialId ?? "")) addError(errors, "trialId must be a stable uppercase identifier");
  if (!ID.test(payload.familyId ?? "")) addError(errors, "familyId must be a stable uppercase identifier");
  if (typeof payload.hypothesis !== "string" || payload.hypothesis.trim().length < 12) addError(errors, "hypothesis must be a falsifiable description of at least 12 characters");
  if (typeof payload.strategyId !== "string" || !payload.strategyId.trim()) addError(errors, "strategyId is required");
  if (!HEX_40.test(payload.codeCommit ?? "")) addError(errors, "codeCommit must be a 40-character commit SHA");
  if (!HEX_64.test(payload.dataSnapshotSha256 ?? "")) addError(errors, "dataSnapshotSha256 must be a SHA-256 digest");
  if (!HEX_64.test(payload.universeDefinitionSha256 ?? "")) addError(errors, "universeDefinitionSha256 must be a SHA-256 digest");
  if (!Array.isArray(payload.featureSet) || payload.featureSet.length === 0 || payload.featureSet.some(x => typeof x !== "string" || !x.trim())) addError(errors, "featureSet must be a non-empty list of named features");
  if (!payload.protocol || typeof payload.protocol !== "object" || Array.isArray(payload.protocol)) {
    addError(errors, "protocol must be a structured object");
    return;
  }
  if (payload.protocolHash !== sha256(payload.protocol)) addError(errors, "protocolHash does not match the canonical protocol");
  const p = payload.protocol;
  const d = p.development, v = p.validation, h = p.holdout;
  if (![d?.startDate, d?.endDate, v?.startDate, v?.endDate, h?.startDate, h?.endDate].every(date)) {
    addError(errors, "development, validation and holdout must each have valid startDate/endDate values");
  } else {
    if (!(d.startDate <= d.endDate && d.endDate < v.startDate && v.startDate <= v.endDate && v.endDate < h.startDate && h.startDate <= h.endDate)) {
      addError(errors, "development, validation and holdout periods must be strictly chronological and non-overlapping");
    }
    if (h.startDate <= (policy?.previouslyViewedThrough ?? "2026-12-27")) {
      addError(errors, "holdout period overlaps previously viewed data and cannot be registered as untouched");
    }
  }
  if (h?.status !== "not_accessed") addError(errors, "holdout status must be not_accessed at registration");
  if (p.longOnly !== true || policy?.longOnlyRequired !== true) addError(errors, "only long-only research trials may be registered");
  if (p.leverage !== false || policy?.leverageAllowed !== false) addError(errors, "leveraged trials are prohibited");
  if (p.automaticExecution !== false || policy?.automaticExecutionAllowed !== false) addError(errors, "automatic execution is prohibited");
  if (typeof p.primaryMetric !== "string" || !p.primaryMetric.trim()) addError(errors, "protocol.primaryMetric is required");
  if (!Number.isFinite(p.costBpsPerSide) || p.costBpsPerSide < 0) addError(errors, "protocol.costBpsPerSide must be a finite non-negative number");
}

export function auditRegistryAppendOnly(baseRegistry, proposedRegistry) {
  const errors = [];
  const baseEvents = Array.isArray(baseRegistry?.events) ? baseRegistry.events : [];
  const proposedEvents = Array.isArray(proposedRegistry?.events) ? proposedRegistry.events : [];
  if (baseRegistry?.registryId && baseRegistry.registryId !== proposedRegistry?.registryId) {
    errors.push("registryId cannot change across revisions");
  }
  if (baseRegistry?.schemaVersion !== undefined && baseRegistry.schemaVersion !== proposedRegistry?.schemaVersion) {
    errors.push("schemaVersion cannot change across revisions");
  }
  if (baseRegistry?.policy && (!proposedRegistry?.policy || sha256(baseRegistry.policy) !== sha256(proposedRegistry.policy))) {
    errors.push("registry policy cannot change across revisions");
  }
  if (proposedEvents.length < baseEvents.length) {
    errors.push("proposed registry removes previously committed events");
  }
  for (let index = 0; index < Math.min(baseEvents.length, proposedEvents.length); index += 1) {
    const baseEvent = baseEvents[index];
    const proposedEvent = proposedEvents[index];
    if (!baseEvent || typeof baseEvent !== "object" || !proposedEvent || typeof proposedEvent !== "object") {
      errors.push(`proposed registry contains a missing or malformed committed event at position ${index + 1}`);
      break;
    }
    if (sha256(baseEvent) !== sha256(proposedEvent)) {
      errors.push(`proposed registry changes or reorders committed event ${index + 1}`);
      break;
    }
  }
  return { valid: errors.length === 0, baseEventCount: baseEvents.length, proposedEventCount: proposedEvents.length, errors };
}

export function auditExperimentRegistry(registry) {
  const errors = [];
  if (!registry || registry.schemaVersion !== 1) addError(errors, "unsupported registry schemaVersion");
  if (registry?.registryId !== "egx-intelligence-prospective-experiment-trials") addError(errors, "unexpected registryId");
  if (!Array.isArray(registry?.events)) addError(errors, "registry.events must be an array");
  const policy = registry?.policy ?? {};
  if (policy.captureMode !== "prospective_only") addError(errors, "registry captureMode must be prospective_only");
  if (policy.holdoutMustBeUntouched !== true) addError(errors, "policy must require untouched holdout data");
  if (!date(policy.activationDate)) addError(errors, "policy.activationDate must be a valid calendar date");

  const trials = new Map();
  const results = new Map();
  const invalidated = new Set();
  let previousHash = GENESIS;
  let previousOccurredAt = null;
  const consumedHoldoutWindows = [];
  let holdoutAccessEvents = 0;
  const events = Array.isArray(registry?.events) ? registry.events : [];

  events.forEach((event, index) => {
    const sequence = index + 1;
    if (event?.sequence !== sequence) addError(errors, `event ${sequence} has an invalid sequence number`);
    if (event?.previousHash !== previousHash) addError(errors, `event ${sequence} breaks the previousHash chain`);
    if (!instant(event?.occurredAt)) addError(errors, `event ${sequence} has an invalid occurredAt timestamp`);
    else {
      if (date(policy.activationDate) && Date.parse(event.occurredAt) < Date.parse(`${policy.activationDate}T00:00:00.000Z`)) {
        addError(errors, `event ${sequence} predates registry activation date`);
      }
      if (previousOccurredAt !== null && Date.parse(event.occurredAt) < Date.parse(previousOccurredAt)) {
        addError(errors, `event ${sequence} timestamp moves backwards`);
      }
    }
    if (instant(event?.occurredAt)) previousOccurredAt = event.occurredAt;
    const unsigned = {
      sequence: event?.sequence,
      eventType: event?.eventType,
      occurredAt: event?.occurredAt,
      payload: event?.payload,
      previousHash: event?.previousHash
    };
    const expectedHash = sha256(unsigned);
    if (event?.eventHash !== expectedHash) addError(errors, `event ${sequence} hash mismatch`);
    previousHash = event?.eventHash ?? previousHash;

    if (event?.eventType === "trial_registered") {
      validateRegistration(event.payload, policy, errors);
      const trialId = event.payload?.trialId;
      const familyId = event.payload?.familyId;
      const holdout = event.payload?.protocol?.holdout;
      const familyAlreadyStarted = [...trials.values()].some(item =>
        item.payload?.familyId === familyId &&
        (results.has(item.payload?.trialId) || invalidated.has(item.payload?.trialId))
      );
      if (familyAlreadyStarted) addError(errors, `cannot add a trial to family ${familyId} after a member has a result or invalidation; family is sealed`);
      if (consumedHoldoutWindows.some(window => holdout?.startDate <= window.endDate && holdout?.endDate >= window.startDate)) addError(errors, `trial ${trialId} attempts to reuse a consumed holdout window`);
      if (trials.has(trialId)) addError(errors, `duplicate trial registration: ${trialId}`);
      else trials.set(trialId, event);
    } else if (event?.eventType === "result_attached") {
      const payload = event.payload ?? {};
      const registered = trials.get(payload.trialId);
      if (!registered) addError(errors, `result attached before registration or for unknown trial: ${payload.trialId}`);
      else {
        if (invalidated.has(payload.trialId)) addError(errors, `invalidated trial cannot receive a result: ${payload.trialId}`);
        if (results.has(payload.trialId)) addError(errors, `duplicate result attachment: ${payload.trialId}`);
        if (instant(registered.occurredAt) && instant(payload.startedAt) && Date.parse(payload.startedAt) < Date.parse(registered.occurredAt)) {
          addError(errors, `trial execution predates preregistration: ${payload.trialId}`);
        }
        if (payload.protocolHash !== registered.payload?.protocolHash) addError(errors, `result protocolHash differs from preregistered protocol: ${payload.trialId}`);
        if (!HEX_64.test(payload.artifactSha256 ?? "")) addError(errors, `result artifactSha256 is invalid: ${payload.trialId}`);
        if (!instant(payload.startedAt) || !instant(payload.completedAt) || Date.parse(payload.completedAt) < Date.parse(payload.startedAt) || !instant(event?.occurredAt) || Date.parse(payload.completedAt) > Date.parse(event.occurredAt)) {
          addError(errors, `result timestamps are invalid or completion follows attachment: ${payload.trialId}`);
        }
        if (!["complete", "failed"].includes(payload.resultStatus)) addError(errors, `resultStatus must be complete or failed: ${payload.trialId}`);
        if (!payload.summary || typeof payload.summary !== "object" || Array.isArray(payload.summary)) addError(errors, `result summary must be an object: ${payload.trialId}`);
        results.set(payload.trialId, event);
      }
    } else if (event?.eventType === "trial_invalidated") {
      const trialId = event.payload?.trialId;
      if (!trials.has(trialId)) addError(errors, `cannot invalidate unknown trial: ${trialId}`);
      if (invalidated.has(trialId)) addError(errors, `duplicate invalidation: ${trialId}`);
      if (results.has(trialId)) addError(errors, `completed trial cannot be invalidated after result attachment: ${trialId}`);
      if (typeof event.payload?.reason !== "string" || !event.payload.reason.trim()) addError(errors, `invalidation reason is required: ${trialId}`);
      invalidated.add(trialId);
    } else if (event?.eventType === "holdout_accessed") {
      const payload = event.payload ?? {};
      const family = [...trials.values()].filter(item => item.payload?.familyId === payload.familyId);
      if (!family.length) addError(errors, `cannot access holdout for unknown family: ${payload.familyId}`);
      if (typeof payload.familyId !== "string" || !ID.test(payload.familyId)) addError(errors, "holdout_accessed requires a valid familyId");
      if (!HEX_64.test(payload.artifactSha256 ?? "")) addError(errors, "holdout access artifactSha256 is invalid");
      if (typeof payload.reason !== "string" || !payload.reason.trim()) addError(errors, "holdout access reason is required");
      const windows = family.map(item => item.payload?.protocol?.holdout).filter(Boolean);
      const uniqueWindows = new Set(windows.map(window => `${window.startDate}/${window.endDate}`));
      if (uniqueWindows.size !== 1) addError(errors, `all trials in family ${payload.familyId} must share one holdout window`);
      if (family.some(item => !results.has(item.payload.trialId) && !invalidated.has(item.payload.trialId))) {
        addError(errors, `all trials in family ${payload.familyId} must have results or be invalidated before holdout access`);
      }
      if (!family.some(item => results.get(item.payload.trialId)?.payload?.resultStatus === "complete")) {
        addError(errors, `holdout cannot be accessed for family ${payload.familyId} without at least one completed trial`);
      }
      const window = windows[0];
      if (window && Date.parse(event.occurredAt) < Date.parse(`${window.endDate}T23:59:59.999Z`)) {
        addError(errors, `holdout accessed before its declared end date for family ${payload.familyId}`);
      }
      if (window && consumedHoldoutWindows.some(item => window.startDate <= item.endDate && window.endDate >= item.startDate)) {
        addError(errors, `holdout window for family ${payload.familyId} was already consumed`);
      }
      if (window) consumedHoldoutWindows.push({ ...window, familyId: payload.familyId });
      holdoutAccessEvents += 1;
    } else {
      addError(errors, `event ${sequence} has unsupported eventType`);
    }
  });

  const registeredTrials = trials.size;
  const completedTrials = [...results.keys()].filter(id => results.get(id)?.payload?.resultStatus === "complete").length;
  const failedTrials = [...results.keys()].filter(id => results.get(id)?.payload?.resultStatus === "failed").length;
  const status = errors.length
    ? "invalid_registry"
    : registeredTrials === 0
      ? "empty_registry_no_bias_estimate"
      : results.size < registeredTrials
        ? "registered_trials_pending_results"
        : "registered_trials_recorded_bias_estimation_blocked";

  const reasons = [];
  if (registeredTrials === 0) reasons.push("No prospective trials have been registered yet.");
  if (results.size < registeredTrials) reasons.push("The registered trial family has incomplete result coverage.");
  reasons.push("No complete common-sample trial-return matrix is available for Probability of Backtest Overfitting estimation.");
  reasons.push("No validated periodic net-return series and effective independent trial count are available for Deflated Sharpe Ratio estimation.");
  reasons.push("The 2024-2026 period is previously viewed diagnostic data, not an untouched holdout.");
  if (invalidated.size) reasons.push(`${invalidated.size} trial(s) are invalidated and remain visible in the append-only history.`);

  return {
    schemaVersion: 1,
    registryId: registry?.registryId ?? null,
    status,
    integrity: { valid: errors.length === 0, eventCount: events.length, headHash: events.at(-1)?.eventHash ?? GENESIS, errors },
    trialCounts: { registered: registeredTrials, completed: completedTrials, failed: failedTrials, pending: registeredTrials - results.size, invalidated: invalidated.size, holdoutAccessEvents },
    biasAssessment: {
      status: "not_estimable",
      pbo: null,
      dsr: null,
      reasons
    },
    policy: {
      captureMode: policy.captureMode ?? null,
      longOnlyRequired: policy.longOnlyRequired === true,
      leverageAllowed: policy.leverageAllowed === true,
      automaticExecutionAllowed: policy.automaticExecutionAllowed === true,
      previouslyViewedThrough: policy.previouslyViewedThrough ?? null
    }
  };
}

export function appendRegistryEvent(registry, eventType, payload, occurredAt) {
  const current = auditExperimentRegistry(registry);
  if (!current.integrity.valid) throw new Error(`Cannot append to invalid registry: ${current.integrity.errors.join("; ")}`);
  if (!instant(occurredAt)) throw new Error("occurredAt must be an ISO timestamp");
  const previousHash = registry.events.at(-1)?.eventHash ?? GENESIS;
  const unsigned = { sequence: registry.events.length + 1, eventType, occurredAt, payload, previousHash };
  const event = { ...unsigned, eventHash: sha256(unsigned) };
  const next = { ...registry, events: [...registry.events, event] };
  const audit = auditExperimentRegistry(next);
  if (!audit.integrity.valid) throw new Error(`Event rejected: ${audit.integrity.errors.join("; ")}`);
  return next;
}

async function main() {
  const args = process.argv.slice(2);
  const value = (key, fallback) => { const index = args.indexOf(key); return index >= 0 ? args[index + 1] : fallback; };
  const input = resolve(value("--registry", "data/research/experiment-trial-registry.json"));
  const output = resolve(value("--out", "/tmp/egx-experiment-trial-registry-audit.json"));
  const registry = JSON.parse(await readFile(input, "utf8"));
  const audit = auditExperimentRegistry(registry);
  const baseInput = value("--base-registry", null);
  if (baseInput) {
    const baseRegistry = JSON.parse(await readFile(resolve(baseInput), "utf8"));
    const appendOnly = auditRegistryAppendOnly(baseRegistry, registry);
    audit.appendOnly = appendOnly;
    if (!appendOnly.valid) {
      audit.integrity.errors.push(...appendOnly.errors);
      audit.integrity.valid = false;
      audit.status = "invalid_registry";
    }
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(audit, null, 2) + "\n");
  console.log(JSON.stringify({ output, status: audit.status, integrity: audit.integrity, trialCounts: audit.trialCounts, biasAssessment: audit.biasAssessment }, null, 2));
  if (!audit.integrity.valid) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
