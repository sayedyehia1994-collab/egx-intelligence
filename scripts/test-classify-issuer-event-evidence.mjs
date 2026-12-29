import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { classifyIssuerEvents, parseClassifierArguments } from "./classify-issuer-event-evidence.mjs";

const base = {
  id: "E1", ticker: "TEST", type: "cash_dividend",
  primaryEvidenceQuality: "official_egx_disclosure",
  primaryEvidenceUrl: "https://beta.egx.com.eg/ar/news/fixture",
  announcementTiming: "after_close"
};
const report = classifyIssuerEvents({asOf:"2026-12-29",events:[
  base,
  {...base,id:"E2",primaryEvidenceQuality:"exchange_disclosure_republished_by_market_news_service"},
  {...base,id:"E3",primaryEvidenceQuality:"market_commentary"},
  {...base,id:"E4",primaryEvidenceQuality:""},
  {...base,id:"E5",sourceVerification:{
    sourceId:"egx_official",sourceUrl:base.primaryEvidenceUrl,
    publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",
    algorithm:"sha256",sha256:"a".repeat(64),byteLength:128
  }}
]});
assert.equal(report.eventCount,5);
assert.equal(report.counts.primary_candidate_awaiting_original_bytes,1);
assert.equal(report.counts.republished_or_unverified,1);
assert.equal(report.counts.secondary_discovery,1);
assert.equal(report.counts.insufficient_evidence,1);
assert.equal(report.counts.byte_verification_record_present,1);
const naiveTimestamp = classifyIssuerEvents({events:[{...base,id:"E6",sourceVerification:{sourceId:"egx_official",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00",retrievedAt:"2026-12-01T08:05:00",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}}]});
assert.equal(naiveTimestamp.counts.byte_verification_record_present,0);
assert.equal(naiveTimestamp.counts.primary_candidate_awaiting_original_bytes,1);
const spoofedSource = classifyIssuerEvents({events:[{...base,id:"E7",sourceVerification:{sourceId:"news_discovery",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}}]});
assert.equal(spoofedSource.counts.byte_verification_record_present,0);
assert.equal(spoofedSource.counts.primary_candidate_awaiting_original_bytes,1);
const wrongOfficialHost = classifyIssuerEvents({events:[{...base,id:"E8",sourceVerification:{sourceId:"egx_official",sourceUrl:"https://example.com/disclosure",publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}}]});
assert.equal(wrongOfficialHost.counts.byte_verification_record_present,0);
assert.equal(wrongOfficialHost.counts.primary_candidate_awaiting_original_bytes,1);
const unregisteredEgxSubdomain = classifyIssuerEvents({events:[{...base,id:"E10",sourceVerification:{sourceId:"egx_official",sourceUrl:"https://other.egx.com.eg/ar/news/1",publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}}]});
assert.equal(unregisteredEgxSubdomain.counts.byte_verification_record_present,0);
const emptyBytesRecord = classifyIssuerEvents({events:[{...base,id:"E11",sourceVerification:{sourceId:"egx_official",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:0}}]});
assert.equal(emptyBytesRecord.counts.byte_verification_record_present,0);
const missingExpectedUrl = classifyIssuerEvents({events:[{...base,id:"E12",primaryEvidenceUrl:null,sourceVerification:{sourceId:"egx_official",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}}]});
assert.equal(missingExpectedUrl.counts.byte_verification_record_present,0);

assert.deepEqual(parseClassifierArguments(["alternate.json"]),{input:"alternate.json",output:null});
assert.deepEqual(parseClassifierArguments(["alternate.json","--out","/tmp/report.json"]),{input:"alternate.json",output:"/tmp/report.json"});

const unregisteredIssuerDomain = classifyIssuerEvents({events:[{...base,id:"E9",sourceVerification:{sourceId:"issuer_ir",sourceUrl:"https://example.com/ir",publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}}]});
assert.equal(unregisteredIssuerDomain.counts.byte_verification_record_present,0);
assert.equal(classifyIssuerEvents({events:[{...base,sourceVerification:{...base.sourceVerification,sha256:"bad"}}]}).counts.primary_candidate_awaiting_original_bytes,1);
const flags = classifyIssuerEvents({events:[{...base,ticker:null,announcementTiming:"unknown",adjustmentStatus:"price_basis_pending"}]});
assert.deepEqual(flags.events[0].flags.sort(),["missing_or_unknown_timing","missing_ticker","pending_adjustment"]);
const register = JSON.parse(await readFile("data/reference/issuer-events-register.json","utf8"));
const actual = classifyIssuerEvents(register);
assert.equal(actual.eventCount,register.events.length);
assert.equal(actual.counts.byte_verification_record_present,0,"unverified register must not admit events");
assert.equal(actual.counts.republished_or_unverified,7);
assert.equal(actual.flagCounts.missing_ticker,0,"MNT-Halan now has an official HALN.CA identity mapping.");
const mntHalan = actual.events.find(event => event.id === "MNT-Halan-ipo-trading-debut-2026-10-20");
assert.equal(mntHalan?.ticker,"HALN");
assert.equal(mntHalan?.tickerEvidenceUrl,"https://beta.egx.com.eg/en/news/294657");
assert.equal(actual.flagCounts.pending_adjustment,4);
console.log("Issuer event evidence classification PASS: conservative evidence classes, byte verification, and independent quarantine flags.");
