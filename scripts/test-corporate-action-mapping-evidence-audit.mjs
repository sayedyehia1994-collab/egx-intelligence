import assert from "node:assert/strict";
import { auditCorporateActionMappingEvidence } from "./audit-corporate-action-mapping-evidence.mjs";

const makeEvent = (id, url, mappingStatus = "verified") => ({
  id,
  instrument: { ticker: id, mappingStatus, mappingEvidenceUrl: url }
});
const report = auditCorporateActionMappingEvidence({
  events: [
    makeEvent("EGX_OFFICIAL", "https://beta.egx.com.eg/ar/news/123"),
    makeEvent("SECONDARY_SIGMA", "https://www.sigma-cap.com/main/news_page_exact?newsId=1"),
    makeEvent("SECONDARY_OKAZ", "https://okazinvest.com/okaz/newDetails.aspx?id=1"),
    makeEvent("UNKNOWN_HOST", "https://issuer-example.invalid/investor-relations"),
    makeEvent("NOT_CLAIMED", "https://www.sigma-cap.com/main/news_page_exact?newsId=2", "provisional")
  ]
});
assert.equal(report.status, "blocked");
assert.equal(report.verifiedMappingClaims, 4);
assert.equal(report.blockingCount, 2);
assert.equal(report.reviewCount, 1);
assert.equal(report.findings.some(item => item.eventId === "EGX_OFFICIAL"), false);
assert.equal(report.findings.some(item => item.eventId === "NOT_CLAIMED"), false);
assert.equal(report.findings.find(item => item.eventId === "SECONDARY_SIGMA").status, "SECONDARY_MAPPING_EVIDENCE_CANNOT_SUPPORT_VERIFIED_STATUS");
assert.equal(report.findings.find(item => item.eventId === "UNKNOWN_HOST").status, "MAPPING_EVIDENCE_REQUIRES_SOURCE_CLASS_REVIEW");

assert.throws(() => auditCorporateActionMappingEvidence({}), /events\[\]/);
const invalid = auditCorporateActionMappingEvidence({ events: [makeEvent("BAD_URL", "not-a-url")] });
assert.equal(invalid.status, "blocked");
assert.equal(invalid.findings[0].status, "MAPPING_EVIDENCE_URL_INVALID");

console.log(JSON.stringify({ status: "pass", cases: ["official-egx-host", "secondary-host-block", "unknown-host-review", "non-verified-mapping-ignored", "invalid-url", "invalid-register"] }));
