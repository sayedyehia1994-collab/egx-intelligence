#!/usr/bin/env node
import { readFile } from "node:fs/promises";

const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value + "T00:00:00Z")) &&
  new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;

const isTimestamp = value => typeof value === "string" && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
const APPROVED_SOURCE_HOSTS = {
  egx_official: ["beta.egx.com.eg", "egx.com.eg"],
  fra_official: ["fra.gov.eg"],
  mcdr_official: ["mcdr.com.eg"]
};
const APPROVED_ISSUER_IR_HOSTS = new Set([]); // Fail closed until each issuer domain is independently verified and explicitly registered.
const APPROVED_SOURCE_IDS = new Set([...Object.keys(APPROVED_SOURCE_HOSTS), "issuer_ir"]);
const isApprovedSourceReference = evidence => {
  if (!APPROVED_SOURCE_IDS.has(evidence?.sourceId) || typeof evidence?.sourceUrl !== "string") return false;
  try {
    const url = new URL(evidence.sourceUrl);
    if (url.protocol !== "https:") return false;
    const hosts = APPROVED_SOURCE_HOSTS[evidence.sourceId];
    if (hosts && !hosts.some(host => url.hostname === host || url.hostname.endsWith("." + host))) return false;
    if (evidence.sourceId === "issuer_ir" && !APPROVED_ISSUER_IR_HOSTS.has(url.hostname)) return false;
    if (evidence.sourceId === "issuer_ir" &&
        url.hostname.split(".").some(label => ["arabfinance", "mubasher", "ent", "foudalens"].includes(label.toLowerCase()))) return false;
    return true;
  } catch { return false; }
};

const hasByteVerifiedEvidence = event => {
  const evidence = event?.sourceVerification;
  return event?.primarySourceVerified !== false && evidence && evidence.algorithm === "sha256" &&
    typeof evidence.sha256 === "string" && /^[a-f0-9]{64}$/i.test(evidence.sha256) &&
    Number.isInteger(evidence.byteLength) && evidence.byteLength > 0 &&
    isApprovedSourceReference(evidence) &&
    evidence.sourceUrl === (event?.primaryEvidenceUrl || event?.sourceUrl || event?.eventEvidenceUrl) &&
    isTimestamp(evidence.publicationAt) && isTimestamp(evidence.retrievedAt) &&
    Date.parse(evidence.retrievedAt) >= Date.parse(evidence.publicationAt);
};

export function auditIssuerEventRegister(register) {
  const errors = [], warnings = [];
  if (!register || !Array.isArray(register.events)) return { ok: false, errors: ["events must be an array"], warnings, summary: null };
  if (!isDate(register.asOf)) errors.push("asOf must be a valid YYYY-MM-DD date");
  const ids = new Set();
  const byTicker = new Map();
  for (const [index, event] of register.events.entries()) {
    const label = event?.id || "event#" + index;
    if (!event || typeof event !== "object" || Array.isArray(event)) { errors.push(label + ": event must be an object"); continue; }
    if (typeof event.id !== "string" || !event.id.trim()) errors.push(label + ": missing id");
    else if (ids.has(event.id)) errors.push(label + ": duplicate id");
    else ids.add(event.id);
    for (const field of ["issuerName", "type", "primaryEvidenceQuality", "primaryEvidenceUrl"]) {
      if (typeof event[field] !== "string" || !event[field].trim()) errors.push(label + ": missing " + field);
    }
    for (const field of ["announcementDate", "studyDate"]) {
      if (!isDate(event[field])) errors.push(label + ": " + field + " must be a valid YYYY-MM-DD date");
    }
    if (event.primaryPagePublishedAt !== undefined) {
      if (!isTimestamp(event.primaryPagePublishedAt)) errors.push(label + ": primaryPagePublishedAt must be an ISO timestamp with timezone");
      else if (isDate(event.announcementDate) && event.primaryPagePublishedAt.slice(0, 10) !== event.announcementDate) errors.push(label + ": primaryPagePublishedAt local date must match announcementDate");
      if (event.primaryPageTimestampBasis !== "EGX_page_display_local_time") errors.push(label + ": primaryPageTimestampBasis must identify the EGX page display time");
    }
    if (isDate(event.announcementDate) && isDate(event.studyDate) && event.studyDate < event.announcementDate) {
      errors.push(label + ": studyDate cannot precede announcementDate");
    }
    if (event.primaryEvidenceUrl) {
      try {
        const url = new URL(event.primaryEvidenceUrl);
        if (url.protocol !== "https:") errors.push(label + ": evidence URL must use HTTPS");
      } catch { errors.push(label + ": evidence URL must be valid"); }
    }
    if (!hasByteVerifiedEvidence(event)) warnings.push(label + ": original primary document lacks a valid byte-level source verification record; quarantine from clean event-study aggregates");
    if (!event.ticker) warnings.push(label + ": ticker/ canonical instrument mapping unavailable; exclude from ticker return calculations");
    if (/republished|market_news_service|market_data_provider/i.test(event.primaryEvidenceQuality || "")) {
      warnings.push(label + ": evidence is republished or mediated; require original primary document before production admission");
    }
    if (event.announcementTiming === "unknown") warnings.push(label + ": announcement timing unknown; avoid intraday event attribution");
    if (event.adjustmentStatus && /pending/i.test(event.adjustmentStatus)) warnings.push(label + ": corporate-action price basis pending; quarantine adjusted-return calculations");
    const ticker = event.ticker;
    if (ticker) {
      const dates = byTicker.get(ticker) || [];
      dates.push({ date: event.studyDate, id: label });
      byTicker.set(ticker, dates);
    }
  }
  return {
    ok: errors.length === 0, errors, warnings,
    summary: { eventCount: register.events.length, uniqueIds: ids.size, tickers: byTicker.size,
      republishedEvidence: warnings.filter(x => x.includes("republished or mediated")).length,
      unmappedEvents: warnings.filter(x => x.includes("mapping unavailable")).length,
      pendingAdjustmentEvents: warnings.filter(x => x.includes("price basis pending")).length,
      missingByteVerifiedEvidence: warnings.filter(x => x.includes("lacks a valid byte-level source verification record")).length }
  };
}

async function main() {
  const path = process.argv[2] || "data/reference/issuer-events-register.json";
  const register = JSON.parse(await readFile(path, "utf8"));
  const result = auditIssuerEventRegister(register);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) main().catch(error => { console.error(error); process.exitCode = 1; });
