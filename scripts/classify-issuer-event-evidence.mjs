#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";

const REPUBLISHED = /republished|market_news_service|market_data_provider|machine_translation|attachment_referenced_not_directly_verified/i;
const PRIMARY_CANDIDATE = /official|issuer|parent_company|government/i;
const isValidTimestamp = value => typeof value === "string" && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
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
    isValidTimestamp(evidence.publicationAt) && isValidTimestamp(evidence.retrievedAt) &&
    Date.parse(evidence.retrievedAt) >= Date.parse(evidence.publicationAt);
};

export function classifyIssuerEvents(register) {
  if (!register || !Array.isArray(register.events)) throw new TypeError("register.events must be an array");
  const categories = {
    byte_verification_record_present: [],
    primary_candidate_awaiting_original_bytes: [],
    secondary_discovery: [],
    republished_or_unverified: [],
    insufficient_evidence: []
  };
  const events = register.events.map(event => {
    const quality = typeof event?.primaryEvidenceQuality === "string" ? event.primaryEvidenceQuality : "";
    let evidenceClass = "insufficient_evidence";
    if (hasByteVerifiedEvidence(event)) evidenceClass = "byte_verification_record_present";
    else if (REPUBLISHED.test(quality)) evidenceClass = "republished_or_unverified";
    else if (PRIMARY_CANDIDATE.test(quality)) evidenceClass = "primary_candidate_awaiting_original_bytes";
    else if (quality) evidenceClass = "secondary_discovery";
    const flags = [];
    if (!event?.ticker) flags.push("missing_ticker");
    if (!["before_open", "during_session", "after_close"].includes(event?.announcementTiming)) flags.push("missing_or_unknown_timing");
    if (/pending/i.test(event?.adjustmentStatus || "")) flags.push("pending_adjustment");
    const row = {
      id: event?.id || null,
      ticker: event?.ticker || null,
      type: event?.type || null,
      evidenceClass,
      flags,
      primaryEvidenceUrl: event?.primaryEvidenceUrl || null,
      tickerEvidenceUrl: event?.tickerEvidenceUrl || null,
      tickerEvidenceQuality: event?.tickerEvidenceQuality || null
    };
    categories[evidenceClass].push(row);
    return row;
  });
  const counts = Object.fromEntries(Object.entries(categories).map(([key, rows]) => [key, rows.length]));
  const flagCounts = Object.fromEntries(["missing_ticker", "missing_or_unknown_timing", "pending_adjustment"].map(flag =>
    [flag, events.filter(event => event.flags.includes(flag)).length]));
  return {
    schemaVersion: 1,
    asOf: register.asOf || null,
    eventCount: events.length,
    counts,
    flagCounts,
    policy: "Evidence class is a research-admission label, not a claim that an event is false or true. A matching byte-verification provenance record is a necessary admission condition, not a cryptographic signature or proof that the original bytes remain independently retrievable.",
    events
  };
}

async function main() {
  const args = process.argv.slice(2);
  const outputIndex = args.indexOf("--out");
  const output = outputIndex >= 0 ? args[outputIndex + 1] : null;
  if (outputIndex >= 0 && (!output || output.startsWith("--"))) throw new Error("--out requires a file path");
  const input = args.find((arg, index) => arg !== "--out" && index !== outputIndex + 1) ||
    "data/reference/issuer-events-register.json";
  const report = classifyIssuerEvents(JSON.parse(await readFile(input, "utf8")));
  const json = JSON.stringify(report, null, 2) + "\n";
  if (output) await writeFile(output, json);
  console.log(json);
}
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1))) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
