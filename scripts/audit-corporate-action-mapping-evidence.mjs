#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OFFICIAL_EGX_HOSTS = new Set(["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"]);
const KNOWN_SECONDARY_HOSTS = new Set([
  "sigma-cap.com", "www.sigma-cap.com",
  "okazinvest.com", "www.okazinvest.com",
  "mubasher.info", "www.mubasher.info",
  "openstockeg.com", "www.openstockeg.com"
]);

function isValidCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

export function auditCorporateActionMappingEvidence(register) {
  if (!register || typeof register !== "object" || !Array.isArray(register.events)) {
    throw new TypeError("corporate-action register with events[] is required");
  }
  const findings = [];
  for (const event of register.events) {
    const instrument = event?.instrument;
    if (!instrument || typeof instrument !== "object") {
      findings.push({ eventId: event?.id ?? null, status: "MISSING_INSTRUMENT_MAPPING", severity: "block", reason: "instrument mapping object is missing" });
      continue;
    }
    if (instrument.mappingStatus === "provisional_secondary") {
      findings.push({ eventId: event.id, ticker: instrument.ticker ?? null, status: "PROVISIONAL_MAPPING_REQUIRES_PRIMARY_IDENTITY_EVIDENCE", severity: "review", reason: instrument.mappingReviewReason || "candidate ticker and ISIN remain provisional until an official or issuer-primary source explicitly establishes the exact pair" });
      continue;
    }
    if (instrument.mappingStatus !== "verified") continue;
    let url;
    try { url = new URL(instrument.mappingEvidenceUrl); }
    catch {
      findings.push({ eventId: event.id, ticker: instrument.ticker ?? null, status: "MAPPING_EVIDENCE_URL_INVALID", severity: "block", reason: "verified mapping requires a valid HTTPS evidence URL" });
      continue;
    }
    if (url.protocol !== "https:") {
      findings.push({ eventId: event.id, ticker: instrument.ticker ?? null, status: "MAPPING_EVIDENCE_NOT_HTTPS", severity: "block", reason: "verified mapping evidence must use HTTPS" });
      continue;
    }
    const host = url.hostname.toLowerCase();
    if (OFFICIAL_EGX_HOSTS.has(host) && instrument.mappingEvidenceQuality === "explicit_isin_ticker_pair") {
      const validIsin = typeof instrument.isin === "string" && /^EGS[A-Z0-9]{9}$/.test(instrument.isin);
      const validTicker = typeof instrument.ticker === "string" && /^[A-Z0-9]{2,12}$/.test(instrument.ticker);
      if (!validIsin || !validTicker) {
        findings.push({
          eventId: event.id,
          ticker: instrument.ticker ?? null,
          status: "OFFICIAL_MAPPING_INSTRUMENT_IDENTIFIER_INVALID",
          severity: "block",
          evidenceHost: host,
          reason: "verified official mapping requires a valid EGX ISIN and a canonical uppercase Reuters ticker code"
        });
        continue;
      }
      const review = instrument.mappingEvidenceReview;
      const validReviewDate = isValidCalendarDate(review?.reviewedAt);
      const reviewMatchesClaim = review?.method === "manual_content_review_of_official_egx_disclosure" &&
        validReviewDate &&
        review.assertedIsin === instrument.isin &&
        review.assertedReutersCode === (instrument.ticker + ".CA") &&
        review.reviewedEvidenceUrl === instrument.mappingEvidenceUrl;
      if (reviewMatchesClaim) continue;
      findings.push({
        eventId: event.id,
        ticker: instrument.ticker ?? null,
        status: "OFFICIAL_MAPPING_REVIEW_METADATA_INVALID",
        severity: "block",
        evidenceHost: host,
        reason: "verified official mapping requires a dated manual review record matching the exact ISIN, Reuters code and evidence URL"
      });
      continue;
    }
    if (KNOWN_SECONDARY_HOSTS.has(host)) {
      findings.push({
        eventId: event.id,
        ticker: instrument.ticker ?? null,
        status: "SECONDARY_MAPPING_EVIDENCE_CANNOT_SUPPORT_VERIFIED_STATUS",
        severity: "block",
        evidenceHost: host,
        reason: "a secondary market-information provider may help discover evidence but cannot by itself establish an official instrument mapping"
      });
      continue;
    }
    findings.push({
      eventId: event.id,
      ticker: instrument.ticker ?? null,
      status: OFFICIAL_EGX_HOSTS.has(host) ? "OFFICIAL_SOURCE_CONTENT_REVIEW_REQUIRED" : "MAPPING_EVIDENCE_REQUIRES_SOURCE_CLASS_REVIEW",
      severity: "review",
      evidenceHost: host,
      reason: OFFICIAL_EGX_HOSTS.has(host)
        ? "an official EGX URL is authoritative as a source, but the page must be reviewed to confirm it explicitly asserts this exact ISIN-to-ticker pair"
        : "source authority and the exact ISIN-to-ticker assertion have not been established by the automated host policy"
    });
  }
  return {
    status: findings.some(item => item.severity === "block") ? "blocked" : findings.length ? "review_required" : "clear",
    eventCount: register.events.length,
    verifiedMappingClaims: register.events.filter(event => event?.instrument?.mappingStatus === "verified").length,
    findingCount: findings.length,
    blockingCount: findings.filter(item => item.severity === "block").length,
    reviewCount: findings.filter(item => item.severity === "review").length,
    findings
  };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try { return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]); }
  catch { return false; }
}
if (isMainModule()) {
  const path = process.argv[2];
  if (!path) throw new Error("Usage: node scripts/audit-corporate-action-mapping-evidence.mjs <register.json>");
  const register = JSON.parse(await readFile(path, "utf8"));
  const report = auditCorporateActionMappingEvidence(register);
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status === "blocked") process.exitCode = 1;
}
