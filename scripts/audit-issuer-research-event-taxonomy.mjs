import fs from "node:fs";
import path from "node:path";

export function auditIssuerResearchEvents({ issuerEvents, taxonomy, lifecycleCrosswalk, canonicalLedger }) {
  const errors = [];
  const events = issuerEvents.events || [];
  const categories = taxonomy.categories || {};
  const typeMap = taxonomy.eventTypeCategories || {};
  const ids = new Set();
  const categoryCounts = {};
  const records = events.map((event, index) => {
    const label = event.id || "event#" + index;
    if (!event.id || ids.has(event.id)) errors.push(label + ": missing or duplicate event id");
    ids.add(event.id);
    const researchCategory = typeMap[event.type] || null;
    if (!researchCategory) errors.push(label + ": event type is missing from issuer research taxonomy");
    else if (!Object.hasOwn(categories, researchCategory)) errors.push(label + ": research category is undefined");
    if (researchCategory) categoryCounts[researchCategory] = (categoryCounts[researchCategory] || 0) + 1;
    const canonicalLifecycleType = lifecycleCrosswalk.sourceTypeMappings?.issuer_events_register?.[event.type] || null;
    return {
      eventId: event.id || null,
      eventType: event.type || null,
      researchCategory,
      canonicalLifecycleType,
      classification: canonicalLifecycleType ? "research_category_and_lifecycle_crosswalk" : "research_category_only",
      admissionStatus: "research_only_not_admitted"
    };
  });
  const observedTypes = new Set(events.map(event => event.type));
  const taxonomyTypes = new Set(Object.keys(typeMap));
  for (const type of taxonomyTypes) if (!observedTypes.has(type)) errors.push("taxonomy contains an unobserved event type: " + type);
  const canonicalLedgerEmpty = Array.isArray(canonicalLedger.events) && canonicalLedger.events.length === 0;
  if (!canonicalLedgerEmpty) errors.push("research taxonomy audit must not be used to populate the canonical lifecycle ledger");
  const lifecycleMappedRecords = records.filter(record => record.canonicalLifecycleType).length;
  return {
    schemaVersion: "1.0.0",
    status: errors.length ? "invalid_research_taxonomy" : "valid_research_only_taxonomy",
    eventCount: events.length,
    uniqueEventTypes: observedTypes.size,
    categoryCount: Object.keys(categoryCounts).length,
    categoryCounts,
    lifecycleMappedRecords,
    researchCategoryOnlyRecords: records.length - lifecycleMappedRecords,
    canonicalLedgerEmpty,
    admittedRecords: 0,
    errors,
    policy: "Research category assignment does not admit instruments or events and does not authorize source use.",
    records
  };
}

async function main() {
  const readJson = file => JSON.parse(fs.readFileSync(path.resolve(process.cwd(), file), "utf8"));
  const report = auditIssuerResearchEvents({
    issuerEvents: readJson("data/reference/issuer-events-register.json"),
    taxonomy: readJson("data/reference/issuer-research-event-taxonomy.json"),
    lifecycleCrosswalk: readJson("data/reference/canonical-event-intake-crosswalk.json"),
    canonicalLedger: readJson("data/reference/issuer-event-ledger.json")
  });
  const output = process.argv[2] || "/tmp/egx-issuer-research-event-taxonomy-audit.json";
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ output, ...report }, null, 2));
  if (report.errors.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
