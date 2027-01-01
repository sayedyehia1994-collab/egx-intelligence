#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { resolveInstrumentIdentity } from "./validate-temporal-instrument-identity.mjs";
import { normalizeReutersCode } from "./reconcile-ticker-identities.mjs";
import { reverifyTemporalIdentityEvidenceReport } from "./verify-temporal-identity-evidence.mjs";

function validGregorianDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1 || month < 1 || month > 12) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

function validOffsetTimestamp(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if (!match || !validGregorianDate(match[1])) return false;
  const [, , hour, minute, second, zone, , offsetHour, offsetMinute] = match;
  if (+hour > 23 || +minute > 59 || +second > 59) return false;
  if (zone !== "Z" && (+offsetHour > 14 || +offsetMinute > 59 || (+offsetHour === 14 && +offsetMinute !== 0))) return false;
  return Number.isFinite(Date.parse(value));
}

/**
 * Fail-closed validation for normalized market-data batches.
 * This does not fetch data or certify a vendor. It validates provenance and shape
 * before a future licensed adapter may publish a batch.
 */
export function validateMarketBatch(batch,{now=new Date(),maxAgeDays=5}={}){
  const errors=[],warnings=[];
  if(!batch||typeof batch!=="object")return {ok:false,errors:["batch must be an object"],warnings,summary:null};
  const required=["sourceId","sourceName","retrievedAt","sessionDate","currency","adjustmentBasis","licenseStatus","instruments"];
  for(const k of required)if(batch[k]===undefined||batch[k]===null||batch[k]==="")errors.push("missing "+k);
  if(batch.licenseStatus!=="approved_for_display")errors.push("licenseStatus must be approved_for_display");
  if(!["split_dividend_adjusted","unadjusted","vendor_adjusted_verified"].includes(batch.adjustmentBasis))errors.push("unsupported adjustmentBasis");
  const retrieved=validOffsetTimestamp(batch.retrievedAt)?Date.parse(batch.retrievedAt):NaN;
  if(!Number.isFinite(retrieved))errors.push("retrievedAt must be a valid Gregorian-date, timezone-aware ISO timestamp");
  else if(retrieved>now.getTime()+5*60*1000)errors.push("retrievedAt is in the future");
  const session=validGregorianDate(batch.sessionDate)?Date.parse(batch.sessionDate+"T00:00:00Z"):NaN;
  if(!Number.isFinite(session))errors.push("sessionDate must be a real Gregorian YYYY-MM-DD date");
  else if((now.getTime()-session)/86400000>maxAgeDays)errors.push("market session is older than freshness threshold");
  if(!Array.isArray(batch.instruments)||batch.instruments.length===0)errors.push("instruments must be a non-empty array");
  const seen=new Set();let bars=0;
  for(const inst of batch.instruments||[]){
    if(!inst||typeof inst.ticker!=="string"||!inst.ticker.trim()){errors.push("instrument has no ticker");continue;}
    const normalizedTicker = normalizeReutersCode(inst.ticker);
    if(seen.has(normalizedTicker))errors.push("duplicate normalized Reuters ticker "+normalizedTicker);seen.add(normalizedTicker);
    if(typeof inst.instrumentId!=="string"||!inst.instrumentId.trim())errors.push(inst.ticker+": missing canonical instrumentId");
    if(!Array.isArray(inst.bars)||inst.bars.length===0){errors.push(inst.ticker+": bars must be non-empty");continue;}
    let prev="";
    for(const b of inst.bars){
      bars++;
      if(!validGregorianDate(b.date)){errors.push(inst.ticker+": invalid Gregorian bar date");continue;}
      if(b.date<=prev)errors.push(inst.ticker+": bars must be strictly chronological and unique");
      if(validGregorianDate(batch.sessionDate)&&b.date>batch.sessionDate)errors.push(inst.ticker+": bar date is after the declared batch session");
      prev=b.date;
      const vals=[b.open,b.high,b.low,b.close,b.volume];
      if(!vals.every(x=>typeof x==="number"&&Number.isFinite(x)))errors.push(inst.ticker+" "+b.date+": non-numeric OHLCV");
      else if([b.open,b.high,b.low,b.close].some(x=>x<=0)||b.volume<0||b.high<Math.max(b.open,b.close,b.low)||b.low>Math.min(b.open,b.close,b.high))errors.push(inst.ticker+" "+b.date+": inconsistent OHLCV range");
      if(b.currency&&b.currency!==batch.currency)errors.push(inst.ticker+" "+b.date+": currency mismatch");
    }
    if(validGregorianDate(batch.sessionDate)&&inst.bars.length>0){
      const lastBarDate=inst.bars[inst.bars.length-1]?.date;
      if(lastBarDate!==batch.sessionDate)errors.push(inst.ticker+": latest bar date must match the declared batch session");
    }
  }
  if(batch.sourceId==="egid"&&batch.licenseStatus!=="approved_for_display")errors.push("EGID feed cannot be used before written licensing approval");
  return {ok:errors.length===0,errors,warnings,summary:{sourceId:batch.sourceId||null,sessionDate:batch.sessionDate||null,instruments:seen.size,bars,adjustmentBasis:batch.adjustmentBasis||null,licenseStatus:batch.licenseStatus||null}};
}

