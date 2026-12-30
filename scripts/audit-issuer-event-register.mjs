#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { isValidSourceVerificationRecord } from "./verify-source-document.mjs";
import { isValidEgyptianIsin } from "./reconcile-ticker-identities.mjs";

const isDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value + "T00:00:00Z")) &&
  new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value;

const isTimestamp = value => typeof value === "string" && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));

const hasByteVerifiedEvidence = event =>
  event?.primarySourceVerified !== false &&
  isValidSourceVerificationRecord(event?.sourceVerification, event?.primaryEvidenceUrl || event?.sourceUrl || event?.eventEvidenceUrl);

export function auditIssuerEventRegister(register) {
  const errors = [], warnings = [];
  if (!register || !Array.isArray(register.events)) return { ok: false, errors: ["events must be an array"], warnings, summary: null };
  if (!isDate(register.asOf)) errors.push("asOf must be a valid YYYY-MM-DD date");
  const ids = new Set();
  const byTicker = new Map();
  let eventsWithChecksumValidIsin = 0;
  let tickerFallbackIdentityUnverified = 0;
  let invalidIsin = 0;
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
    const suppliedIsin = event?.isin || event?.instrument?.isin || event?.canonicalInstrumentId || event?.instrument?.canonicalInstrumentId;
    if (suppliedIsin && !isValidEgyptianIsin(suppliedIsin)) {
      invalidIsin++;
      errors.push(label + ": supplied ISIN is not checksum-valid for an Egyptian security");
    } else if (suppliedIsin) {
      eventsWithChecksumValidIsin++;
    } else if (event.ticker) {
      tickerFallbackIdentityUnverified++;
      warnings.push(label + ": no checksum-valid ISIN; ticker fallback identity remains unverified and may be affected by ticker reuse");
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
      missingByteVerifiedEvidence: warnings.filter(x => x.includes("lacks a valid byte-level source verification record")).length,
      eventsWithChecksumValidIsin, tickerFallbackIdentityUnverified, invalidIsin }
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
