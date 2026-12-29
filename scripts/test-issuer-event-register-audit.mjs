import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { auditIssuerEventRegister } from "./audit-issuer-event-register.mjs";
const base = { id:"E1",issuerName:"Issuer",ticker:"TEST",type:"cash_dividend",announcementDate:"2026-12-01",studyDate:"2026-12-02",primaryEvidenceUrl:"https://beta.egx.com.eg/ar/news/1",primaryEvidenceQuality:"official_egx_disclosure" };
const ok = auditIssuerEventRegister({asOf:"2026-12-29",events:[base]});
assert.equal(ok.ok,true);
assert.equal(ok.summary.eventCount,1);
assert.equal(ok.summary.missingByteVerifiedEvidence,1);
const timestamped = auditIssuerEventRegister({asOf:"2026-12-29",events:[{...base,primaryPagePublishedAt:"2026-12-01T10:30:00+02:00",primaryPageTimestampBasis:"EGX_page_display_local_time"}]});
assert.equal(timestamped.ok,true);
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[{...base,primaryPagePublishedAt:"2026-12-01T10:30:00",primaryPageTimestampBasis:"EGX_page_display_local_time"}]}).ok,false);
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[{...base,primaryPagePublishedAt:"2026-12-02T10:30:00+02:00",primaryPageTimestampBasis:"EGX_page_display_local_time"}]}).ok,false);
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[{...base,primaryPagePublishedAt:"2026-12-01T10:30:00+02:00",primaryPageTimestampBasis:"unknown"}]}).ok,false);
assert.ok(ok.warnings.some(x=>x.includes("byte-level source verification record")));
const verified = auditIssuerEventRegister({asOf:"2026-12-29",events:[{
  ...base,
  sourceVerification:{sourceId:"egx_official",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}
}]});
assert.equal(verified.summary.missingByteVerifiedEvidence,0);
const unregisteredIssuerDomain = {...base,primaryEvidenceUrl:"https://example.com/ir",sourceVerification:{sourceId:"issuer_ir",sourceUrl:"https://example.com/ir",publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}};
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[unregisteredIssuerDomain]}).summary.missingByteVerifiedEvidence,1);
const naiveEvidence = {...base,sourceVerification:{sourceId:"egx_official",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00",retrievedAt:"2026-12-01T08:05:00",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}};
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[naiveEvidence]}).summary.missingByteVerifiedEvidence,1);
const spoofedEvidence = {...base,sourceVerification:{sourceId:"news_discovery",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}};
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[spoofedEvidence]}).summary.missingByteVerifiedEvidence,1);
const wrongHostEvidence = {...base,sourceVerification:{sourceId:"egx_official",sourceUrl:"https://example.com/disclosure",publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}};
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[wrongHostEvidence]}).summary.missingByteVerifiedEvidence,1);
const unregisteredEgxSubdomain = {...base,sourceVerification:{sourceId:"egx_official",sourceUrl:"https://other.egx.com.eg/news/1",publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:128}};
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[unregisteredEgxSubdomain]}).summary.missingByteVerifiedEvidence,1);
const emptyBytesEvidence = {...base,sourceVerification:{sourceId:"egx_official",sourceUrl:base.primaryEvidenceUrl,publicationAt:"2026-12-01T08:00:00Z",retrievedAt:"2026-12-01T08:05:00Z",algorithm:"sha256",sha256:"a".repeat(64),byteLength:0}};
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[emptyBytesEvidence]}).summary.missingByteVerifiedEvidence,1);

assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[base,base]}).ok,false);
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[{...base,studyDate:"2026-11-30"}]}).ok,false);
assert.equal(auditIssuerEventRegister({asOf:"2026-12-29",events:[{...base,primaryEvidenceUrl:"http://example.com"}]}).ok,false);
const mediated = auditIssuerEventRegister({asOf:"2026-12-29",events:[{...base,primaryEvidenceQuality:"exchange_disclosure_republished_by_market_news_service",ticker:null,announcementTiming:"unknown",adjustmentStatus:"price_basis_pending"}]});
assert.equal(mediated.ok,true);
assert.ok(mediated.warnings.some(x=>x.includes("republished or mediated")));
assert.ok(mediated.warnings.some(x=>x.includes("mapping unavailable")));
assert.ok(mediated.warnings.some(x=>x.includes("timing unknown")));
assert.ok(mediated.warnings.some(x=>x.includes("price basis pending")));
const sourceRegister = JSON.parse(await readFile(new URL("../data/reference/issuer-events-register.json", import.meta.url), "utf8"));
const mntHalan = sourceRegister.events.find(event => event.id === "MNT-Halan-ipo-trading-debut-2026-10-20");
assert.equal(mntHalan?.ticker, "HALN", "MNT-Halan must use the official EGX ticker, not remain unmapped.");
assert.equal(mntHalan?.tickerEvidenceUrl, "https://beta.egx.com.eg/en/news/294657");
assert.match(mntHalan?.tickerEvidenceQuality || "", /EGS59231C018/);
assert.equal(mntHalan?.primaryEvidenceUrl, "https://beta.egx.com.eg/ar/news/296252", "Trading-debut evidence must remain separate from ticker-identity evidence.");
assert.match(mntHalan?.notes || "", /no HALN price history/i, "Ticker identity must not imply that historical price coverage exists.");
console.log("Issuer event register audit PASS: identity, dates, URLs, duplicate detection, and research quarantine warnings.");
