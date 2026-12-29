import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const ALLOWED_TYPES = new Set(["cash_dividend","extraordinary_cash_dividend","stock_dividend","stock_split","reverse_stock_split","right_issue","capital_increase_unclassified","capital_decrease","demerger","rebranding","symbol_change"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISIN_RE = /^EGS[A-Z0-9]{9}$/;

function httpsUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" ? url : null; }
  catch { return null; }
}
function isOfficialEgxUrl(value) {
  const url = httpsUrl(value);
  return !!url && (url.hostname === "egx.com.eg" || url.hostname.endsWith(".egx.com.eg"));
}
function periodContainsDate(period, date) {
  const [start, end] = String(period || "").split("/");
  return DATE_RE.test(start || "") && DATE_RE.test(end || "") &&
    DATE_RE.test(date || "") && date >= start && date <= end;
}
function auditEventPrimaryEvidence(event, register) {
  const officialPage = isOfficialEgxUrl(event.primaryEvidenceUrl);
  const officialAttachment = isOfficialEgxUrl(event.primaryAttachmentUrl);
  const officialPrimary = officialPage || officialAttachment;
  const periodicalOnly = !officialPrimary && isOfficialEgxUrl(event.sourceUrl) &&
    periodContainsDate(register.source?.period, event.reportedDate);
  const issuerPrimaryDocument = !!httpsUrl(event.issuerPrimaryEvidenceUrl) && !!event.issuerPrimaryEvidenceQuality;
  const secondaryEventEvidence = !!httpsUrl(event.eventEvidenceUrl) && !isOfficialEgxUrl(event.eventEvidenceUrl);
  let status;
  if (officialPage) status = "official_primary_event_page_reference_present";
  else if (officialAttachment) status = "official_primary_attachment_reference_present";
  else if (periodicalOnly) status = "official_periodical_reference_only";
  else if (issuerPrimaryDocument) status = "issuer_primary_document_reference_present";
  else if (secondaryEventEvidence) status = "secondary_event_evidence_only";
  else status = "missing_event_specific_evidence";
  return {
    status,
    officialPrimaryReferencePresent: officialPrimary,
    officialPrimaryPagePresent: officialPage,
    officialPrimaryAttachmentPresent: officialAttachment,
    officialPeriodicalContextOnly: periodicalOnly,
    issuerPrimaryDocumentReferencePresent: issuerPrimaryDocument,
    secondaryEventEvidencePresent: secondaryEventEvidence,
    contentVerifiedByAudit: false
  };
}

export function auditCorporateActions(register) {
  const errors = [];
  if (!register || register.schemaVersion !== 1 || !Array.isArray(register.events)) {
    return { status: "invalid_register", errors: ["schemaVersion 1 and events array are required"], totalEvents: 0, unmappedEvents: 0, adjustmentReadyEvents: 0, events: [] };
  }
  const validAsOf = DATE_RE.test(register.asOf || "");
  if (!validAsOf) errors.push("asOf must be YYYY-MM-DD");
  const asOfTime = validAsOf ? Date.parse(register.asOf + "T00:00:00Z") : null;
  const seen = new Set();
  const events = register.events.map((event, index) => {
    const prefix = `events[${index}]`;
    if (!event.id || seen.has(event.id)) errors.push(`${prefix}: missing or duplicate id`);
    seen.add(event.id);
    if (!event.instrument?.name) errors.push(`${prefix}: instrument name is required`);
    if (event.instrument?.isin && !ISIN_RE.test(event.instrument.isin)) errors.push(`${prefix}: invalid EGX ISIN format`);
    if (!DATE_RE.test(event.reportedDate || "")) errors.push(`${prefix}: reportedDate must be YYYY-MM-DD`);
    else if (asOfTime !== null && DATE_RE.test(event.reportedDate || "") && Date.parse(event.reportedDate + "T00:00:00Z") > asOfTime) errors.push(prefix + ": reportedDate exceeds register asOf");
    if (!ALLOWED_TYPES.has(event.type)) errors.push(`${prefix}: unsupported event type`);
    if (!event.sourceUrl || !event.sourceUrl.startsWith("https://")) errors.push(`${prefix}: https sourceUrl is required`);
    if (!event.dateSemantics) errors.push(`${prefix}: dateSemantics must explain the reported date`);
    if (!event.adjustmentStatus || event.adjustmentStatus === "approved") errors.push(`${prefix}: automatic adjustment must remain blocked pending reconciliation`);
    if (event.instrument?.mappingStatus === "verified" && !event.instrument?.ticker) errors.push(`${prefix}: verified mapping requires ticker`);
    if (event.instrument?.mappingStatus === "verified" && !event.instrument?.mappingEvidenceUrl?.startsWith("https://")) errors.push(`${prefix}: verified mapping requires source evidence URL`);
    if (event.instrument?.ticker && event.instrument?.mappingStatus !== "verified") errors.push(`${prefix}: ticker cannot be used before mapping is verified`);
    return {
      id: event.id || null,
      name: event.instrument?.name || null,
      ticker: event.instrument?.ticker || null,
      isin: event.instrument?.isin || null,
      reportedDate: event.reportedDate || null,
      type: event.type || null,
      adjustmentStatus: event.adjustmentStatus || null,
      mappingStatus: event.instrument?.mappingStatus || "missing",
      primaryEvidence: auditEventPrimaryEvidence(event, register)
    };
  });
  const unmappedEvents = events.filter(e => !e.ticker || e.mappingStatus !== "verified").length;
  const primaryEvidenceCounts = {
    officialPrimaryEventReferences: events.filter(e => e.primaryEvidence.officialPrimaryReferencePresent).length,
    officialPrimaryPageReferences: events.filter(e => e.primaryEvidence.officialPrimaryPagePresent).length,
    officialPrimaryAttachmentReferences: events.filter(e => e.primaryEvidence.officialPrimaryAttachmentPresent).length,
    officialPeriodicalOnly: events.filter(e => e.primaryEvidence.officialPeriodicalContextOnly).length,
    issuerPrimaryDocumentReferences: events.filter(e => e.primaryEvidence.issuerPrimaryDocumentReferencePresent).length,
    secondaryEventEvidenceOnly: events.filter(e => e.primaryEvidence.status === "secondary_event_evidence_only").length,
    missingEventSpecificEvidence: events.filter(e => e.primaryEvidence.status === "missing_event_specific_evidence").length
  };
  const primaryEvidenceAudit = {
    status: primaryEvidenceCounts.officialPrimaryEventReferences === events.length
      ? "official_primary_reference_present_for_all_events"
      : "official_primary_reference_coverage_incomplete",
    eventCount: events.length,
    ...primaryEvidenceCounts,
    officialPrimaryCoveragePct: events.length
      ? Number((100 * primaryEvidenceCounts.officialPrimaryEventReferences / events.length).toFixed(2))
      : null,
    allEventContentIndependentlyVerified: false,
    warnings: primaryEvidenceCounts.officialPrimaryEventReferences < events.length
      ? ["One or more events lack an event-specific official EGX page or attachment reference; secondary and periodical sources are not equivalent to the original event circular."]
      : ["Official URL references are present for all events, but the audit does not fetch or independently verify their contents."]
  };
  return {
    status: errors.length ? "invalid_register" : "valid_research_register_adjustment_blocked",
    asOf: register.asOf || null,
    totalEvents: events.length,
    unmappedEvents,
    adjustmentReadyEvents: 0,
    automaticAdjustmentEnabled: false,
    primaryEvidenceAudit,
    eventsByType: Object.fromEntries([...new Set(events.map(e => e.type))].map(type => [type, events.filter(e => e.type === type).length])),
    errors,
    events
  };
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
  const input = resolve(arg("--input", "data/reference/corporate-actions-register.json"));
  const output = resolve(arg("--out", "/tmp/egx-corporate-actions-audit.json"));
  const register = JSON.parse(await readFile(input, "utf8"));
  const report = auditCorporateActions(register);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ output, ...report }, null, 2));
  if (report.errors.length) process.exitCode = 1;
}
if (process.argv[1] && new URL(import.meta.url).pathname === resolve(process.argv[1])) main().catch(error => { console.error(error); process.exitCode = 1; });
