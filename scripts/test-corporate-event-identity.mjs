import assert from "node:assert/strict";
import { resolveCorporateEventIdentity } from "./resolve-corporate-event-identity.mjs";
const evidence = { source_url:"https://beta.egx.com.eg/en/listed/stocks", captured_at:"2026-01-02T09:00:00+02:00", capture_sha256:"a".repeat(64) };
const oldEpoch = { record_id:"ABUK-OLD", reuters_code:"ABUK.CA", isin:"EGS38191C010", canonical_instrument_id:"EGS38191C010", valid_from:"2010-01-01", valid_to_exclusive:"2020-01-01", known_from:"2026-01-02T09:00:00+02:00", known_to_exclusive:null, evidence };
const newEpoch = { ...oldEpoch, record_id:"ABUK-NEW", isin:"EGS38192C018", canonical_instrument_id:"EGS38192C018", valid_from:"2020-01-01", valid_to_exclusive:null };
const ledger = { schema_version:"1.0.0", records:[oldEpoch,newEpoch] };
const event = { id:"fixture-event", instrument:{ticker:"ABUK",reutersCode:"ABUK.CA",isin:"EGS38191C010"}, reportedDate:"2019-12-31", effectiveSession:"2019-12-31", identityDecisionAt:"2026-01-03T10:00:00+02:00" };
const linked = resolveCorporateEventIdentity(event,ledger);
assert.equal(linked.status,"CORPORATE_EVENT_IDENTITY_LINKED_BYTE_VERIFICATION_REQUIRED");
assert.equal(linked.identityRecordId,"ABUK-OLD");
assert.equal(linked.eligible,false,"identity linkage must not imply event admission or price eligibility");
const wrongIsin = resolveCorporateEventIdentity({...event,instrument:{...event.instrument,isin:"EGS38192C018"}},ledger);
assert.equal(wrongIsin.status,"CORPORATE_EVENT_IDENTITY_MISMATCH","ticker match must not override ISIN mismatch for the effective epoch");
const boundary = resolveCorporateEventIdentity({...event,instrument:{ticker:"ABUK",reutersCode:"ABUK.CA",isin:"EGS38192C018"},reportedDate:"2020-01-01",effectiveSession:"2020-01-01"},ledger);
assert.equal(boundary.status,"CORPORATE_EVENT_IDENTITY_LINKED_BYTE_VERIFICATION_REQUIRED");
assert.equal(boundary.identityRecordId,"ABUK-NEW","exact half-open boundary belongs to the new identity epoch");
const beforeKnowledge = resolveCorporateEventIdentity({...event,identityDecisionAt:"2026-01-01T10:00:00+02:00"},ledger);
assert.equal(beforeKnowledge.status,"CORPORATE_EVENT_IDENTITY_UNRESOLVED","identity cannot be used before its evidence was known");
assert.equal(resolveCorporateEventIdentity({...event,identityDecisionAt:undefined},ledger).status,"CORPORATE_EVENT_IDENTITY_EVIDENCE_INCOMPLETE");
assert.equal(resolveCorporateEventIdentity({...event,instrument:{ticker:"ABUK",isin:"EGS38191C010"}},ledger).status,"CORPORATE_EVENT_IDENTITY_EVIDENCE_INCOMPLETE",
  "display ticker must not be assumed to be the Reuters instrument code");
assert.equal(resolveCorporateEventIdentity({...event,effectiveSession:"2009-12-31"},ledger).status,"CORPORATE_EVENT_IDENTITY_UNRESOLVED");
assert.equal(resolveCorporateEventIdentity({...event,effectiveSession:undefined,terms:{exRightDate:"2019-12-31"}},ledger).status,
  "CORPORATE_EVENT_IDENTITY_LINKED_BYTE_VERIFICATION_REQUIRED",
  "rights events resolve against their explicit ex-right effective date");
assert.equal(resolveCorporateEventIdentity({...event,effectiveSession:undefined,terms:{},reportedDate:"2019-12-31"},ledger).status,
  "CORPORATE_EVENT_IDENTITY_EVIDENCE_INCOMPLETE",
  "publication/report date must never be substituted for an unknown effective session");
console.log("Corporate event identity bridge PASS: ticker + ISIN + effective session + knowledge time; no admission or price eligibility implied.");
