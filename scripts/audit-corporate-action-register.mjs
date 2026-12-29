import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const ALLOWED_TYPES = new Set(["cash_dividend","extraordinary_cash_dividend","stock_dividend","stock_split","reverse_stock_split","right_issue","capital_increase_unclassified","capital_decrease","demerger","rebranding","symbol_change"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISIN_RE = /^EGS[A-Z0-9]{9}$/;

function isValidCalendarDate(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function collectDateFieldErrors(value, path, errors) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectDateFieldErrors(item, `${path}[${index}]`, errors));
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    const childPath = `${path}.${key}`;
    if (/(date|cutoff|through)$/i.test(key) && child !== null && child !== undefined && !isValidCalendarDate(child)) {
      errors.push(`${childPath}: must be a real calendar date in YYYY-MM-DD format`);
    } else if (child && typeof child === "object") {
      collectDateFieldErrors(child, childPath, errors);
    }
  }
}

export function auditCorporateActions(register) {
  const errors = [];
  if (!register || register.schemaVersion !== 1 || !Array.isArray(register.events)) {
    return { status: "invalid_register", errors: ["schemaVersion 1 and events array are required"], totalEvents: 0, unmappedEvents: 0, adjustmentReadyEvents: 0, events: [] };
  }
  const seen = new Set();
  const events = register.events.map((event, index) => {
    const prefix = `events[${index}]`;
    if (!event.id || seen.has(event.id)) errors.push(`${prefix}: missing or duplicate id`);
    seen.add(event.id);
    if (!event.instrument?.name) errors.push(`${prefix}: instrument name is required`);
    if (event.instrument?.isin && !ISIN_RE.test(event.instrument.isin)) errors.push(`${prefix}: invalid EGX ISIN format`);
    collectDateFieldErrors(event, prefix, errors);
    if (!isValidCalendarDate(event.reportedDate)) errors.push(`${prefix}: reportedDate must be a real calendar date in YYYY-MM-DD format`);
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
      mappingStatus: event.instrument?.mappingStatus || "missing"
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
