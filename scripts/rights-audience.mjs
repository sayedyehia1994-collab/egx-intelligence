/**
 * Audience-scoped source rights.
 *
 * Public and private audiences are evaluated separately, but a private
 * override is never a substitute for a registered source or evidence-backed
 * permission. The base registry must already approve the exact use; an
 * audience override may then narrow that permission, not create it.
 *
 * ENGINEERING READING, NOT LEGAL ADVICE.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { decide } from "./source-permission-gate.mjs";

export const AUDIENCES = ["public", "private_single_user"];
export const PERMISSIONS_PATH = "data/reference/source-permissions.json";
export const OVERRIDES_PATH = "data/reference/rights-audience-overrides.json";

export async function loadPolicy({ root = process.cwd() } = {}) {
  const permissions = JSON.parse(await readFile(resolve(root, PERMISSIONS_PATH), "utf8"));
  const overrides = JSON.parse(await readFile(resolve(root, OVERRIDES_PATH), "utf8"));
  return { permissions, overrides };
}

export function findSource(permissions, sourceId) {
  return (permissions.sources || []).find(source => source.id === sourceId) || null;
}

export function findOverride(overrides, sourceId, audience) {
  return (overrides.overrides || []).find(entry => entry.sourceId === sourceId && entry.audience === audience) || null;
}

/**
 * Resolve one use of one source for one audience.
 * A private override cannot create an approval missing from the base registry.
 */
export function resolveUseDecision({ permissions, overrides, sourceId, use, audience = "public", gateVerified = false }) {
  const uses = permissions.uses || [];
  const denied = (reason, sourceKnown = false) => ({
    decision: "denied", effectiveAudience: "public", conditions: [], basis: reason, sourceKnown
  });

  if (!AUDIENCES.includes(audience)) return denied("unknown_audience");
  if (!uses.includes(use)) return denied("unknown_use");

  const source = findSource(permissions, sourceId);
  if (!source) return denied("unknown_source");
  const base = decide(permissions, sourceId, use);
  const effectiveAudience = audience === "private_single_user" && gateVerified === true ? "private_single_user" : "public";

  if (!base.allowed) {
    return {
      decision: base.decision,
      effectiveAudience,
      conditions: [],
      basis: base.reason || source.reason || null,
      sourceKnown: true
    };
  }

  if (effectiveAudience === "public") {
    return { decision: base.decision, effectiveAudience, conditions: [], basis: source.reason || null, sourceKnown: true };
  }

  const override = findOverride(overrides, sourceId, effectiveAudience);
  if (!override?.uses || !Object.hasOwn(override.uses, use)) {
    return { decision: base.decision, effectiveAudience, conditions: [], basis: source.reason || null, sourceKnown: true };
  }

  const overrideDecision = override.uses[use];
  if (!["approved", "denied", "prohibited"].includes(overrideDecision)) {
    return { decision: "denied", effectiveAudience, conditions: [], basis: "invalid_audience_override", sourceKnown: true };
  }

  return {
    decision: overrideDecision,
    effectiveAudience,
    conditions: override.conditions || [],
    basis: override.basis || source.reason || null,
    sourceKnown: true
  };
}

/** Every use for one source at one audience, for reporting. */
export function resolveSource({ permissions, overrides, sourceId, audience = "public", gateVerified = false }) {
  const out = {};
  for (const use of permissions.uses || []) {
    out[use] = resolveUseDecision({ permissions, overrides, sourceId, use, audience, gateVerified });
  }
  return out;
}
