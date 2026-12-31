/**
 * Audience-scoped source rights.
 *
 * The registry in data/reference/source-permissions.json decides one verdict
 * per source and per use. That flattens a real difference: showing data to
 * the public is not the same act as showing it to the owner behind a lock.
 *
 * This module adds the missing dimension. It never loosens the public verdict:
 * an audience override is honoured only when the caller proves the gate is
 * verified. Without that proof the evaluation falls back to "public".
 *
 * An override may cover a source that is not in the registry yet (for example
 * a provider added while its written terms are still being recorded); in that
 * case the override must carry its own basis text, and the result reports
 * sourceKnown: false so callers can surface the gap.
 *
 * ENGINEERING READING, NOT LEGAL ADVICE. Every override in
 * data/reference/rights-audience-overrides.json carries the source text it was
 * read from. Anything commercial or public needs written permission.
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
 *
 * @param {object} input
 * @param {object} input.permissions parsed source-permissions.json
 * @param {object} input.overrides   parsed rights-audience-overrides.json
 * @param {string} input.sourceId
 * @param {string} input.use         one of permissions.uses
 * @param {string} [input.audience]  "public" (default) or "private_single_user"
 * @param {boolean} [input.gateVerified] true only when the edge gate was proven
 * @returns {{decision:string, effectiveAudience:string, conditions:string[], basis:string|null, sourceKnown:boolean}}
 */
export function resolveUseDecision({ permissions, overrides, sourceId, use, audience = "public", gateVerified = false }) {
  const uses = permissions.uses || [];
  const denied = (reason, sourceKnown) => ({
    decision: "denied", effectiveAudience: "public", conditions: [], basis: reason, sourceKnown: sourceKnown === true
  });

  if (!AUDIENCES.includes(audience)) return denied("unknown_audience", false);
  if (!uses.includes(use)) return denied("unknown_use", false);

  const source = findSource(permissions, sourceId);
  const base = source?.uses ? decide(permissions, sourceId, use).decision : "denied";
  const effectiveAudience = audience === "private_single_user" && gateVerified === true ? "private_single_user" : "public";

  if (effectiveAudience === "public" || base === "prohibited") {
    if (!source) return denied("unknown_source", false);
    return { decision: base, effectiveAudience, conditions: [], basis: source.reason || null, sourceKnown: true };
  }

  const override = findOverride(overrides, sourceId, effectiveAudience);
  if (!override || !override.uses || !override.uses[use]) {
    if (!source) return denied("unknown_source", false);
    return { decision: base, effectiveAudience, conditions: [], basis: source.reason || null, sourceKnown: true };
  }

  return {
    decision: override.uses[use],
    effectiveAudience,
    conditions: override.conditions || [],
    basis: override.basis || (source && source.reason) || null,
    sourceKnown: source !== null
  };
}

/**
 * Every use for one source at one audience, for reporting.
 */
export function resolveSource({ permissions, overrides, sourceId, audience = "public", gateVerified = false }) {
  const uses = permissions.uses || [];
  const out = {};
  for (const use of uses) {
    out[use] = resolveUseDecision({ permissions, overrides, sourceId, use, audience, gateVerified });
  }
  return out;
}
