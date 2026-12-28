import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const d = JSON.parse(await readFile("data/reference/egx-stamp-duty-execution-costs.json", "utf8"));
if (d.legalBasis.law !== "153/2026" || d.effectiveFrom !== "2026-07-29") throw new Error("Unexpected stamp-duty legal basis/effective date");
if (d.stampDuty.ordinary.buyerBps !== 5 || d.stampDuty.ordinary.sellerBps !== 5) throw new Error("Ordinary stamp duty mismatch");
if (d.stampDuty.sameDayRoundTrip.buyerBps !== 2.5 || d.stampDuty.sameDayRoundTrip.sellerBps !== 2.5) throw new Error("Same-day stamp duty mismatch");
const result = {
 schemaVersion: d.schemaVersion, asOf: d.asOf, status: d.status, effectiveFrom: d.effectiveFrom,
 law: d.legalBasis.law,
 ordinary: { buyerBps: d.stampDuty.ordinary.buyerBps, sellerBps: d.stampDuty.ordinary.sellerBps, roundTripStampDutyBps: d.stampDuty.ordinary.buyerBps + d.stampDuty.ordinary.sellerBps },
 sameDay: { buyerBps: d.stampDuty.sameDayRoundTrip.buyerBps, sellerBps: d.stampDuty.sameDayRoundTrip.sellerBps, roundTripStampDutyBps: d.stampDuty.sameDayRoundTrip.buyerBps + d.stampDuty.sameDayRoundTrip.sellerBps },
 marketMakerExemption: d.stampDuty.marketMakerExemption,
 investmentFundUnitsExcluded: d.stampDuty.investmentFundUnitsExcluded,
 unverifiedCostClasses: d.unknownOrBrokerSpecific.length,
 guardrails: d.simulationGuardrails
};
const i = process.argv.indexOf("--out");
if (i >= 0) await writeFile(resolve(process.argv[i + 1]), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
