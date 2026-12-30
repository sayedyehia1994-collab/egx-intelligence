import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { isValidEgyptianIsin } from "./reconcile-ticker-identities.mjs";

const ALLOWED_TYPES = new Set(["cash_dividend","extraordinary_cash_dividend","stock_dividend","stock_split","reverse_stock_split","rights_issue","capital_increase_unclassified","capital_decrease","demerger","rebranding","symbol_change"]);
const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
};

const positive = value => typeof value === "number" && Number.isFinite(value) && value > 0;

export function assessCorporateActionTerms(event) {
  const terms = event?.terms || {};
  const missing = [];
  if (["cash_dividend", "extraordinary_cash_dividend"].includes(event?.type)) {
    if (terms.currency !== "EGP") missing.push("currency_EGP");
    if (!positive(terms.cashPerShareEgp)) missing.push("cashPerShareEgp");
    if (!validDate(terms.exDividendDate)) missing.push("explicit_exDividendDate");
    if (!validDate(terms.paymentDate)) missing.push("paymentDate");
    return { status: missing.length ? "blocked_incomplete_cash_dividend_terms" : "terms_complete_diagnostic_only", missing, diagnosticTermsComplete: missing.length === 0, automaticAdjustmentEligible: false };
  }
  if (event?.type === "stock_dividend") {
    if (!positive(terms.postActionSharesPerPreActionShare)) missing.push("postActionSharesPerPreActionShare");
    if (!validDate(terms.exDividendDate) && !validDate(terms.priceAdjustmentDate)) missing.push("explicit_ex_or_price_adjustment_date");
    const ambiguousRatio = !positive(terms.postActionSharesPerPreActionShare);
    return { status: ambiguousRatio ? "blocked_ambiguous_share_ratio_semantics" : missing.length ? "blocked_missing_stock_dividend_terms" : "terms_complete_diagnostic_only", missing, diagnosticTermsComplete: missing.length === 0, automaticAdjustmentEligible: false };
  }
  if (["stock_split", "reverse_stock_split"].includes(event?.type)) {
    if (!positive(terms.postActionSharesPerPreActionShare)) missing.push("postActionSharesPerPreActionShare");
    if (!validDate(terms.splitEffectiveDate)) missing.push("splitEffectiveDate");
    const ambiguousRatio = !positive(terms.postActionSharesPerPreActionShare);
    return { status: ambiguousRatio ? "blocked_ambiguous_share_ratio_semantics" : missing.length ? "blocked_missing_split_terms" : "terms_complete_diagnostic_only", missing, diagnosticTermsComplete: missing.length === 0, automaticAdjustmentEligible: false };
  }
  if (event?.type === "rights_issue") {
    if (!validDate(terms.exRightDate)) missing.push("exRightDate");
    if (!positive(terms.subscriptionPriceEgp)) missing.push("subscriptionPriceEgp");
    if (!positive(terms.rightsPerExistingShare)) missing.push("rightsPerExistingShare");
    if (typeof terms.unsubscribedRightsTreatment !== "string" || !terms.unsubscribedRightsTreatment.trim()) missing.push("unsubscribedRightsTreatment");
    if (!positive(terms.referencePriceBeforeExRightEgp)) missing.push("referencePriceBeforeExRightEgp");
    return { status: missing.length ? "blocked_incomplete_rights_issue_terms" : "terms_complete_diagnostic_only", missing, diagnosticTermsComplete: missing.length === 0, automaticAdjustmentEligible: false };
  }
  if (event?.type === "capital_increase_unclassified") {
    return { status: "non_price_capital_or_share_count_event", missing: [], diagnosticTermsComplete: false, automaticAdjustmentEligible: false };
  }
  return { status: "non_price_identity_or_corporate_event", missing: [], diagnosticTermsComplete: false, automaticAdjustmentEligible: false };
}


export function auditCorporateActions(register) {
  const errors = [];
  const warnings = [];
  if (!register || register.schemaVersion !== 1 || !Array.isArray(register.events)) {
    return { status: "invalid_register", errors: ["schemaVersion 1 and events array are required"], totalEvents: 0, unmappedEvents: 0, adjustmentReadyEvents: 0, events: [] };
  }
  const seen = new Set();
  const events = register.events.map((event, index) => {
    const prefix = `events[${index}]`;
    if (!event.id || seen.has(event.id)) errors.push(`${prefix}: missing or duplicate id`);
    seen.add(event.id);
    if (!event.instrument?.name) errors.push(`${prefix}: instrument name is required`);
    if (event.instrument?.isin && !isValidEgyptianIsin(event.instrument.isin)) errors.push(`${prefix}: invalid Egyptian ISIN checksum or format`);
    if (!validDate(event.reportedDate)) errors.push(`${prefix}: reportedDate must be a real Gregorian YYYY-MM-DD date`);
    if (!ALLOWED_TYPES.has(event.type)) errors.push(`${prefix}: unsupported event type`);
    if (!event.sourceUrl || !event.sourceUrl.startsWith("https://")) errors.push(`${prefix}: https sourceUrl is required`);
    if (!event.dateSemantics) errors.push(`${prefix}: dateSemantics must explain the reported date`);
    if (!event.adjustmentStatus || event.adjustmentStatus === "approved") errors.push(`${prefix}: automatic adjustment must remain blocked pending reconciliation`);
    if (event.instrument?.mappingStatus === "verified" && !event.instrument?.ticker) errors.push(`${prefix}: verified mapping requires ticker`);
    if (event.instrument?.mappingStatus === "verified" && !event.instrument?.mappingEvidenceUrl?.startsWith("https://")) errors.push(`${prefix}: verified mapping requires source evidence URL`);
    let mappingEvidenceAssessment = "not_assessed";
    if (event.instrument?.mappingStatus === "verified" && event.instrument?.mappingEvidenceUrl) {
      let host = null;
      try { host = new URL(event.instrument.mappingEvidenceUrl).hostname.toLowerCase(); } catch {}
      const officialEgxHost = ["egx.com.eg", "www.egx.com.eg", "beta.egx.com.eg"].includes(host);
      mappingEvidenceAssessment = officialEgxHost
        ? "official_egx_host_metadata_only_bytes_unverified"
        : "non_official_reference_not_primary_identity_proof";
      warnings.push(`${prefix}: ${mappingEvidenceAssessment}`);
    }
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
      mappingEvidenceAssessment,
      termsAssessment: assessCorporateActionTerms(event)
    };
  });
  const unmappedEvents = events.filter(e => !e.ticker || e.mappingStatus !== "verified").length;
  return {
    status: errors.length ? "invalid_register" : "valid_research_register_adjustment_blocked",
    asOf: register.asOf || null,
    totalEvents: events.length,
    unmappedEvents,
    adjustmentReadyEvents: 0,
    automaticAdjustmentEnabled: false,
    eventsByType: Object.fromEntries([...new Set(events.map(e => e.type))].map(type => [type, events.filter(e => e.type === type).length])),
    termsAssessmentCounts: Object.fromEntries([...new Set(events.map(e => e.termsAssessment.status))].map(status => [status, events.filter(e => e.termsAssessment.status === status).length])),
    errors,
    warnings,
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
