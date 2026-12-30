import assert from "node:assert/strict";
import { auditCorporateActionMappingEvidence } from "./audit-corporate-action-mapping-evidence.mjs";

const makeEvent = (id, url, mappingStatus = "verified") => ({
  id,
  instrument: { ticker: "TEST", mappingStatus, mappingEvidenceUrl: url }
});
const report = auditCorporateActionMappingEvidence({
  events: [
    makeEvent("EGX_OFFICIAL_UNREVIEWED", "https://beta.egx.com.eg/ar/news/123"),
    { ...makeEvent("EGX_OFFICIAL_EXACT", "https://beta.egx.com.eg/ar/news/124"), instrument: { ticker: "EGXEXACT", isin: "EGS123456789", mappingStatus: "verified", mappingEvidenceUrl: "https://beta.egx.com.eg/ar/news/124", mappingEvidenceQuality: "explicit_isin_ticker_pair", mappingEvidenceReview: { reviewedAt: "2026-12-30", method: "manual_content_review_of_official_egx_disclosure", assertedIsin: "EGS123456789", assertedReutersCode: "EGXEXACT.CA", reviewedEvidenceUrl: "https://beta.egx.com.eg/ar/news/124" } } },
    { ...makeEvent("MISSREVIEW", "https://beta.egx.com.eg/ar/news/125"), instrument: { ticker: "MISSREVIEW", isin: "EGS123456780", mappingStatus: "verified", mappingEvidenceUrl: "https://beta.egx.com.eg/ar/news/125", mappingEvidenceQuality: "explicit_isin_ticker_pair" } },
    makeEvent("SECONDARY_SIGMA", "https://www.sigma-cap.com/main/news_page_exact?newsId=1"),
    makeEvent("SECONDARY_OKAZ", "https://okazinvest.com/okaz/newDetails.aspx?id=1"),
    makeEvent("UNKNOWN_HOST", "https://issuer-example.invalid/investor-relations"),
    makeEvent("NOT_CLAIMED", "https://www.sigma-cap.com/main/news_page_exact?newsId=2", "provisional"),
    { ...makeEvent("PROVISIONALSECONDARY", "https://www.sigma-cap.com/main/news_page_exact?newsId=3", "provisional_secondary"), instrument: { ticker: "PROVISIONALSECONDARY", mappingStatus: "provisional_secondary", mappingEvidenceUrl: "https://www.sigma-cap.com/main/news_page_exact?newsId=3", mappingReviewReason: "primary pair evidence pending" } }
  ]
});
assert.equal(report.status, "blocked");
assert.equal(report.verifiedMappingClaims, 6);
assert.equal(report.blockingCount, 5);
assert.equal(report.reviewCount, 1, "only explicitly provisional mappings remain review-only");
assert.equal(report.findings.find(item => item.eventId === "EGX_OFFICIAL_UNREVIEWED").severity, "block",
  "a verified mapping without explicit official pair evidence must be blocked");
assert.equal(report.findings.find(item => item.eventId === "UNKNOWN_HOST").severity, "block",
  "a verified mapping from an unclassified host must be blocked");
assert.equal(report.findings.some(item => item.eventId === "EGX_OFFICIAL_EXACT"), false);
assert.equal(report.findings.find(item => item.eventId === "MISSREVIEW").status, "OFFICIAL_MAPPING_REVIEW_METADATA_INVALID");
assert.equal(report.findings.find(item => item.eventId === "EGX_OFFICIAL_UNREVIEWED").status, "OFFICIAL_SOURCE_CONTENT_REVIEW_REQUIRED");
assert.equal(report.findings.some(item => item.eventId === "NOT_CLAIMED"), false);
assert.equal(report.findings.find(item => item.eventId === "PROVISIONALSECONDARY").status, "PROVISIONAL_MAPPING_REQUIRES_PRIMARY_IDENTITY_EVIDENCE");
assert.equal(report.findings.find(item => item.eventId === "SECONDARY_SIGMA").status, "SECONDARY_MAPPING_EVIDENCE_CANNOT_SUPPORT_VERIFIED_STATUS");
assert.equal(report.findings.find(item => item.eventId === "UNKNOWN_HOST").status, "MAPPING_EVIDENCE_REQUIRES_SOURCE_CLASS_REVIEW");

assert.throws(() => auditCorporateActionMappingEvidence({}), /events\[\]/);
const invalid = auditCorporateActionMappingEvidence({ events: [makeEvent("BAD_URL", "not-a-url")] });
assert.equal(invalid.status, "blocked");
assert.equal(invalid.findings[0].status, "MAPPING_EVIDENCE_URL_INVALID");

const malformedIdentifier = auditCorporateActionMappingEvidence({
  events: [{
    id: "MALFORMED_IDENTIFIER",
    instrument: {
      ticker: "BAD.CA",
      isin: "NOT-AN-ISIN",
      mappingStatus: "verified",
      mappingEvidenceUrl: "https://beta.egx.com.eg/ar/news/127",
      mappingEvidenceQuality: "explicit_isin_ticker_pair",
      mappingEvidenceReview: {
        reviewedAt: "2026-12-30",
        method: "manual_content_review_of_official_egx_disclosure",
        assertedIsin: "NOT-AN-ISIN",
        assertedReutersCode: "BAD.CA",
        reviewedEvidenceUrl: "https://beta.egx.com.eg/ar/news/127"
      }
    }
  }]
});
assert.equal(malformedIdentifier.blockingCount, 1, "malformed identifiers must block official mapping claims");
assert.equal(malformedIdentifier.findings[0].status, "OFFICIAL_MAPPING_INSTRUMENT_IDENTIFIER_INVALID");

const makeReviewedClaim = reviewedAt => ({
  id: "DATEVALID",
  instrument: {
    ticker: "DATEVALID",
    isin: "EGS123456789",
    mappingStatus: "verified",
    mappingEvidenceUrl: "https://beta.egx.com.eg/ar/news/126",
    mappingEvidenceQuality: "explicit_isin_ticker_pair",
    mappingEvidenceReview: {
      reviewedAt,
      method: "manual_content_review_of_official_egx_disclosure",
      assertedIsin: "EGS123456789",
      assertedReutersCode: "DATEVALID.CA",
      reviewedEvidenceUrl: "https://beta.egx.com.eg/ar/news/126"
    }
  }
});
const impossibleDate = auditCorporateActionMappingEvidence({ events: [makeReviewedClaim("2026-02-31")] });
assert.equal(impossibleDate.blockingCount, 1, "impossible calendar dates must block verified mapping claims");
assert.equal(impossibleDate.findings[0].status, "OFFICIAL_MAPPING_REVIEW_METADATA_INVALID");
const leapDate = auditCorporateActionMappingEvidence({ events: [makeReviewedClaim("2024-02-29")] });
assert.equal(leapDate.status, "clear", "valid Gregorian leap dates must remain admissible");

console.log(JSON.stringify({ status: "pass", cases: ["official-egx-host", "secondary-host-block", "unknown-host-review", "non-verified-mapping-ignored", "invalid-url", "invalid-register", "impossible-review-date-block", "valid-leap-date", "malformed-official-identifiers-block"] }));
