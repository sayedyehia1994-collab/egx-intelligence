# Corporate Action Primary-Evidence Coverage

## Purpose

The corporate-action register audit checks whether each event has an event-specific official EGX page or attachment reference. This is a provenance-coverage diagnostic, not proof that the linked document's contents were fetched, authenticated, or reconciled to the price vendor.

## Evidence classes

- \`official_primary_event_page_reference_present\`: \`primaryEvidenceUrl\` uses HTTPS on \`egx.com.eg\` or a subdomain.
- \`official_primary_attachment_reference_present\`: no official event page is supplied, but \`primaryAttachmentUrl\` uses an official EGX host.
- \`official_periodical_reference_only\`: the event's reported date falls inside the date range of an official EGX periodical, but no event-specific primary page or attachment is registered.
- \`secondary_event_evidence_only\`: an event-specific non-EGX evidence URL exists, but no event-specific official primary reference is registered.
- \`missing_event_specific_evidence\`: none of the above references is available.

Lookalike domains, non-HTTPS URLs, and arbitrary mentions of EGX are not counted as official references.

## Current register interpretation

The current seven-event register has five event-specific official primary URL references (71.43%). One event is supported only by the official November 2026 periodical plus a secondary reproduction, and one 2025 event has only secondary event-specific evidence. The audit reports these gaps without invalidating the research register.

## Safety boundary

- \`allEventContentIndependentlyVerified\` is always false: this audit checks URL host/reference presence only.
- \`adjustmentReadyEvents\` remains zero and \`automaticAdjustmentEnabled\` remains false.
- Official evidence coverage is not equivalent to a confirmed ex-date, complete action terms, raw-versus-adjusted vendor basis, or an approved historical price adjustment.
- A missing official source is a research blocker to reconcile, not permission to infer dates or synthesize a price adjustment.
