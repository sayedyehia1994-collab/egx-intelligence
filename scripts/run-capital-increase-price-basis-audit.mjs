import { readFile,writeFile,mkdir } from "node:fs/promises";
import { resolve,join,dirname } from "node:path";
import "../assets/technical-engine.js";
import { assertHistoricalResearchProcessingAllowed } from "./evaluate-historical-research-source-permissions.mjs";

const engine=globalThis.EGXTechnicalEngine;
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const num=v=>v===null||v===undefined||v===""?null:(Number.isFinite(Number(v))?Number(v):null);
const round=(v,n=6)=>finite(v)?Number(v.toFixed(n)):null;

function normalizeBars(index,doc){
  const keys=["i","h","l","c","v"],lengths=keys.map(k=>Array.isArray(doc?.[k])?doc[k].length:-1);
  if(lengths.some(n=>n<0)||new Set(lengths).size!==1)return {valid:false,reason:"array_length_mismatch",bars:[]};
  const bars=[];let previous=-1,invalidIndices=0,invalidBars=0;
  for(let j=0;j<lengths[0];j++){
    const ix=doc.i[j];
    if(!Number.isInteger(ix)||ix<0||ix>=index.dates.length||ix<=previous){invalidIndices++;continue;}
    previous=ix;
    const bar={date:index.dates[ix],index:ix,high:doc.h[j],low:doc.l[j],close:doc.c[j],volume:doc.v[j]};
    if(![bar.high,bar.low,bar.close].every(finite)||bar.high<=0||bar.low<=0||bar.close<=0||bar.high<bar.low||bar.close>bar.high||bar.close<bar.low||!(bar.volume===null||bar.volume===undefined||(finite(bar.volume)&&bar.volume>=0))){invalidBars++;continue;}
    bars.push(bar);
  }
  return {valid:invalidIndices===0&&invalidBars===0,bars,invalidIndices,invalidBars,reason:invalidIndices?"invalid_indices":invalidBars?"invalid_ohlcv":null};
}

function latestMetrics(bars){
  const result=engine.calculate(bars,{smaPeriods:[20,50,200],rsiPeriod:14,adxPeriod:14,relativeVolumePeriod:30});
  const r=result.rows.at(-1);
  return {sma20:r.sma["20"],sma50:r.sma["50"],sma200:r.sma["200"],rsi14:r.rsi,adx14:r.adx,relativeVolume30:r.relativeVolume};
}

