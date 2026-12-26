import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";

const finite=v=>typeof v==="number"&&Number.isFinite(v);
const round=(v,n=6)=>finite(v)?Number(v.toFixed(n)):null;

export function buildCorporateActionPriceWindowAudit(index,documents,register){
  const dates=Array.isArray(index?.dates)?index.dates:[];
  const events=[];
  for(const event of register?.events||[]){
    const ticker=event.instrument?.ticker;
    const doc=ticker?documents[ticker]:null;
    const valid=!!doc&&Array.isArray(doc.i)&&Array.isArray(doc.c);
    const bars=[];
    if(valid){
      const n=Math.min(doc.i.length,doc.c.length);
      for(let j=0;j<n;j++){
        const i=doc.i[j],close=doc.c[j];
        if(Number.isInteger(i)&&i>=0&&i<dates.length&&finite(close)&&close>0)
          bars.push({index:i,date:dates[i],close});
      }
      bars.sort((a,b)=>a.index-b.index);
    }
    const anchors=[];
    const add=(label,date)=>{if(typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date))anchors.push({label,date});};
    add("reported_date",event.reportedDate);
    for(const [key,value] of Object.entries(event.terms||{})){
      if(/date|cutoff|through/i.test(key)&&typeof value==="string")add(key,value);
    }
    const unique=[...new Map(anchors.map(a=>[a.label+":"+a.date,a])).values()];
    const windows=unique.map(anchor=>{
      const target=Date.parse(anchor.date);
      let before=null,after=null;
      for(const bar of bars){
        const t=Date.parse(bar.date);
        if(t<target)before=bar;
        if(t>=target&&!after)after=bar;
      }
      const observedRatio=before&&after?after.close/before.close:null;
      const eligibleAdjustmentAnchor=["exDividendDate","exRightDate","splitEffectiveDate","priceAdjustmentDate"].includes(anchor.label);
      let theoreticalRatio=null;
      if(eligibleAdjustmentAnchor&&event.type==="stock_split"&&finite(event.terms?.ratio2)&&event.terms.ratio2>0)
        theoreticalRatio=1/event.terms.ratio2;
      if(eligibleAdjustmentAnchor&&event.type==="stock_dividend"&&finite(event.terms?.ratio1)&&finite(event.terms?.ratio2)&&event.terms.ratio1>0)
        theoreticalRatio=event.terms.ratio1/(event.terms.ratio1+event.terms.ratio2);
      const mechanicalComparison=observedRatio===null||theoreticalRatio===null
        ?"not_comparable"
        :observedRatio>theoreticalRatio?"observed_above_theoretical"
        :observedRatio<theoreticalRatio?"observed_below_theoretical":"equal_at_reported_precision";
      return {
        anchor:anchor.label,anchorDate:anchor.date,
        priorSession:before?.date||null,priorClose:before?.close??null,
        firstSessionOnOrAfter:after?.date||null,firstCloseOnOrAfter:after?.close??null,
        observedCloseRatio:round(observedRatio),
        eligibleAdjustmentAnchor,
        theoreticalMechanicalRatio:round(theoreticalRatio),
        ratioDifference:round(observedRatio!==null&&theoreticalRatio!==null?observedRatio-theoreticalRatio:null),
        mechanicalComparison,
        observationStatus:!before||!after?"insufficient_window":"diagnostic_only_not_adjustment_evidence"
      };
    });
    const comparable=windows.filter(w=>w.mechanicalComparison!=="not_comparable");
    const divergences=comparable.filter(w=>w.mechanicalComparison!=="equal_at_reported_precision");
    const eligibleAnchors=windows.filter(w=>w.eligibleAdjustmentAnchor);
    const eligibleWindowsWithBothSides=eligibleAnchors.filter(w=>w.priorSession&&w.firstSessionOnOrAfter);
    const status=!ticker?"blocked_unmapped_instrument"
      :!doc?"blocked_missing_price_series"
      :eligibleAnchors.length>0&&eligibleWindowsWithBothSides.length===0
        ?"blocked_insufficient_pre_event_history"
        :"review_required";
    events.push({
      eventId:event.id,ticker:ticker||null,company:event.instrument?.name||null,
      eventType:event.type,reportedDate:event.reportedDate,
      mappingStatus:event.instrument?.mappingStatus||"unresolved",
      seriesAvailable:!!doc,barCount:bars.length,
      firstSeriesDate:bars[0]?.date||null,lastSeriesDate:bars.at(-1)?.date||null,
      anchors:windows,
      mechanicalComparisonSummary:comparable.length===0?"not_comparable":divergences.length===0?"equal_at_reported_precision":"directional_divergence_requires_review",
      status,
      limitations:[
        ...(status==="blocked_insufficient_pre_event_history"
          ?["No eligible corporate-action anchor has both a prior-session and a post-event price in the available series."]
          :[]),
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
    source:{repository:"sayedyehia1994-collab/egx-screener-site",dataset:"chart-data-index.json + chart-data/*.json"},
    totals:{registeredEvents:events.length,mappedEvents:events.filter(e=>e.ticker).length,
      eventsWithPriceSeries:usable,eventsWithoutPriceSeries:events.length-usable,anchorWindows:totalAnchors},
    policy:{automaticAdjustmentEnabled:false,adjustmentReadyEvents:0,
      rawVersusAdjustedVendorBasis:"unknown",tradeGate:"blocked_pending_primary_circular_and_vendor_reconciliation"},
    events
  };
}

async function main(){
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const registerPath=resolve(value("--register","data/reference/corporate-actions-register.json"));
  const out=resolve(value("--out","/tmp/corporate-action-price-windows.json"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const register=JSON.parse(await readFile(registerPath,"utf8"));
  const tickers=[...new Set((register.events||[]).map(e=>e.instrument?.ticker).filter(Boolean))];
  const documents={};
  for(const ticker of tickers){
    try{documents[ticker]=JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"));}
    catch{documents[ticker]=null;}
  }
  const report=buildCorporateActionPriceWindowAudit(index,documents,register);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,asof:report.asof,totals:report.totals,policy:report.policy},null,2));
}
if(import.meta.url===new URL(process.argv[1],"file:").href)await main();
