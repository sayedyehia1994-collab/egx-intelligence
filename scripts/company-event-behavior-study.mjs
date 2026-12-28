import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const finite = value => typeof value === "number" && Number.isFinite(value);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/;
const ESTIMATION_WINDOW_SESSIONS = 100;
const EGX_SESSION_CLOSE_MINUTES = 14 * 60 + 30;
const WINDOWS = [{label:"[-1,+1]",from:-1,to:1},{label:"[-3,+3]",from:-3,to:3},{label:"[0,+5]",from:0,to:5},{label:"[0,+20]",from:0,to:20}];
const APPROVED_PRICE_BASES = new Set(["split_adjusted","total_return_adjusted"]);

function quantile(values, probability) {
  const sorted=[...values].sort((a,b)=>a-b);
  if(!sorted.length) return null;
  const position=(sorted.length-1)*probability, lower=Math.floor(position), upper=Math.ceil(position);
  return sorted[lower]+(sorted[upper]-sorted[lower])*(position-lower);
}
function round(value, digits=6) { return finite(value) ? Number(value.toFixed(digits)) : null; }
function validIsin(value) {
  if(typeof value!=="string"||! /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(value)) return false;
  const expanded=[...value].map(char=>/[A-Z]/.test(char)?String(char.charCodeAt(0)-55):char).join("");
  let sum=0,doubleDigit=false;
  for(let i=expanded.length-1;i>=0;i--){let digit=Number(expanded[i]);if(doubleDigit){digit*=2;if(digit>9)digit-=9;}sum+=digit;doubleDigit=!doubleDigit;}
  return sum%10===0;
}
function cairoDisclosureClock(timestamp) {
  const date=new Date(timestamp);
  if(!Number.isFinite(date.getTime())) return null;
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return {date:`${values.year}-${values.month}-${values.day}`,minutes:Number(values.hour)*60+Number(values.minute)};
}
function logReturns(series) {
  const closes = new Map();
  for (let i=0;i<Math.min(series?.dates?.length||0,series?.closes?.length||0);i++) {
    const date=series.dates[i], close=series.closes[i];
    if (DATE_RE.test(date||"") && finite(close) && close>0) closes.set(date,close);
  }
  const volumes=new Map();
  for(let i=0;i<Math.min(series?.dates?.length||0,series?.volumes?.length||0);i++){
    const volume=series.volumes[i];
    if(DATE_RE.test(series.dates[i]||"")&&finite(volume)&&volume>=0)volumes.set(series.dates[i],volume);
  }
  const dates=[...closes.keys()].sort();
  const returns=[];
  for(let i=1;i<dates.length;i++) returns.push({
    date:dates[i],previousDate:dates[i-1],
    logReturn:Math.log(closes.get(dates[i])/closes.get(dates[i-1]))
  });
  return {dates,closes,volumes,returns};
}
function estimateMarketModel(observations,minObservations=60) {
  const n=observations.length;
  if(n<minObservations) return {ok:false,reason:"insufficient_estimation_observations",n};
  const meanX=observations.reduce((s,o)=>s+o.market,0)/n;
  const meanY=observations.reduce((s,o)=>s+o.stock,0)/n;
  let covariance=0,variance=0;
  for(const o of observations){covariance+=(o.market-meanX)*(o.stock-meanY);variance+=(o.market-meanX)**2;}
  if(!(variance>0)) return {ok:false,reason:"zero_market_return_variance",n};
  const beta=covariance/variance,alpha=meanY-beta*meanX;
  return {ok:true,n,alpha,beta};
}
function buildEventSeries(stockSeries,benchmarkSeries) {
  const stockCloses=new Map(),volumes=new Map();
  for(let i=0;i<Math.min(stockSeries?.dates?.length||0,stockSeries?.closes?.length||0);i++){
    const date=stockSeries.dates[i],close=stockSeries.closes[i];
    if(DATE_RE.test(date||"")&&finite(close)&&close>0)stockCloses.set(date,close);
  }
  for(let i=0;i<Math.min(stockSeries?.dates?.length||0,stockSeries?.volumes?.length||0);i++){
    const date=stockSeries.dates[i],volume=stockSeries.volumes[i];
    if(DATE_RE.test(date||"")&&finite(volume)&&volume>=0)volumes.set(date,volume);
  }
  const benchmarkCloses=new Map();
  for(let i=0;i<Math.min(benchmarkSeries?.dates?.length||0,benchmarkSeries?.closes?.length||0);i++){
    const date=benchmarkSeries.dates[i],close=benchmarkSeries.closes[i];
    if(DATE_RE.test(date||"")&&finite(close)&&close>0)benchmarkCloses.set(date,close);
  }
  const dates=[...benchmarkCloses.keys()].sort();
  const dateToPosition=new Map(dates.map((date,index)=>[date,index]));
  const observations=[];
  for(let position=1;position<dates.length;position++){
    const previousDate=dates[position-1],date=dates[position];
    const stockCurrent=stockCloses.get(date),stockPrevious=stockCloses.get(previousDate);
    const marketCurrent=benchmarkCloses.get(date),marketPrevious=benchmarkCloses.get(previousDate);
    if(finite(stockCurrent)&&finite(stockPrevious)&&stockCurrent>0&&stockPrevious>0&&
      finite(marketCurrent)&&finite(marketPrevious)&&marketCurrent>0&&marketPrevious>0){
      observations.push({date,previousDate,sessionPosition:position,
        stock:Math.log(stockCurrent/stockPrevious),market:Math.log(marketCurrent/marketPrevious)});
    }
  }
  return {dates,closes:stockCloses,volumes,dateToPosition,observations};
}