export function buildCapitalIncreasePriceBasisAudit(index,documents,screener,register,{priceToleranceAbs=0.01,priceToleranceRel=0.0001}={}){
  const fields=screener?.fields||[],fi=Object.fromEntries(fields.map((f,i)=>[f,i]));
  const rows=new Map((screener?.rows||[]).map(r=>[String(r[fi.ticker]??""),r]));
  const sessionDate=screener.session_date||String(screener.asof||"").slice(0,10);
  const events=(register?.events||[]).filter(e=>e.type==="capital_increase_unclassified"&&e.instrument?.ticker&&e.terms?.sharesBefore>0&&e.terms?.sharesAfter>0&&e.terms?.listingAndTradingEffectiveDate);
  const diagnostics=[];
  for(const event of events){
    const ticker=event.instrument.ticker,sourceRow=rows.get(ticker),doc=documents?.[ticker];
    if(!sourceRow||!doc){diagnostics.push({eventId:event.id,ticker,status:"missing_source_row_or_history"});continue;}
    const normalized=normalizeBars(index,doc);
    if(!normalized.valid||!normalized.bars.length){diagnostics.push({eventId:event.id,ticker,status:"blocked_history",reason:normalized.reason});continue;}
    const bars=normalized.bars,latest=bars.at(-1),validation=engine.validateBars(bars);
    if(!validation.valid){diagnostics.push({eventId:event.id,ticker,status:"engine_validation_blocked",errors:validation.errors.slice(0,10)});continue;}
    if(latest.date!==sessionDate){diagnostics.push({eventId:event.id,ticker,status:"not_same_session",lastDate:latest.date,requiredSession:sessionDate});continue;}
    const sourcePrice=num(sourceRow[fi.price]),priceTolerance=Math.max(priceToleranceAbs,Math.abs(sourcePrice||0)*priceToleranceRel);
    if(sourcePrice===null||Math.abs(latest.close-sourcePrice)>priceTolerance){diagnostics.push({eventId:event.id,ticker,status:"source_price_mismatch",sourcePrice,chartClose:latest.close,priceTolerance});continue;}
    const before=Number(event.terms.sharesBefore),after=Number(event.terms.sharesAfter),factor=after/before,effectiveDate=event.terms.listingAndTradingEffectiveDate;
    const raw=latestMetrics(bars);
    const priceAdjusted=bars.map(bar=>bar.date<effectiveDate?{...bar,high:bar.high*factor,low:bar.low*factor,close:bar.close*factor}:bar);
    const adjusted=latestMetrics(priceAdjusted);
    const inverseVolume=bars.map(bar=>bar.date<effectiveDate?{...bar,high:bar.high*factor,low:bar.low*factor,close:bar.close*factor,volume:bar.volume===null?null:bar.volume/factor}:bar);
    const directVolume=bars.map(bar=>bar.date<effectiveDate?{...bar,high:bar.high*factor,low:bar.low*factor,close:bar.close*factor,volume:bar.volume===null?null:bar.volume*factor}:bar);
    const inverseVolumeMetrics=latestMetrics(inverseVolume),directVolumeMetrics=latestMetrics(directVolume);
    const source={sma20:num(sourceRow[fi.sma20]),sma50:num(sourceRow[fi.sma50]),sma200:num(sourceRow[fi.sma200]),rsi14:num(sourceRow[fi.rsi]),adx14:num(sourceRow[fi.adx]),relativeVolume30:num(sourceRow[fi.relvol])};
    const metricErrors=Object.fromEntries(Object.keys(source).map(k=>[k,{
      source:source[k],raw:round(raw[k]),priceAdjusted:round(adjusted[k]),
      rawAbsError:source[k]===null?null:round(Math.abs(raw[k]-source[k])),
      adjustedAbsError:source[k]===null?null:round(Math.abs(adjusted[k]-source[k]))
    }]));
    const thresholds={sma20:0.05,sma50:0.05,sma200:0.05,rsi14:0.1,adx14:1,relativeVolume30:0.05};
    const core=["sma50","sma200","rsi14"];
    const priceSensitiveKeys=["sma50","sma200"];
    const priceSensitiveImprovements=Object.fromEntries(priceSensitiveKeys.map(k=>[k,
      metricErrors[k].rawAbsError===null||metricErrors[k].adjustedAbsError===null?null:
        round(metricErrors[k].rawAbsError-metricErrors[k].adjustedAbsError)
    ]));
    const meaningfulPriceImprovement=priceSensitiveKeys.some(k=>
      priceSensitiveImprovements[k]!==null&&priceSensitiveImprovements[k]>thresholds[k]);
    const primaryEvidenceAvailable=Boolean(event.primaryEvidenceUrl||event.issuerReleaseUrl);
    const coreMetricsMatch=core.every(k=>metricErrors[k].adjustedAbsError!==null&&metricErrors[k].adjustedAbsError<=thresholds[k]);
    const strong=coreMetricsMatch&&meaningfulPriceImprovement&&primaryEvidenceAvailable;
    const diagnosticStatus=strong?"strong_historical_price_basis_match_research_only":
      !primaryEvidenceAvailable?"secondary_source_context_only_not_price_basis_verified":"partial_or_unconfirmed_match";
    diagnostics.push({
      eventId:event.id,ticker,company:event.instrument.name,reportedDate:event.reportedDate,effectiveDate,
      sourceEvidence:{primaryEvidenceAvailable,primaryEvidenceUrl:event.primaryEvidenceUrl||null,primaryEvidenceQuality:event.primaryEvidenceQuality||null,
        distributionEvidenceUrl:event.distributionEvidenceUrl||null,issuerReleaseUrl:event.issuerReleaseUrl||null,
        eventEvidenceUrl:event.eventEvidenceUrl||null,eventEvidenceQuality:event.eventEvidenceQuality||null},
      shareCount:{before,after,newShares:event.terms.shareIncrease||after-before,factor:round(factor,12),formula:"sharesAfter / sharesBefore"},
      session:{date:latest.date,chartClose:latest.close,sourcePrice,priceMatched:true},
      metricErrors,
      priceBasisDiscrimination:{priceSensitiveImprovements,meaningfulPriceImprovement,primaryEvidenceAvailable,coreMetricsMatch},
      volumeSensitivity:{
        unchangedVolumeRelativeVolume30:{value:round(adjusted.relativeVolume30),absError:metricErrors.relativeVolume30.adjustedAbsError},
        preEventVolumeDividedByFactor:{value:round(inverseVolumeMetrics.relativeVolume30),absError:source.relativeVolume30===null?null:round(Math.abs(inverseVolumeMetrics.relativeVolume30-source.relativeVolume30))},
        preEventVolumeMultipliedByFactor:{value:round(directVolumeMetrics.relativeVolume30),absError:source.relativeVolume30===null?null:round(Math.abs(directVolumeMetrics.relativeVolume30-source.relativeVolume30))}
      },
      status:diagnosticStatus,
      adjustmentReady:false,automaticAdjustmentEnabled:false,
      limitations:[
        "Candidate factor is tested against a same-session scanner snapshot; it is not a general corporate-action formula.",
        "A strong match requires the adjusted history to materially improve SMA50 or SMA200 versus raw history; identical raw and adjusted histories are inconclusive.",
        "A strong match also requires primary issuer/exchange evidence; secondary event context alone cannot establish the price basis.",
        "Only OHLC prices are back-adjusted in the primary comparison; volume basis remains a separate diagnostic.",
        "ADX and relative-volume formula residuals remain and require source-method review.",
        "No raw data, historical prices, scanner values or production signals are modified."
      ]
    });
  }
  return {
    schema_version:1,status:"research_only_corporate_action_vendor_basis_diagnostic",
    asof:sessionDate,source:{screener:screener.source||null,chartArchiveAsOf:index.asof||index.dates?.at(-1)||null,corporateActionsRegisterAsOf:register.asOf||null},
    policy:{automaticAdjustmentEnabled:false,adjustmentReadyEvents:0,productionUse:false},
    method:{candidatePriceFactor:"sharesAfter / sharesBefore",applyTo:"OHLC before listingAndTradingEffectiveDate",volumeTreatment:"tested separately; not changed",referenceCohort:"same-session and current-price-matched scanner rows"},
    events:diagnostics
  };
}

async function main(){
  await assertHistoricalResearchProcessingAllowed();
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const registerPath=resolve(value("--register","data/reference/corporate-actions-register.json"));
  const out=resolve(value("--out","/tmp/egx-capital-increase-price-basis-audit.json"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const screener=JSON.parse(await readFile(join(inputDir,"screener.json"),"utf8"));
  const register=JSON.parse(await readFile(registerPath,"utf8"));
  const names=[...new Set((register.events||[]).filter(e=>e.type==="capital_increase_unclassified").map(e=>e.instrument?.ticker).filter(Boolean))];
  const documents={};
  for(const ticker of names){try{documents[ticker]=JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"));}catch{documents[ticker]=null;}}
  const report=buildCapitalIncreasePriceBasisAudit(index,documents,screener,register);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify(report,null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(error=>{console.error(error);process.exitCode=1;});
