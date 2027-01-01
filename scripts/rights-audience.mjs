/**
 * Audience-scoped source rights.
 *
 * The registry in data/reference/source-permissions.json holds one verdict per
 * source and per use. That flattens a real difference: showing data to the
 * public is not the same act as showing it to the owner behind a verified lock.
 *
 * Rules enforced here:
 *  - the public verdict is never loosened;
 *  - a private override is honoured only when gateVerified === true;
 *  - an override may cover a provider that is not in the registry yet, but it
 *    must carry its own basis text (and the result reports sourceKnown: false);
 *  - unknown audience, use or source fail closed.
 *
 * ENGINEERING READING, NOT LEGAL ADVICE. Every override in
 * data/reference/rights-audience-overrides.json carries the text it was read
 * from. Anything public or commercial needs written permission.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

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

export function resolveUseDecision({ permissions, overrides, sourceId, use, audience = "public", gateVerified = false }) {
  const uses = permissions.uses || [];
  const fallback = permissions.defaultDecision || "denied";
  const denied = (reason, sourceKnown) => ({ decision: "denied", effectiveAudience: "public", conditions: [], basis: reason, sourceKnown: sourceKnown === true });

  if (!AUDIENCES.includes(audience)) return denied("unknown_audience", false);
  if (!uses.includes(use)) return denied("unknown_use", false);

  const source = findSource(permissions, sourceId);
  const base = source && source.uses && source.uses[use] ? source.uses[use] : fallback;
  const effectiveAudience = audience === "private_single_user" && gateVerified === true ? "private_single_user" : "public";

  if (effectiveAudience === "public") {
    if (!source) return denied("unknown_source", false);
    return { decision: base, effectiveAudience, conditions: [], basis: source.reason || null, sourceKnown: true };
  }

  const override = findOverride(overrides, sourceId, effectiveAudience);
  if (!override || !override.uses || !override.uses[use]) {
    if (!source) return denied("unknown_source", false);
    return { decision: base, effectiveAudience, conditions: [], basis: source.reason || null, sourceKnown: true };
  }

  // a prohibited base verdict is never loosened by an audience override
  if (base === "prohibited" && override.uses[use] !== "prohibited") {
    return { decision: "prohibited", effectiveAudience, conditions: [], basis: source.reason || null, sourceKnown: source !== null };
  }

  return {
    decision: override.uses[use],
    effectiveAudience,
    conditions: override.conditions || [],
    basis: override.basis || (source && source.reason) || null,
    sourceKnown: source !== null
  };
}

export function resolveSource({ permissions, overrides, sourceId, audience = "public", gateVerified = false }) {
  const out = {};
  for (const use of permissions.uses || []) {
    out[use] = resolveUseDecision({ permissions, overrides, sourceId, use, audience, gateVerified });
  }
  return out;
}