export function buildCompanyEventBehaviorStudy({register,pricesByTicker={},benchmarkSeries,minEstimationObservations=60,minEstimationCoverage=0.8}) {
  const errors=[];
  if(!register||register.schemaVersion!==1||!Array.isArray(register.events))
    return {schemaVersion:1,status:"invalid_register",errors:["schemaVersion 1 and events array are required"],totals:{registeredEvents:0,eligibleEvents:0,blockedEvents:0},events:[],companyProfiles:[],policy:{signalUse:"blocked_research_only"}};
  if(!benchmarkSeries||!Array.isArray(benchmarkSeries.dates)||!Array.isArray(benchmarkSeries.closes))
    errors.push("EGX30 benchmark series with dates and closes is required");
  const byTicker=new Map();
  for(const event of register.events){
    if(!event.id||!event.ticker||!DATE_RE.test(event.firstTradableSession||"")) continue;
    if(!byTicker.has(event.ticker)) byTicker.set(event.ticker,[]);
    byTicker.get(event.ticker).push(event);
  }
  const eventResults=[];
  for(const event of register.events){
    const reasons=[];
    if(event.status!=="confirmed") reasons.push("event_not_confirmed");
    const timestampValid=typeof event.announcementTimestamp==="string"&&TIMESTAMP_RE.test(event.announcementTimestamp)&&Number.isFinite(Date.parse(event.announcementTimestamp));
    if(!timestampValid) reasons.push("missing_valid_first_public_timestamp");
    if(!validIsin(event.isin)) reasons.push("missing_or_invalid_isin_identity");
    if(!DATE_RE.test(event.firstTradableSession||"")) reasons.push("missing_first_tradable_session");
    if(!event.sourceUrl||!event.sourceUrl.startsWith("https://")) reasons.push("missing_source_url");
    if(event.primarySourceVerified!==true) reasons.push("primary_source_not_verified");
    if(!event.tickerMappingEvidenceUrl||!event.tickerMappingEvidenceUrl.startsWith("https://")) reasons.push("missing_ticker_mapping_evidence");
    if(!event.ticker) reasons.push("missing_ticker");
    if(timestampValid&&DATE_RE.test(event.firstTradableSession||"")){
      const disclosureClock=cairoDisclosureClock(event.announcementTimestamp);
      if(disclosureClock){
        if(event.firstTradableSession<disclosureClock.date) reasons.push("first_tradable_session_precedes_public_disclosure");
        else if(event.firstTradableSession===disclosureClock.date&&disclosureClock.minutes>=EGX_SESSION_CLOSE_MINUTES)
          reasons.push("first_tradable_session_precedes_public_trading_session");
      }
    }
    const priceSeries=pricesByTicker[event.ticker];
    const basis=register.priceBasisByTicker?.[event.ticker]||"unknown";
    if(!priceSeries) reasons.push("missing_price_series");
    if(!APPROVED_PRICE_BASES.has(basis)) reasons.push("unreconciled_price_basis");
    if(!benchmarkSeries||!Array.isArray(benchmarkSeries.dates)||!Array.isArray(benchmarkSeries.closes)) reasons.push("missing_benchmark_series");
    if(reasons.length){eventResults.push({eventId:event.id||null,ticker:event.ticker||null,category:event.category||null,status:"blocked",blockingReasons:reasons,study:null});continue;}
    const series=buildEventSeries(priceSeries,benchmarkSeries);
    const eventPosition=series.dateToPosition.get(event.firstTradableSession);
    if(eventPosition===undefined){eventResults.push({eventId:event.id,ticker:event.ticker,category:event.category,status:"blocked",blockingReasons:["first_tradable_session_not_in_price_series"],study:null});continue;}
    if(!series.closes.has(event.firstTradableSession)){
      eventResults.push({eventId:event.id,ticker:event.ticker,category:event.category,status:"blocked",
        blockingReasons:["first_tradable_session_missing_stock_close"],study:null});continue;
    }
    const byDate=new Map(series.observations.map(row=>[row.date,row]));
    const estimationStart=Math.max(1,eventPosition-120);
    const estimationEnd=eventPosition-21;
    // Keep the full requested -120 through -21 interval as the denominator.
    const estimationSessionCount=ESTIMATION_WINDOW_SESSIONS;
    const estimation=[];
    for(let pos=estimationStart;pos<=estimationEnd;pos++){
      const row=byDate.get(series.dates[pos]);
      if(row) estimation.push(row);
    }
    const estimationCoverage=estimationSessionCount?estimation.length/estimationSessionCount:0;
    const model=estimateMarketModel(estimation,minEstimationObservations);
    if(!model.ok||model.n<minEstimationObservations||estimationCoverage<minEstimationCoverage){
      const reason=!model.ok?model.reason:model.n<minEstimationObservations?"insufficient_estimation_observations":"insufficient_estimation_coverage";
      eventResults.push({eventId:event.id,ticker:event.ticker,category:event.category,status:"blocked",
        blockingReasons:[reason],estimationObservations:model.n,estimationSessionCount,
        estimationCoverage:round(estimationCoverage,4),study:null});continue;
    }
    const relatedTransactionStages=(byTicker.get(event.ticker)||[])
      .filter(other=>other.id!==event.id&&event.transactionId&&other.transactionId===event.transactionId).map(other=>other.id);
    const nearby=(byTicker.get(event.ticker)||[]).filter(other=>other.id!==event.id).map(other=>({
      eventId:other.id,session:other.firstTradableSession,
      distanceSessions:series.dateToPosition.has(other.firstTradableSession)?series.dateToPosition.get(other.firstTradableSession)-eventPosition:null
    })).filter(other=>other.distanceSessions!==null&&Math.abs(other.distanceSessions)<=20);
    const windowResults=WINDOWS.map(window=>{
      const daily=[];
      for(let offset=window.from;offset<=window.to;offset++){
        const position=eventPosition+offset;
        if(position<1||position>=series.dates.length) return {window:window.label,status:"blocked_insufficient_window",carPct:null,observations:daily.length};
        const row=byDate.get(series.dates[position]);
        if(!row) return {window:window.label,status:"blocked_missing_aligned_return",carPct:null,observations:daily.length};
        const abnormal=row.stock-(model.alpha+model.beta*row.market);
        daily.push({date:row.date,offset,abnormalLogReturn:abnormal});
      }
      const cumulative=daily.reduce((sum,row)=>sum+row.abnormalLogReturn,0);
      return {window:window.label,status:"diagnostic",carPct:round((Math.exp(cumulative)-1)*100),observations:daily.length};
    });
    const eventClose=series.closes.get(event.firstTradableSession);
    const closeAt=offset=>series.closes.get(series.dates[eventPosition+offset]);
    const realizedReturn=(from,to)=>{
      const a=closeAt(from),b=closeAt(to);
      return finite(a)&&finite(b)&&a>0?round((b/a-1)*100):null;
    };
    const priorVolumes=[];
    for(let pos=Math.max(0,eventPosition-20);pos<eventPosition;pos++){
      const volume=series.volumes.get(series.dates[pos]);
      if(finite(volume)&&volume>0)priorVolumes.push(volume);
    }
    const eventVolume=series.volumes.get(event.firstTradableSession);
    const postReturns=[];
    for(let offset=1;offset<=20;offset++){
      const row=byDate.get(series.dates[eventPosition+offset]);
      if(row)postReturns.push(row.stock);
    }
    const postMean=postReturns.length?postReturns.reduce((sum,value)=>sum+value,0)/postReturns.length:0;
    const postVolatility=postReturns.length>1?Math.sqrt(postReturns.reduce((sum,value)=>sum+(value-postMean)**2,0)/(postReturns.length-1))*100:null;
    const futureCloses=[];
    for(let offset=1;offset<=20;offset++){
      const value=closeAt(offset);
      if(finite(value)&&finite(eventClose))futureCloses.push(value/eventClose-1);
    }
    const reactionProfile={
      realizedReturn0to5Pct:realizedReturn(0,5),
      realizedReturn0to20Pct:realizedReturn(0,20),
      followThroughDay5to20Pct:realizedReturn(5,20),
      postEventSessionsAvailable:postReturns.length,
      maxFavorableExcursion20Pct:futureCloses.length===20?round(Math.max(0,...futureCloses)*100):null,
      maxAdverseExcursion20Pct:futureCloses.length===20?round(Math.min(0,...futureCloses)*100):null,
      postEventDailyVolatility20Pct:postReturns.length===20?round(postVolatility,6):null,
      eventDayRelativeVolume:priorVolumes.length>=10&&finite(eventVolume)?round(eventVolume/quantile(priorVolumes,0.5),4):null,
      priorVolumeObservations:priorVolumes.length
    };
    eventResults.push({
      eventId:event.id,ticker:event.ticker,category:event.category,stage:event.stage||null,
      transactionId:event.transactionId||null,announcementTimestamp:event.announcementTimestamp,
      firstTradableSession:event.firstTradableSession,status:"computed",blockingReasons:[],
      estimationObservations:model.n,estimationSessionCount,estimationCoverage:round(estimationCoverage,4),alpha:round(model.alpha,9),beta:round(model.beta,6),
      nearbySameTickerEvents:nearby,relatedTransactionStageIds:relatedTransactionStages,
      confoundedByNearbyEvents:nearby.length>0,
      reactionProfile,windows:windowResults,
      limitations:["EGX30 market-model benchmark only; sector and size controls are not included.",
        "Event-study association is not proof of causation or a forward-return forecast.",
        "Event stages from one transaction may overlap and contaminate windows.",
        "No transaction costs, liquidity capacity, slippage, or intraday price discovery are modeled.",
        "Company/category profiles require at least five clean non-overlapping events and independent validation."]
    });
  }
  const clean=eventResults.filter(event=>event.status==="computed"&&!event.confoundedByNearbyEvents);
  const groups=new Map();
  for(const event of clean) for(const window of event.windows||[]){
    if(window.status!=="diagnostic"||!finite(window.carPct)) continue;
    const key=[event.ticker,event.category,window.window].join("|");
    if(!groups.has(key)) groups.set(key,{ticker:event.ticker,category:event.category,window:window.window,values:[],reaction:[],transactionIds:new Set()});
    const group=groups.get(key);
    // Retain stage diagnostics, but count each transaction once per company/category/window.
    const transactionKey=event.transactionId||event.eventId;
    if(group.transactionIds.has(transactionKey)) continue;
    group.transactionIds.add(transactionKey);
    group.values.push(window.carPct);
    group.reaction.push(event.reactionProfile);
  }
  const companyProfiles=[...groups.values()].map(group=>({
    ticker:group.ticker,category:group.category,window:group.window,eventCount:group.values.length,
    medianCARPct:round(quantile(group.values,0.5)),positiveCARRate:round(group.values.filter(value=>value>0).length/group.values.length,4),
    p25CARPct:round(quantile(group.values,0.25)),p75CARPct:round(quantile(group.values,0.75)),
    medianEventDayRelativeVolume:round(quantile(group.reaction.map(item=>item.eventDayRelativeVolume).filter(finite),0.5),4),
    medianRealizedReturn0to20Pct:round(quantile(group.reaction.map(item=>item.realizedReturn0to20Pct).filter(finite),0.5)),
    medianFollowThroughDay5to20Pct:round(quantile(group.reaction.map(item=>item.followThroughDay5to20Pct).filter(finite),0.5)),
    medianMaxFavorableExcursion20Pct:round(quantile(group.reaction.map(item=>item.maxFavorableExcursion20Pct).filter(finite),0.5)),
    medianMaxAdverseExcursion20Pct:round(quantile(group.reaction.map(item=>item.maxAdverseExcursion20Pct).filter(finite),0.5)),
    medianPostEventDailyVolatility20Pct:round(quantile(group.reaction.map(item=>item.postEventDailyVolatility20Pct).filter(finite),0.5)),
    evidenceStatus:group.values.length>=5?"minimum_sample_met_for_further_validation":"insufficient_company_event_history"
  }));
  const eligibleEvents=eventResults.filter(event=>event.status==="computed").length;
  return {
    schemaVersion:1,status:errors.length?"invalid_benchmark":"company_event_behavior_research_only",
    asOf:register.asOf||null,benchmark:"EGX30",
    totals:{registeredEvents:register.events.length,eligibleEvents,blockedEvents:eventResults.length-eligibleEvents,
      cleanNonOverlappingEvents:new Set(clean.map(event=>[event.ticker,event.category,event.transactionId||event.eventId].join("|"))).size,companyProfiles:companyProfiles.length},
    errors,events:eventResults,companyProfiles,
    policy:{signalUse:"blocked_research_only",factorPromotionAllowed:false,automaticEventSentimentAllowed:false,
      minimumEventsPerCompanyCategory:5,priceBasisRequired:["split_adjusted","total_return_adjusted"],
      noAutomaticPriceAdjustment:true}
  };
}

