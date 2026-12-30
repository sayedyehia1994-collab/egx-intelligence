import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const EVENT_TYPES = new Set([
  "cash_dividend", "stock_dividend", "bond_coupon", "floating_coupon_reset",
  "principal_redemption", "treasury_bill_maturity", "rights_issue", "capital_change",
  "split_or_reverse_split", "merger_or_acquisition"
]);
const REQUIRED_DATES = {
  cash_dividend: ["recordDate", "exDate", "paymentDate"],
  stock_dividend: ["recordDate", "exDate", "effectiveDate"],
  bond_coupon: ["couponDate", "paymentDate"],
  floating_coupon_reset: ["resetDate"],
  principal_redemption: ["redemptionDate"],
  treasury_bill_maturity: ["maturityDate"],
  rights_issue: ["recordDate", "exDate", "effectiveDate"],
  capital_change: ["effectiveDate"],
  split_or_reverse_split: ["effectiveDate"],
  merger_or_acquisition: ["announcementDate", "effectiveDate"]
};
const EFFECTIVE_DATE = { cash_dividend:"exDate", stock_dividend:"effectiveDate", bond_coupon:"couponDate", floating_coupon_reset:"resetDate", principal_redemption:"redemptionDate", treasury_bill_maturity:"maturityDate", rights_issue:"exDate", capital_change:"effectiveDate", split_or_reverse_split:"effectiveDate", merger_or_acquisition:"effectiveDate" };
const FAMILY_FOR_EVENT = {
  cash_dividend: ["equity"], stock_dividend: ["equity"], rights_issue: ["equity"],
  split_or_reverse_split: ["equity"], bond_coupon: ["government_bond", "sukuk", "corporate_bond", "securitization_tranche"],
  floating_coupon_reset: ["government_bond", "sukuk", "corporate_bond", "securitization_tranche"],
  principal_redemption: ["government_bond", "sukuk", "corporate_bond", "securitization_tranche"],
  treasury_bill_maturity: ["treasury_bill"]
};
const isDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (y < 1 || m < 1 || m > 12) return false;
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d >= 1 && d <= days[m - 1];
};
const isTimestamp = value => {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match || !isDate(match[1])) return false;
  const [, , hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
};

export function validateIssuerEventLedger(instrumentMaster, eventLedger, rootDir = process.cwd()) {
  const errors = [];
  const instruments = new Map((instrumentMaster.records || []).map(x => [x.instrumentId, x]));
  const ids = new Set();
  for (const event of eventLedger.events || []) {
    const at = event.eventId || "<missing-event-id>";
    const fail = message => errors.push(`${at}: ${message}`);
    if (!event.eventId || ids.has(event.eventId)) fail("eventId is missing or duplicated");
    ids.add(event.eventId);
    if (!instruments.has(event.instrumentId)) fail("instrumentId does not resolve to an admitted canonical instrument");
    if (!EVENT_TYPES.has(event.eventType)) fail("unknown eventType");
    for (const field of ["publicationDate"]) if (!isDate(event[field])) fail(`${field} must be a real YYYY-MM-DD date`);
    for (const field of REQUIRED_DATES[event.eventType] || []) if (!isDate(event[field])) fail(`${field} must be a real YYYY-MM-DD date`);
    const instrument = instruments.get(event.instrumentId);
    const families = FAMILY_FOR_EVENT[event.eventType];
    if (instrument && families && !families.includes(instrument.instrumentFamily)) fail("eventType is incompatible with instrumentFamily");
    const eventDate = event[EFFECTIVE_DATE[event.eventType]];
    if (instrument && isDate(eventDate) && isDate(instrument.validFrom) && eventDate < instrument.validFrom) fail("event date precedes instrument validFrom");
    if (instrument && isDate(eventDate) && isDate(instrument.validTo) && eventDate > instrument.validTo) fail("event date follows instrument validTo");
    if (!Array.isArray(event.sourceEvidence) || event.sourceEvidence.length === 0) {
      fail("sourceEvidence must contain at least one retained primary document");
      continue;
    }
    for (const evidence of event.sourceEvidence) {
      if (typeof evidence.sourceUrl !== "string" || !evidence.sourceUrl.startsWith("https://")) fail("evidence sourceUrl must use HTTPS");
      if (typeof evidence.documentTitle !== "string" || !evidence.documentTitle.trim()) fail("evidence documentTitle is required");
      if (!isDate(evidence.publishedAt)) fail("evidence publishedAt must be a real YYYY-MM-DD date");
      if (!evidence.sha256 || !/^[a-f0-9]{64}$/i.test(evidence.sha256)) fail("evidence sha256 must be a 64-character hex digest");
      if (!Number.isInteger(evidence.byteLength) || evidence.byteLength <= 0) fail("evidence byteLength must be a positive integer");
      if (!isTimestamp(evidence.capturedAt) || !isTimestamp(evidence.reviewedAt)) fail("evidence capturedAt and reviewedAt must be timezone-aware timestamps");
      if (isTimestamp(evidence.capturedAt) && isTimestamp(evidence.reviewedAt) && Date.parse(evidence.reviewedAt) < Date.parse(evidence.capturedAt)) fail("evidence review cannot precede capture");
      if (!evidence.retainedPath || path.isAbsolute(evidence.retainedPath) || evidence.retainedPath.split(/[\\/]/).includes("..")) {
        fail("evidence retainedPath must be a safe repository-relative path");
        continue;
      }
      const target = path.resolve(rootDir, evidence.retainedPath);
      let real;
      try { real = fs.realpathSync(target); } catch { fail("retained evidence file is missing"); continue; }
      const root = fs.realpathSync(rootDir);
      if (real !== root && !real.startsWith(root + path.sep)) { fail("retained evidence resolves outside repository root"); continue; }
      const bytes = fs.readFileSync(real);
      const digest = crypto.createHash("sha256").update(bytes).digest("hex");
      if (bytes.length !== evidence.byteLength || digest !== String(evidence.sha256).toLowerCase()) fail("retained evidence bytes do not match declared byteLength/SHA-256");
    }
  }
  return { valid: errors.length === 0, errors, eventCount: (eventLedger.events || []).length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const instrumentsPath = process.argv[2] || "data/reference/instrument-master.json";
  const eventsPath = process.argv[3] || "data/reference/issuer-event-ledger.json";
  const instruments = JSON.parse(fs.readFileSync(instrumentsPath, "utf8"));
  const events = JSON.parse(fs.readFileSync(eventsPath, "utf8"));
  const result = validateIssuerEventLedger(instruments, events);
  if (!result.valid) {
    for (const error of result.errors) console.error(error);
    process.exitCode = 1;
  } else {
    console.log(`Issuer-event ledger valid: ${result.eventCount} event(s); retained evidence re-hashed.`);
  }
}
