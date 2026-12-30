import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { verifyTemporalIdentityEvidence } from "./verify-temporal-identity-evidence.mjs";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const finite=v=>typeof v==="number"&&Number.isFinite(v);
const round=(v,n=6)=>finite(v)?Number(v.toFixed(n)):null;
const validDate=value=>{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const [year,month,day]=value.split("-").map(Number);
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  return year>=1&&month>=1&&month<=12&&day>=1&&day<=days[month-1];
};
const validTimestamp=value=>{
  if(typeof value!=="string")return false;
  const match=/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(value);
  if(!match||!validDate(match[1]))return false;
  const [, ,hour,minute,second,zone,,offsetHour,offsetMinute]=match;
  if(+hour>23||+minute>59||+second>59)return false;
  if(zone!=="Z"&&(+offsetHour>14||+offsetMinute>59||(+offsetHour===14&&+offsetMinute!==0)))return false;
  return Number.isFinite(Date.parse(value));
};

export function buildCorporateActionPriceWindowAudit(index,documents,register,identityLedger={records:[]},identityVerification={records:[]}){
  const dates=Array.isArray(index?.dates)?index.dates:[];
  const invalidPriceIndex=!Array.isArray(index?.dates)||dates.length===0||dates.some((date,i)=>!validDate(date)||(i>0&&date<=dates[i-1]));
  const identityRecords=Array.isArray(identityLedger?.records)?identityLedger.records:[];
  const verificationById=new Map((identityVerification?.records||[]).map(record=>[record?.record_id,record]));
  const hasVerifiedBytes=record=>{
    const verification=verificationById.get(record?.record_id);
    return verification?.verified===true&&
      typeof verification.source_url==="string"&&verification.source_url===record?.evidence?.source_url&&
      typeof verification.sha256==="string"&&verification.sha256.toLowerCase()===String(record?.evidence?.capture_sha256||"").toLowerCase()&&
      typeof verification.source_document_path==="string"&&verification.source_document_path.length>0&&
      Number.isInteger(verification.byte_length)&&verification.byte_length>0&&
      validTimestamp(verification.verified_at);
  };
  const events=[];
  for(const event of register?.events||[]){
    const reportedTicker=event.instrument?.ticker||null;
    const isin=typeof event.instrument?.isin==="string"?event.instrument.isin:null;
    const anchors=[];
    const add=(label,date)=>{if(validDate(date))anchors.push({label,date});};
    add("reported_date",event.reportedDate);
    for(const [key,value] of Object.entries(event.terms||{})){
      if(/date|cutoff|through/i.test(key)&&typeof value==="string")add(key,value);
    }
    const unique=[...new Map(anchors.map(a=>[a.label+":"+a.date,a])).values()];
    const windows=unique.map(anchor=>{
      // Resolve the security by canonical ISIN and effective session. A ticker
      // in the corporate-action register is descriptive metadata only; it is
      // never sufficient to select a historical price series.
      const decisionAt=event.identityDecisionAt;
      const candidates=isin&&validTimestamp(decisionAt)?identityRecords.filter(record=>
        hasVerifiedBytes(record)&&
        record?.isin===isin&&record?.canonical_instrument_id===isin&&
        typeof record.reuters_code==="string"&&/^[A-Z0-9]+\.CA$/.test(record.reuters_code)&&
        typeof record.valid_from==="string"&&record.valid_from<=anchor.date&&
        (!record.valid_to_exclusive||anchor.date<record.valid_to_exclusive)&&
        typeof record.known_from==="string"&&Date.parse(record.known_from)<=Date.parse(decisionAt)&&
        (!record.known_to_exclusive||Date.parse(decisionAt)<Date.parse(record.known_to_exclusive))
      ):[];
      const identity=candidates.length===1?candidates[0]:null;
      const resolvedTicker=identity?identity.reuters_code.slice(0,-3):null;
      const identityStatus=!isin?"blocked_missing_canonical_isin":
        !validTimestamp(decisionAt)?"blocked_missing_identity_decision_time":
        candidates.length===0?"blocked_temporal_identity_not_established":
        candidates.length>1?"blocked_ambiguous_temporal_identity":"resolved_by_isin_and_effective_session";
      const doc=resolvedTicker?documents[resolvedTicker]:null;
      const hasSeriesArrays=!!doc&&Array.isArray(doc.i)&&Array.isArray(doc.c);
      const seriesStructureValid=hasSeriesArrays&&doc.i.length===doc.c.length&&doc.i.every((i,j)=>
        Number.isInteger(i)&&i>=0&&i<dates.length&&(j===0||i>doc.i[j-1])&&finite(doc.c[j])&&doc.c[j]>0);
      const valid=!invalidPriceIndex&&seriesStructureValid;
      const bars=[];
      if(valid){
        for(let j=0;j<doc.i.length;j++){
          const i=doc.i[j],close=doc.c[j];
          bars.push({index:i,date:dates[i],close});
        }
      }
      const target=Date.parse(anchor.date);
      let before=null,after=null;
      for(const bar of bars){
        const time=Date.parse(bar.date);
        if(time<target)before=bar;
        if(time>=target&&!after)after=bar;
      }
      const observedRatio=before&&after?after.close/before.close:null;
      const eligibleAdjustmentAnchor=["exDividendDate","exRightDate","splitEffectiveDate","priceAdjustmentDate"].includes(anchor.label);
      let theoreticalRatio=null;
      let theoreticalRatioBasis="not_eligible_or_terms_unconfirmed";
      const explicitShareRatio=event.terms?.postActionSharesPerPreActionShare;
      const hasExplicitShareRatio=finite(explicitShareRatio)&&explicitShareRatio>0;
      if(eligibleAdjustmentAnchor&&["stock_split","reverse_stock_split","stock_dividend"].includes(event.type)){
        if(hasExplicitShareRatio){
          // This field is explicitly defined as total post-action shares per
          // one pre-action share. Legacy ratio1/ratio2 fields are ignored:
          // their numerator/denominator semantics are not standardized.
          theoreticalRatio=1/explicitShareRatio;
          theoreticalRatioBasis="explicit_post_action_shares_per_pre_action_share";
        }else{
          theoreticalRatioBasis="blocked_ambiguous_share_ratio_semantics";
        }
      }
      if(eligibleAdjustmentAnchor&&["cash_dividend","extraordinary_cash_dividend"].includes(event.type)){
        const cash=event.terms?.cashPerShareEgp;
        const explicitExDate=event.terms?.exDividendDate;
        if(anchor.label==="exDividendDate"&&anchor.date===explicitExDate&&event.terms?.currency==="EGP"&&
          finite(cash)&&cash>0&&before?.close>cash){
          theoreticalRatio=(before.close-cash)/before.close;
          theoreticalRatioBasis="explicit_egp_cash_per_share_and_ex_dividend_date";
        }else{
          theoreticalRatioBasis="blocked_missing_cash_dividend_terms_or_reference";
        }
      }
      const mechanicalComparison=observedRatio===null||theoreticalRatio===null
        ?"not_comparable"
        :observedRatio>theoreticalRatio?"observed_above_theoretical"
        :observedRatio<theoreticalRatio?"observed_below_theoretical":"equal_at_reported_precision";
      return {
        anchor:anchor.label,anchorDate:anchor.date,
        identityStatus,canonicalInstrumentId:isin,
        identityRecordId:identity?.record_id||null,
        resolvedReutersCode:identity?.reuters_code||null,
        resolvedPriceSeriesTicker:resolvedTicker,
        priceSeriesAvailable:valid,
        priceSeriesStatus:invalidPriceIndex?"blocked_invalid_price_index":!hasSeriesArrays?"blocked_missing_price_series":!seriesStructureValid?"blocked_malformed_price_series_arrays":"valid_aligned_price_series_arrays",
        barCount:bars.length,
        firstSeriesDate:bars[0]?.date||null,lastSeriesDate:bars.at(-1)?.date||null,
        priorSession:before?.date||null,priorClose:before?.close??null,
        firstSessionOnOrAfter:after?.date||null,firstCloseOnOrAfter:after?.close??null,
        observedCloseRatio:round(observedRatio),
        eligibleAdjustmentAnchor,
        theoreticalMechanicalRatio:round(theoreticalRatio),
        theoreticalRatioBasis,
        ratioDifference:round(observedRatio!==null&&theoreticalRatio!==null?observedRatio-theoreticalRatio:null),
        mechanicalComparison,
        observationStatus:invalidPriceIndex?"blocked_invalid_or_nonchronological_price_index":!seriesStructureValid?"blocked_malformed_price_series_arrays":!identity?"blocked_identity_unresolved":!before||!after?"insufficient_window":"diagnostic_only_not_adjustment_evidence"
      };
    });
    const comparable=windows.filter(w=>w.mechanicalComparison!=="not_comparable");
    const divergences=comparable.filter(w=>w.mechanicalComparison!=="equal_at_reported_precision");
    const identities=windows.map(w=>w.identityStatus);
    const allResolved=identities.length>0&&identities.every(status=>status==="resolved_by_isin_and_effective_session");
    const tickers=[...new Set(windows.map(w=>w.resolvedPriceSeriesTicker).filter(Boolean))];
    const available=windows.filter(w=>w.priceSeriesAvailable).length;
    events.push({
      eventId:event.id,ticker:reportedTicker,isin,company:event.instrument?.name||null,
      eventType:event.type,reportedDate:event.reportedDate,
      mappingStatus:event.instrument?.mappingStatus||"unresolved",
      temporalIdentityStatus:!isin?"blocked_missing_canonical_isin":allResolved?"resolved_for_all_anchors":identities.includes("blocked_ambiguous_temporal_identity")?"blocked_ambiguous_temporal_identity":"blocked_temporal_identity_not_established",
      resolvedPriceSeriesTickers:tickers,
      seriesAvailable:allResolved&&available===windows.length,
      barCount:windows.reduce((sum,w)=>sum+(w.barCount||0),0),
      firstSeriesDate:windows.map(w=>w.firstSeriesDate).filter(Boolean).sort()[0]||null,
      lastSeriesDate:windows.map(w=>w.lastSeriesDate).filter(Boolean).sort().at(-1)||null,
      anchors:windows,
      mechanicalComparisonSummary:comparable.length===0?"not_comparable":divergences.length===0?"equal_at_reported_precision":"directional_divergence_requires_review",
      status:!reportedTicker?"blocked_unmapped_instrument":!allResolved?"blocked_temporal_identity_not_established":available!==windows.length?"blocked_missing_price_series":"review_required",
      limitations:[
        "Price-series selection requires a unique canonical Egyptian ISIN identity record effective on each anchor date; the register ticker is never used as an identity substitute.",
        "The temporal identity ledger is currently incomplete; absent or ambiguous evidence blocks price-series resolution.",
        "EGX monthly-report date is not automatically treated as the ex-date.",
        "A close-to-close ratio is a diagnostic and does not prove the vendor price basis.",
        "Observed ratio may reflect market movement, liquidity, other disclosures, or pre-adjusted data.",
        "Directional comparison is not a pass/fail threshold and does not identify raw versus adjusted prices.",
        "No price values are modified and no factor is approved."
      ]
    });
  }
  const totalAnchors=events.reduce((n,e)=>n+e.anchors.length,0);
  const usable=events.filter(e=>e.seriesAvailable).length;
  return {
    schemaVersion:1,status:"corporate_action_price_windows_diagnostic_only",
    asof:index?.asof||dates.at(-1)||null,
    priceIndexStatus:invalidPriceIndex?"blocked_invalid_or_nonchronological_dates":"valid_strictly_increasing_gregorian_dates",
    source:{repository:"sayedyehia1994-collab/egx-screener-site",dataset:"chart-data-index.json + chart-data/*.json"},
    identitySource:{dataset:"temporal-instrument-identity-ledger",records:identityRecords.length,byteVerifiedRecords:identityRecords.filter(hasVerifiedBytes).length,policy:"ISIN + effective session + knowledge-time decision + retained-byte verification required; ticker fallback prohibited"},
    totals:{registeredEvents:events.length,mappedEvents:events.filter(e=>e.ticker).length,
      eventsWithPriceSeries:usable,eventsWithoutPriceSeries:events.length-usable,anchorWindows:totalAnchors},
    policy:{automaticAdjustmentEnabled:false,adjustmentReadyEvents:0,
      rawVersusAdjustedVendorBasis:"unknown",tradeGate:"blocked_pending_primary_circular_and_vendor_reconciliation"},
    events
  };
}
async function main(){
  await assertHistoricalResearchProcessingAllowed();
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const registerPath=resolve(value("--register","data/reference/corporate-actions-register.json"));
  const identityPath=resolve(value("--identity-ledger","data/reference/temporal-instrument-identity-ledger.template.json"));
  const verificationPath=resolve(value("--identity-verification","data/reference/temporal-instrument-identity-verification.json"));
  const out=resolve(value("--out","/tmp/corporate-action-price-windows.json"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const register=JSON.parse(await readFile(registerPath,"utf8"));
  const identityLedger=JSON.parse(await readFile(identityPath,"utf8"));
  let priorIdentityVerification={records:[]};
  try{priorIdentityVerification=JSON.parse(await readFile(verificationPath,"utf8"));}catch(error){if(error.code!=="ENOENT")throw error;}
  const captures=Object.fromEntries((Array.isArray(priorIdentityVerification.records)?priorIdentityVerification.records:[])
    .filter(record=>record&&typeof record.record_id==="string")
    .map(record=>[record.record_id,{path:record.source_document_path,source_url:record.source_url}]));
  // Re-read and hash retained source bytes at report-build time. A stale
  // verified=true report or a post-verification file change cannot authorize
  // a price-series join.
  const identityVerification=await verifyTemporalIdentityEvidence({
    ledger:identityLedger,captures,verifiedAt:new Date().toISOString(),repositoryRoot:resolve(".")
  });
  const tickers=[...new Set((identityLedger.records||[]).map(r=>r.reuters_code).filter(code=>typeof code==="string"&&/^[A-Z0-9]+\.CA$/.test(code)).map(code=>code.slice(0,-3)))];
  const documents={};
  for(const ticker of tickers){
    try{documents[ticker]=JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"));}
    catch{documents[ticker]=null;}
  }
  const report=buildCorporateActionPriceWindowAudit(index,documents,register,identityLedger,identityVerification);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,asof:report.asof,totals:report.totals,policy:report.policy},null,2));
}
if(import.meta.url===new URL(process.argv[1],"file:").href)await main();
