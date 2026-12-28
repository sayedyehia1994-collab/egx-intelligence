# EGX primary-page review — 29 December 2026

This is a manual review of six EGX-hosted news pages already referenced by the issuer-event
register. The displayed publication times are recorded in the corresponding register entries as
`primaryPagePublishedAt` with `primaryPageTimestampBasis: EGX_page_display_local_time`. It records page-visible publication timestamps and facts only. It does **not** claim
that the linked attachments were downloaded, hashed, or admitted to clean event studies.

| Register event | EGX page publication time | Page-level observation | Evidence status |
|---|---|---|---|
| RAYA / GPX acquisition | 29 Nov 2026, 11:53 AM | EGX page identifies RAYA and reports preliminary approval for acquisition of 100% of GPX Egypt for USD 145m. The page links a company PDF attachment. | Official page reviewed; attachment bytes not retrieved; quarantined. |
| EFIH / Tamweely share issuance | 13 Dec 2026, 4:01 PM | EGX listing-committee notice states capital increase by EGP 73,041,169 through 146,082,338 shares, 65 EFIH shares per Tamweely share, with database inclusion from 14 Dec 2026. | Official page reviewed; page content is not a retained byte-verification record; quarantined. |
| DGTZ / mandatory delisting process | 8 Dec 2026, 3:59 PM | EGX page says trading resumes from 9 Dec and describes the mandatory-delisting process and inactive-market treatment. | Official page reviewed; not an independent trading-calendar or execution confirmation; quarantined. |
| MILS / CEO resignation | 2 Dec 2026, 6:43 PM | EGX page identifies the CEO resignation and interim operating appointment. It links a company PDF attachment. | Official page reviewed; attachment bytes not retrieved; quarantined. |
| CIRA / cash dividend | 9 Dec 2026, 12:37 PM | EGX page lists coupon 30, EGP 0.5353554899 per share, entitlement end 21 Dec, price-limit move 22 Dec, and payment 24 Dec 2026. | Official page reviewed; PDF attachment bytes not retrieved; quarantined. |
| MLIC / trading debut | 3 Dec 2026, 3:48 PM | EGX page describes the trading debut and the offering: 750m shares, 15% of capital, final price EGP 12.80. | Official page reviewed; publication time alone does not establish the first tradable reaction session; quarantined. |

## Interpretation and next checks

- These timestamps are the publication times displayed on the EGX pages, not proof of when all
  market participants received or could act on the information.
- Do not infer `before_open`, `during_session`, or `after_close` solely from clock time until
  the applicable official session calendar and trading hours are verified for that date.
- Where the EGX page links a company PDF, retain the exact original attachment bytes, calculate
  SHA-256 locally, and pass those bytes through `scripts/verify-source-document.mjs` before
  adding a provenance record.
- Where the announcement text is embedded in the EGX page, capture the original page response
  bytes through an approved, rights-compliant retrieval path. A browser-rendered text extract
  is not a substitute for the original response bytes.
- No event in this review is promoted to byte-verification-record-present. Existing event-study
  quarantine remains unchanged.

## EGX pages reviewed

- RAYA: https://beta.egx.com.eg/ar/news/298722
- EFIH: https://beta.egx.com.eg/ar/news/299392
- DGTZ: https://beta.egx.com.eg/ar/news/299264
- MILS: https://beta.egx.com.eg/ar/news/299003
- CIRA: https://beta.egx.com.eg/ar/news/299299
- MLIC: https://beta.egx.com.eg/en/news/299076