/**
 * Full identity admission layered on top of the shape/provenance validator.
 * A non-empty instrumentId is never treated as proof: every ticker must resolve
 * at the batch session and explicit decision-time boundary, with retained bytes
 * freshly re-hashed from the repository.
 */
export async function validateMarketBatchAdmission(batch, {
  now = new Date(),
  maxAgeDays = 5,
  identityControls = null,
  repositoryRoot = process.cwd()
} = {}) {
  const base = validateMarketBatch(batch, { now, maxAgeDays });
  const errors = [...base.errors];
  const identity = [];
  if (!identityControls?.ledger || !identityControls?.verification) {
    errors.push("identity ledger and retained-byte verification report are required");
    return { ...base, ok: false, errors, identity };
  }
  let fresh;
  try {
    fresh = await reverifyTemporalIdentityEvidenceReport({
      ledger: identityControls.ledger,
      verification: identityControls.verification,
      repositoryRoot
    });
  } catch (error) {
    errors.push("temporal identity evidence re-verification failed: " + error.message);
    return { ...base, ok: false, errors, identity };
  }
  if (fresh.verified !== true) {
    errors.push("temporal identity retained-original-byte evidence is not freshly verified");
  }
  const verifiedById = new Map((fresh.records || []).map(record => [record.record_id, record]));
  for (const instrument of batch?.instruments || []) {
    const ticker = instrument?.reutersCode || instrument?.ticker;
    const decisionAt = instrument?.identityDecisionAt;
    const normalizedTicker = normalizeReutersCode(instrument?.ticker);
    const normalizedReutersCode = normalizeReutersCode(ticker);
    if (!ticker || !decisionAt || !normalizedTicker || normalizedTicker !== normalizedReutersCode) {
      errors.push((instrument?.ticker || "instrument") + ": ticker and reutersCode must identify the same normalized Reuters symbol, and explicit timezone-aware identityDecisionAt is required");
      identity.push({ ticker: instrument?.ticker || null, status: "IDENTITY_DECISION_TIME_MISSING", eligible: false });
      continue;
    }
    if (validOffsetTimestamp(decisionAt) && validOffsetTimestamp(batch.retrievedAt) &&
      Date.parse(decisionAt) > Date.parse(batch.retrievedAt)) {
      errors.push(ticker + ": identityDecisionAt cannot be later than the market batch retrieval timestamp");
      identity.push({ ticker, status: "IDENTITY_DECISION_TIME_AFTER_BATCH_RETRIEVAL", eligible: false });
      continue;
    }
    let resolution;
    try {
      resolution = resolveInstrumentIdentity(identityControls.ledger, {
        reutersCode: ticker,
        sessionDate: batch.sessionDate,
        decisionAt
      });
    } catch (error) {
      errors.push(ticker + ": temporal identity resolution failed: " + error.message);
      identity.push({ ticker, status: "IDENTITY_LEDGER_INVALID", eligible: false });
      continue;
    }
    const verified = verifiedById.get(resolution.identity_record_id);
    const eligible = resolution.status === "IDENTITY_RESOLVED_BYTE_VERIFICATION_REQUIRED" &&
      resolution.identityResolved === true && fresh.verified === true &&
      verified?.verified === true &&
      verified.source_url === resolution.evidence?.source_url &&
      verified.sha256?.toLowerCase() === resolution.evidence?.capture_sha256?.toLowerCase() &&
      Number.isInteger(verified.byte_length) && verified.byte_length > 0 &&
      typeof verified.source_document_path === "string" && verified.source_document_path.length > 0 &&
      instrument.instrumentId === resolution.canonical_instrument_id;
    if (!eligible) {
      const reason = instrument.instrumentId !== resolution.canonical_instrument_id
        ? "batch instrumentId does not match the resolved canonical instrument identity"
        : "no matching freshly verified retained-original-byte identity record";
      errors.push(ticker + ": " + reason + " (" + resolution.status + ")");
    }
    identity.push({
      ticker,
      status: eligible ? "IDENTITY_RESOLVED_AND_RETAINED_BYTES_VERIFIED" : resolution.status,
      eligible,
      identityRecordId: resolution.identity_record_id || null,
      canonicalInstrumentId: eligible ? resolution.canonical_instrument_id : null
    });
  }
  return {
    ...base,
    ok: errors.length === 0,
    errors,
    identity,
    identityVerification: {
      verified: fresh.verified,
      verificationMethod: fresh.verification_method,
      recordCount: fresh.record_count,
      verifiedCount: fresh.verified_count
    }
  };
}

async function main(){
 const file=process.argv[2];if(!file){console.error("Usage: node scripts/validate-market-batch.mjs <batch.json>");process.exitCode=2;return;}
 const ledgerPath=process.argv[3], verificationPath=process.argv[4];
 if(!ledgerPath||!verificationPath){console.error("Usage: node scripts/validate-market-batch.mjs <batch.json> <identity-ledger.json> <identity-verification.json>");process.exitCode=2;return;}
 const [batch,ledger,verification]=await Promise.all([
  readFile(file,"utf8").then(JSON.parse),readFile(ledgerPath,"utf8").then(JSON.parse),readFile(verificationPath,"utf8").then(JSON.parse)
 ]);
 const result=await validateMarketBatchAdmission(batch,{identityControls:{ledger,verification}});
 console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;
}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].split("/").at(-1)))main().catch(e=>{console.error(e);process.exitCode=1;});
