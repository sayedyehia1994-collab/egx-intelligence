import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";

const finite=v=>typeof v==="number"&&Number.isFinite(v);
const round=(v,n=2)=>finite(v)?Number(v.toFixed(n)):null;

export function buildPriceDiscontinuityAudit(index,documents,{
  maxMissingSessions=5,minAbsoluteCloseMovePct=20,minIntradayRangePct=30
}={},corporateActions={}){
  const names=Array.isArray(index?.tickers)?index.tickers:Object.keys(documents||{});
  const dates=Array.isArray(index?.dates)?index.dates:[];
  const events=[],byTicker={},invalidSamples=[];
  const registeredByTicker=new Map();
  for(const action of corporateActions?.events||[]){
    const ticker=action.instrument?.ticker;if(!ticker||action.instrument?.mappingStatus!=="verified")continue;
    if(!registeredByTicker.has(ticker))registeredByTicker.set(ticker,[]);
    registeredByTicker.get(ticker).push(action);
  }
  const totals={tickers: names.length,loaded:0,missing:0,invalidBars:0,largeSessionGaps:0,extremeCloseMoves:0,extremeRanges:0};
  for(const ticker of names){
    const doc=documents[ticker];
    if(!doc){totals.missing++;continue;}
    totals.loaded++;
    const arrayKeys=["i","h","l","c","v"];
    const missingArrays=arrayKeys.filter(k=>!Array.isArray(doc[k]));
    const arrayLengths=Object.fromEntries(arrayKeys.map(k=>[k,Array.isArray(doc[k])?doc[k].length:0]));
    const lengths=Object.values(arrayLengths);
    const n=Math.min(...lengths),maxLength=Math.max(...lengths);
    const bars=[];let invalid=maxLength===0?1:Math.max(0,maxLength-n),previous=-1;
    if(maxLength!==n){
      invalidSamples.push({ticker,index:null,date:null,reason:"ohlcv_array_length_mismatch",
        arrayLengths,missingArrays,unpairedRows:maxLength-n});
    }
    if(maxLength===0){
      invalidSamples.push({ticker,index:null,date:null,reason:"ohlcv_arrays_empty",
        arrayLengths,missingArrays});
    }
    for(let j=0;j<n;j++){
      const idx=doc.i[j],high=doc.h[j],low=doc.l[j],close=doc.c[j],volume=doc.v[j];
      if(!Number.isInteger(idx)||idx<0||idx>=dates.length||idx<=previous||
        ![high,low,close,volume].every(finite)||high<=0||low<=0||close<=0||volume<0||high<low||high<close||low>close){
        invalid++;
        invalidSamples.push({ticker,index:idx,date:Number.isInteger(idx)&&idx>=0&&idx<dates.length?dates[idx]:null,
          high,low,close,volume,reason:"invalid_index_or_ohlcv_contract"});
        continue;
      }
      previous=idx;bars.push({idx,date:dates[idx],high,low,close,volume});
    }
    totals.invalidBars+=invalid;
    const tickerEvents=[];
    for(let j=1;j<bars.length;j++){
      const a=bars[j-1],b=bars[j],missingSessions=Math.max(0,b.idx-a.idx-1);
      const closeMovePct=(b.close/a.close-1)*100;
      const absoluteCloseMovePct=Math.abs(closeMovePct);
      const intradayRangePct=(b.high-b.low)/a.close*100;
      const flags=[];
      if(missingSessions>maxMissingSessions)flags.push("large_session_gap");
      if(absoluteCloseMovePct>=minAbsoluteCloseMovePct)flags.push("extreme_close_move");
      if(intradayRangePct>=minIntradayRangePct)flags.push("extreme_intraday_range");
      if(!flags.length)continue;
      const action=(registeredByTicker.get(ticker)||[]).find(x=>{
        const effective=x.terms?.listingAndTradingEffectiveDate||x.terms?.splitEffectiveDate||x.terms?.priceAdjustmentDate||x.terms?.exDividendDate||x.terms?.recordDate;
        return effective===b.date;
      });
      const vendorParityStatus=action?.vendorParityDiagnostic?.status||null;
      const primaryEvidenceAvailable=Boolean(action?.primaryEvidenceUrl||action?.issuerReleaseUrl);
      const event={
        id:`${ticker}:${a.date}:${b.date}`,ticker,previousDate:a.date,date:b.date,
        previousClose:a.close,high:b.high,low:b.low,close:b.close,volume:b.volume,
        closeMovePct:round(closeMovePct),absoluteCloseMovePct:round(absoluteCloseMovePct),
        intradayRangePct:round(intradayRangePct),missingSessions,
        calendarGapDays:Math.round((Date.parse(b.date)-Date.parse(a.date))/86400000),
        flags,
        corporateActionStatus:action?(vendorParityStatus==="strong_historical_price_basis_match_research_only"?"registered_event_price_basis_reconciled_research_only":primaryEvidenceAvailable?"registered_primary_event_adjustment_pending":"registered_secondary_event_context_only"):"unverified",
        corporateActionEvidence:action?{eventId:action.id,type:action.type,effectiveDate:action.terms?.listingAndTradingEffectiveDate||action.terms?.splitEffectiveDate||action.terms?.priceAdjustmentDate||action.terms?.exDividendDate||action.terms?.recordDate,adjustmentStatus:action.adjustmentStatus,primaryEvidenceAvailable,primaryEvidenceUrl:action.primaryEvidenceUrl||null,issuerReleaseUrl:action.issuerReleaseUrl||null,eventEvidenceUrl:action.eventEvidenceUrl||null,eventEvidenceQuality:action.eventEvidenceQuality||null,primaryEvidenceQuality:action.primaryEvidenceQuality||null,referencePriceEgp:action.terms?.openingReferencePriceEgp||null,vendorParityStatus}:null,
        disposition:action&&vendorParityStatus==="strong_historical_price_basis_match_research_only"?"quarantine_from_validated_performance_until_volume_and_vendor_methodology_review":"quarantine_from_validated_performance_until_primary_source_reconciliation",
        note:action?"Registered corporate-action evidence is linked; price-basis diagnostic does not authorize adjustment or performance inclusion.":"Flag only: this record does not establish a split, dividend, capital increase, bad print, or invalid market move."
      };
      tickerEvents.push(event);events.push(event);
      if(missingSessions>maxMissingSessions)totals.largeSessionGaps++;
      if(absoluteCloseMovePct>=minAbsoluteCloseMovePct)totals.extremeCloseMoves++;
      if(intradayRangePct>=minIntradayRangePct)totals.extremeRanges++;
    }
    if(tickerEvents.length)byTicker[ticker]={
      eventCount:tickerEvents.length,
      largestAbsoluteMovePct:Math.max(...tickerEvents.map(x=>x.absoluteCloseMovePct)),
      largestIntradayRangePct:Math.max(...tickerEvents.map(x=>x.intradayRangePct)),
      largestMissingSessions:Math.max(...tickerEvents.map(x=>x.missingSessions)),
      eventIds:tickerEvents.map(x=>x.id)
    };
  }
  events.sort((a,b)=>b.absoluteCloseMovePct-a.absoluteCloseMovePct||b.intradayRangePct-a.intradayRangePct);
  const byFlag={large_session_gap:0,extreme_close_move:0,extreme_intraday_range:0};
  for(const event of events)for(const flag of event.flags)byFlag[flag]++;
  return {
    schemaVersion:1,status:"research_price_discontinuity_ledger_not_corporate_action_certified",
    asof:index?.asof||dates.at(-1)||null,
    source:{repository:"sayedyehia1994-collab/egx-screener-site",dataset:"chart-data-index.json + chart-data/*.json",openFieldUsed:false},
    thresholds:{maxMissingSessions,minAbsoluteCloseMovePct,minIntradayRangePct},
    totals:{...totals,flaggedTransitions:events.length,byFlag,tickersWithFlags:Object.keys(byTicker).length},
    invalidSamples,
    policy:{automaticPriceAdjustment:false,corporateActionBasisVerified:false,tradeGate:"blocked_until_official_corporate_action_reconciliation",
      requiredEvidence:["EGX official corporate-action notice or company disclosure","effective/ex-date and adjustment ratio","vendor raw-versus-adjusted basis","independent price-series reconciliation"]},
    tickers:byTicker,events
  };
}

async function main(){
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const out=resolve(value("--out","/tmp/price-discontinuity-audit.json"));
  const registerPath=resolve(value("--register","data/reference/corporate-actions-register.json"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const corporateActions=JSON.parse(await readFile(registerPath,"utf8"));
  const names=Array.isArray(index.tickers)?index.tickers:Object.keys(index.tickers||{});
  const documents={};
  for(let start=0;start<names.length;start+=20){
    const batch=await Promise.all(names.slice(start,start+20).map(async ticker=>{
      try{return [ticker,JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"))];}
      catch{return [ticker,null];}
    }));
    for(const [ticker,doc] of batch)documents[ticker]=doc;
  }
  const report=buildPriceDiscontinuityAudit(index,documents,{},corporateActions);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,asof:report.asof,totals:report.totals,policy:report.policy},null,2));
}
if(import.meta.url===new URL(process.argv[1],"file:").href)await main();
