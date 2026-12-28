import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const d=JSON.parse(await readFile("data/reference/egx-treasury-share-lifecycle.json","utf8"));
assert.equal(d.notices.length,12);
const byIssuer={};
for(const n of d.notices)byIssuer[n.issuer]=(byIssuer[n.issuer]??0)+1;
const out={
 asOf:d.asOf,
 status:d.status,
 regulatoryVersion:d.regulatorySource.consolidatedVersionDate,
 ruleChecks:{
  minimumHoldingMonths:d.regulatorySource.rules.minimumHoldingMonths,
  maximumHoldingMonths:d.regulatorySource.rules.maximumHoldingMonths,
  maximumTreasurySharesPctOfListedShares:d.regulatorySource.rules.maximumTreasurySharesPctOfListedShares,\n  maximumOpenMarketExecutionWindowCalendarMonths:d.regulatorySource.rules.openMarket.maximumExecutionWindowCalendarMonths,
  ownResourcesOnly:true,
  dailyExecutionDisclosure:true,
  quarterlyTreasuryShareDisclosure:true,
  capitalReductionRegistrationDeadlineMonths:d.regulatorySource.rules.capitalReductionRegistrationDeadlineMonthsAfterExtraordinaryGeneralAssembly
 },
 noticeCount:d.notices.length,
 issuerNoticeCounts:byIssuer,
 noticesWithUnverifiedQuantities:d.notices.filter(x=>x.transactionDetails.quantity===null).length,
 verifiedCapitalReductionEvents:d.capitalReductionEvents.length,
 limitations:d.limitations,
 policy:"regulatory_and_notice_metadata_audit_only_no_position_or_signal_inference"
};
const oi=process.argv.indexOf("--out");
if(oi>=0)await writeFile(resolve(process.argv[oi+1]),JSON.stringify(out,null,2)+"\n");
console.log(JSON.stringify(out,null,2));
