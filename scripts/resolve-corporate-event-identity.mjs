import { resolveInstrumentIdentity } from "./validate-temporal-instrument-identity.mjs";

/** Resolve a corporate-action ticker/ISIN pair against the identity effective on the event session and known at review time. Identity linkage never admits event evidence or prices. */
export function resolveCorporateEventIdentity(event, identityLedger, decisionAt = event?.identityDecisionAt) {
  const ticker = event?.instrument?.ticker;
  const reutersCode = event?.instrument?.reutersCode;
  const eventIsin = event?.instrument?.isin;
  // Publication/reporting time is not an effective date. Never use reportedDate
  // as a substitute: each event type must carry its actual effective-session anchor.
  const sessionDate = event?.effectiveSession ?? event?.terms?.listingAndTradingEffectiveDate ??
    event?.terms?.splitEffectiveDate ?? event?.terms?.exDividendDate ??
    event?.terms?.exRightDate ?? event?.terms?.priceAdjustmentDate;
  if (!ticker || !reutersCode || !eventIsin || !sessionDate || !decisionAt) {
    return { status: "CORPORATE_EVENT_IDENTITY_EVIDENCE_INCOMPLETE", eligible: false,
      reason: "ticker label, explicit Reuters code, event ISIN, effective session, and timezone-aware identityDecisionAt are required" };
  }
  let resolution;
  try {
    resolution = resolveInstrumentIdentity(identityLedger, { reutersCode, sessionDate, decisionAt });
  } catch (error) {
    return { status: "CORPORATE_EVENT_IDENTITY_LEDGER_INVALID", eligible: false, reason: error.message };
  }
  if (!resolution.identityResolved) {
    return { status: "CORPORATE_EVENT_IDENTITY_UNRESOLVED", eligible: false,
      eventId: event.id ?? null, ticker, reutersCode, eventIsin, sessionDate, decisionAt,
      identityStatus: resolution.status, reason: resolution.reason };
  }
  if (resolution.canonical_instrument_id !== eventIsin) {
    return { status: "CORPORATE_EVENT_IDENTITY_MISMATCH", eligible: false,
      eventId: event.id ?? null, ticker, reutersCode, eventIsin, ledgerIsin: resolution.canonical_instrument_id,
      sessionDate, decisionAt, identityRecordId: resolution.identity_record_id,
      reason: "The event register ISIN does not match the bitemporal identity effective for this ticker and decision time." };
  }
  return { status: "CORPORATE_EVENT_IDENTITY_LINKED_BYTE_VERIFICATION_REQUIRED", eligible: false,
    identityLinked: true, eventId: event.id ?? null, ticker, reutersCode, eventIsin, sessionDate, decisionAt,
    identityRecordId: resolution.identity_record_id, identityEvidence: resolution.evidence,
    reason: "Ticker and ISIN match the bitemporal identity; source-byte verification, event admission, and independent data-rights gates remain mandatory." };
}