async function main(){
  const args=process.argv.slice(2),value=(key,fallback)=>{const i=args.indexOf(key);return i>=0?args[i+1]:fallback;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const registerPath=resolve(value("--register","data/reference/company-event-register.json"));
  const output=resolve(value("--out","/tmp/company-event-behavior-study.json"));
  const register=JSON.parse(await readFile(registerPath,"utf8"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const tickerDates=index.dates||[];
  const names=Array.isArray(index.tickers)?index.tickers:Object.values(index.tickers||{});
  const needed=[...new Set(register.events.map(event=>event.ticker).filter(Boolean))];
  const pricesByTicker={};
  for(const ticker of needed){
    if(!names.includes(ticker)) continue;
    try{
      const doc=JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"));
      const dates=[],closes=[],volumes=[];
      for(let i=0;i<Math.min(doc.i?.length||0,doc.c?.length||0);i++){
        const position=doc.i[i],close=doc.c[i];
        if(Number.isInteger(position)&&position>=0&&position<tickerDates.length&&finite(close)&&close>0){dates.push(tickerDates[position]);closes.push(close);volumes.push(finite(doc.v?.[i])?doc.v[i]:null);}
      }
      pricesByTicker[ticker]={dates,closes,volumes};
    }catch{pricesByTicker[ticker]=null;}
  }
  const market=JSON.parse(await readFile(join(inputDir,"index_series.json"),"utf8"));
  const benchmarkSeries={dates:(market.sessions||[]).map(row=>row.d),closes:(market.sessions||[]).map(row=>row.c)};
  const report=buildCompanyEventBehaviorStudy({register,pricesByTicker,benchmarkSeries});
  await mkdir(dirname(output),{recursive:true});
  await writeFile(output,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({output,status:report.status,totals:report.totals,policy:report.policy,blocked:report.events.filter(event=>event.status==="blocked").map(event=>({id:event.eventId,reasons:event.blockingReasons}))},null,2));
}
if(process.argv[1]&&new URL(import.meta.url).pathname===resolve(process.argv[1]))main().catch(error=>{console.error(error);process.exitCode=1;});
