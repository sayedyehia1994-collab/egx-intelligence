import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import "../assets/technical-engine.js";

const engine=globalThis.EGXTechnicalEngine;
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const sorted=a=>[...a].sort((x,y)=>x-y);
const quantile=(a,q)=>{if(!a.length)return null;const s=sorted(a),p=(s.length-1)*q,lo=Math.floor(p),hi=Math.ceil(p);return s[lo]+(s[hi]-s[lo])*(p-lo);};
const round=(v,n=5)=>finite(v)?Number(v.toFixed(n)):null;

function stats(values){
  return {
    n:values.length,
    meanPct:round(mean(values),4),
    medianPct:round(quantile(values,.5),4),
    positiveRatePct:values.length?round(100*values.filter(v=>v>0).length/values.length,2):null,
    hitPlus2RatePct:values.length?round(100*values.filter(v=>v>=2).length/values.length,2):null,
    p05Pct:round(quantile(values,.05),4),
    p95Pct:round(quantile(values,.95),4)
  };
}
function inRange(date,event){return date>=event.from&&date<=event.to;}
function overlaps(start,end,event){return start<=event.to&&end>=event.from;}

function normalizeTicker(index,doc){
  const dates=index?.dates||[],keys=["i","h","l","c","v"];
  const lengths=keys.map(k=>Array.isArray(doc?.[k])?doc[k].length:-1);
  if(lengths.some(n=>n<0)||new Set(lengths).size!==1)return {valid:false,reason:"array_length_mismatch",bars:[],rawBars:lengths[0]??0};
  const bars=[];let previous=-1,invalidIndices=0,invalidBars=0;
  for(let j=0;j<lengths[0];j++){
    const ix=doc.i[j];
    if(!Number.isInteger(ix)||ix<0||ix>=dates.length||ix<=previous||typeof dates[ix]!=="string"){invalidIndices++;continue;}
    previous=ix;
    const bar={date:dates[ix],index:ix,high:doc.h[j],low:doc.l[j],close:doc.c[j],volume:doc.v[j]};
    if(![bar.high,bar.low,bar.close].every(finite)||bar.high<=0||bar.low<=0||bar.close<=0||bar.high<bar.low||bar.close>bar.high||bar.close<bar.low||!(bar.volume===null||bar.volume===undefined||(finite(bar.volume)&&bar.volume>=0))){invalidBars++;continue;}
    bars.push(bar);
  }
  return {valid:invalidIndices===0&&invalidBars===0,bars,rawBars:lengths[0],invalidIndices,invalidBars,reason:invalidIndices?"invalid_indices":invalidBars?"invalid_ohlcv":null};
}

function eventMap(exclusions){
  const map=new Map();
  for(const event of exclusions?.events||[]){
    if(!event?.ticker||!event?.from||!event?.to)continue;
    if(!map.has(event.ticker))map.set(event.ticker,[]);
    const hardRegimeClassifications = new Set([
      "reported_final_delisting",
      "inactive_market_mandatory_delisting_process",
      "special_trading_mechanism_review"
    ]);
    map.get(event.ticker).push({...event,hard:hardRegimeClassifications.has(event.classification)});
  }
  return map;
}

function makeIndices(columns,horizon){
  const train=[],validation=[],holdout=[],holdoutNonOverlap=[],holdoutEventQuarantined=[];
  const annual={2024:[],2025:[],2026:[]};
  const returns=columns.returns[horizon],exitYears=columns.exitYears[horizon],hard=columns.hardPath[horizon],soft=columns.eventPath[horizon],nonOverlap=columns.nonOverlap[horizon];
  for(let i=0;i<columns.year.length;i++){
    const value=returns[i],year=columns.year[i],exitYear=exitYears[i];
    if(!finite(value)||hard[i])continue;
    if(year>=2019&&year<=2022&&exitYear<=2022)train.push(i);
    else if(year===2023&&exitYear<=2023)validation.push(i);
    else if(year>=2024&&year<=2026&&exitYear<=2026){
      holdout.push(i);
      if(nonOverlap[i])holdoutNonOverlap.push(i);
      if(!soft[i])holdoutEventQuarantined.push(i);
      annual[year].push(i);
    }
  }
  return {train,validation,holdout,holdoutNonOverlap,holdoutEventQuarantined,annual};
}

export function twoWayBlockBootstrap(indices,featureColumn,returnColumn,cuts,tickerIds,sessionIndices,{
  blockLength=20,replicates=500,minTickers=20,minBlocks=10,holdoutStartIndex=0,seed=987654321
}={}){
  if(cuts.some(value=>!finite(value)))return {available:false,reason:"training_cutoffs_unavailable",tickerClusters:0,dateBlocks:0,replicates:0,pValue:null,qValue:null,ci95LowerPct:null,ci95UpperPct:null};
  const cells=new Map(),tickerCounts=new Map(),blockSet=new Set();
  let lowSum=0,lowCount=0,highSum=0,highCount=0;
  for(const index of indices){
    const value=featureColumn[index],ret=returnColumn[index],session=sessionIndices[index];
    if(!finite(value)||!finite(ret)||!Number.isInteger(session)||session<holdoutStartIndex)continue;
    let bucket=4;
    for(let k=0;k<cuts.length;k++){if(value<=cuts[k]){bucket=k;break;}}
    if(bucket!==0&&bucket!==4)continue;
    const ticker=tickerIds[index],block=Math.floor((session-holdoutStartIndex)/blockLength);
    const key=ticker+"|"+block;
    if(!cells.has(key))cells.set(key,{ticker,block,lowSum:0,lowCount:0,highSum:0,highCount:0});
    const cell=cells.get(key);
    if(bucket===0){cell.lowSum+=ret;cell.lowCount++;lowSum+=ret;lowCount++;}
    else{cell.highSum+=ret;cell.highCount++;highSum+=ret;highCount++;}
    if(!tickerCounts.has(ticker))tickerCounts.set(ticker,{low:0,high:0});
    const tc=tickerCounts.get(ticker);
    if(bucket===0)tc.low++;else tc.high++;
    blockSet.add(block);
  }
  const tickers=[...tickerCounts.keys()];
  const lowTailTickers=[...tickerCounts.values()].filter(v=>v.low>0).length;
  const highTailTickers=[...tickerCounts.values()].filter(v=>v.high>0).length;
  const blocks=[...blockSet].sort((a,b)=>a-b);
  if(tickers.length<minTickers||blocks.length<minBlocks||!lowCount||!highCount){
    return {available:false,reason:"insufficient_ticker_or_date_blocks",tickerClusters:tickers.length,lowTailTickerClusters:lowTailTickers,highTailTickerClusters:highTailTickers,dateBlocks:blocks.length,replicates:0,pValue:null,qValue:null,ci95LowerPct:null,ci95UpperPct:null};
  }
  const observed=highSum/highCount-lowSum/lowCount;
  const maxTicker=Math.max(...tickers),maxBlock=Math.max(...blocks);
  const tickerMultiplicity=new Int16Array(maxTicker+1),blockMultiplicity=new Int16Array(maxBlock+1);
  let state=(seed>>>0)||0x9e3779b9;
  const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
  const spreads=[];
  for(let b=0;b<replicates;b++){
    tickerMultiplicity.fill(0);blockMultiplicity.fill(0);
    for(let j=0;j<tickers.length;j++)tickerMultiplicity[tickers[Math.floor(random()*tickers.length)]]++;
    for(let j=0;j<blocks.length;j++)blockMultiplicity[blocks[Math.floor(random()*blocks.length)]]++;
    let lo=0,lc=0,hi=0,hc=0;
    for(const cell of cells.values()){
      const weight=tickerMultiplicity[cell.ticker]*blockMultiplicity[cell.block];
      if(!weight)continue;
      lo+=cell.lowSum*weight;lc+=cell.lowCount*weight;
      hi+=cell.highSum*weight;hc+=cell.highCount*weight;
    }
    if(lc&&hc)spreads.push(hi/hc-lo/lc);
  }
  const deviations=spreads.map(value=>Math.abs(value-observed));
  const pValue=spreads.length?(1+deviations.filter(value=>value>=Math.abs(observed)).length)/(spreads.length+1):null;
  return {
    available:spreads.length>0,reason:"two_way_ticker_and_session_block_bootstrap",
    tickerClusters:tickers.length,lowTailTickerClusters:lowTailTickers,highTailTickerClusters:highTailTickers,dateBlocks:blocks.length,blockLengthSessions:blockLength,
    replicates:spreads.length,observedSpreadPct:round(observed,4),
    ci95LowerPct:round(quantile(spreads,.025),4),ci95UpperPct:round(quantile(spreads,.975),4),
    pValue:round(pValue,6),qValue:null,
    probabilityPositivePct:spreads.length?round(100*spreads.filter(v=>v>0).length/spreads.length,2):null
  };
}

function summarizeIndices(indices,featureColumn,returnColumn,cuts){
  if(cuts.some(value=>!finite(value)))return {overall:stats([]),quintiles:Array.from({length:5},()=>stats([])),topMinusBottomMeanPct:null};
  const overall=[],bins=[[],[],[],[],[]];
  for(const index of indices){
    const value=featureColumn[index],ret=returnColumn[index];
    if(!finite(value)||!finite(ret))continue;
    let bucket=4;
    for(let k=0;k<cuts.length;k++){if(value<=cuts[k]){bucket=k;break;}}
    overall.push(ret);bins[bucket].push(ret);
  }
  const quintiles=bins.map(stats);
  return {overall:stats(overall),quintiles,topMinusBottomMeanPct:quintiles[4].meanPct===null||quintiles[0].meanPct===null?null:round(quintiles[4].meanPct-quintiles[0].meanPct,4)};
}

function summarizeSpreadIndices(indices,featureColumn,returnColumn,cuts){
  if(cuts.some(value=>!finite(value)))return {overall:{n:0,meanPct:null,positiveRatePct:null},quintiles:Array.from({length:5},()=>({n:0,meanPct:null})),topMinusBottomMeanPct:null};
  const sums=Array(5).fill(0),counts=Array(5).fill(0);
  let total=0,positive=0,overallSum=0;
  for(const index of indices){
    const value=featureColumn[index],ret=returnColumn[index];
    if(!finite(value)||!finite(ret))continue;
    let bucket=4;
    for(let k=0;k<cuts.length;k++){if(value<=cuts[k]){bucket=k;break;}}
    sums[bucket]+=ret;counts[bucket]++;
    overallSum+=ret;total++;if(ret>0)positive++;
  }
  const quintiles=counts.map((n,k)=>({n,meanPct:n?round(sums[k]/n,4):null}));
  return {
    overall:{n:total,meanPct:total?round(overallSum/total,4):null,positiveRatePct:total?round(100*positive/total,2):null},
    quintiles,
    topMinusBottomMeanPct:counts[0]&&counts[4]?round(sums[4]/counts[4]-sums[0]/counts[0],4):null
  };
}

export function clusterBootstrap(indices,featureColumn,returnColumn,cuts,tickerIds,{replicates=500,minClusters=20,seed=1234567}={}){
  if(cuts.some(value=>!finite(value)))return {available:false,reason:"training_cutoffs_unavailable",clusters:0,replicates:0,ci95LowerPct:null,ci95UpperPct:null,probabilityPositivePct:null};
  const byTicker=new Map();
  for(const index of indices){
    const value=featureColumn[index],ret=returnColumn[index];
    if(!finite(value)||!finite(ret))continue;
    let bucket=4;
    for(let k=0;k<cuts.length;k++){if(value<=cuts[k]){bucket=k;break;}}
    if(bucket!==0&&bucket!==4)continue;
    const id=tickerIds[index];
    if(!byTicker.has(id))byTicker.set(id,{lowSum:0,lowCount:0,highSum:0,highCount:0});
    const group=byTicker.get(id);
    if(bucket===0){group.lowSum+=ret;group.lowCount++;}
    else{group.highSum+=ret;group.highCount++;}
  }
  const clusters=[...byTicker.values()];
  const lowTailClusters=clusters.filter(x=>x.lowCount>0).length;
  const highTailClusters=clusters.filter(x=>x.highCount>0).length;
  if(clusters.length<minClusters||!lowTailClusters||!highTailClusters)return {available:false,reason:"insufficient_ticker_clusters",clusters:clusters.length,lowTailClusters,highTailClusters,replicates:0,ci95LowerPct:null,ci95UpperPct:null,probabilityPositivePct:null};
  let state=(seed>>>0)||0x9e3779b9;
  const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
  const spreads=[];
  for(let b=0;b<replicates;b++){
    let lowSum=0,lowCount=0,highSum=0,highCount=0;
    for(let j=0;j<clusters.length;j++){
      const group=clusters[Math.floor(random()*clusters.length)];
      lowSum+=group.lowSum;lowCount+=group.lowCount;
      highSum+=group.highSum;highCount+=group.highCount;
    }
    if(lowCount&&highCount)spreads.push(highSum/highCount-lowSum/lowCount);
  }
  return {
    available:spreads.length>0,reason:spreads.length?"ticker_cluster_bootstrap":"no_valid_replicates",
    clusters:clusters.length,lowTailClusters,highTailClusters,replicates:spreads.length,
    meanSpreadPct:round(mean(spreads),4),medianSpreadPct:round(quantile(spreads,.5),4),
    ci95LowerPct:round(quantile(spreads,.025),4),ci95UpperPct:round(quantile(spreads,.975),4),
    probabilityPositivePct:spreads.length?round(100*spreads.filter(v=>v>0).length/spreads.length,2):null
  };
}

export function buildTemporalPermutationPreflight(index,columns,{
  horizons=[1,5,20,60,120,250],years=[2024,2025,2026],minimumBlocks=8,minimumTickers=20,minimumRetentionPct=80,features=null,includeSupportRows=false
}={}){
  const dates=index?.dates||[];
  const featureNames=features||Object.keys(columns?.features||{});
  const tickerNames=Array.isArray(index?.tickers)?index.tickers:Object.keys(index?.tickers||{});
  const results=[];
  const rowByTickerSession=new Map();
  for(let row=0;row<(columns?.sessionIndex?.length||0);row++){
    rowByTickerSession.set(columns.tickerId[row]+":"+columns.sessionIndex[row],row);
  }
  for(const year of years){
    const yearPositions=[];
    for(let i=0;i<dates.length;i++)if(Number(dates[i].slice(0,4))===year)yearPositions.push(i);
    for(const horizon of horizons){
      const blockLength=Math.max(20,horizon+1);
      const blockCount=Math.floor(yearPositions.length/blockLength);
      const blocks=Array.from({length:blockCount},(_,b)=>({
        id:b,start:yearPositions[b*blockLength],end:yearPositions[(b+1)*blockLength-1],
        positions:yearPositions.slice(b*blockLength,(b+1)*blockLength)
      }));
      const blockByPosition=new Map();
      for(const block of blocks)for(let offset=0;offset<blockLength;offset++)blockByPosition.set(block.start+offset,{blockId:block.id,offset});
      const droppedSessions=yearPositions.length-blockCount*blockLength;
      for(const featureName of featureNames){
        const featureColumn=columns.features[featureName];
        const returnColumn=columns.returns[horizon]||[];
        const exitYears=columns.exitYears[horizon]||[];
        const hardPath=columns.hardPath[horizon]||[];
        let rawEligible=0,commonSupport=0;
        const supportedTickers=new Set(),rawTickers=new Set();
        const byTicker={};
        const supportRows=[];
        for(let row=0;row<columns.sessionIndex.length;row++){
          if(columns.year[row]!==year||!finite(returnColumn[row])||hardPath[row])continue;
          if(exitYears[row]!==year)continue;
          const position=columns.sessionIndex[row],target=blockByPosition.get(position);
          if(!target)continue;
          rawEligible++;rawTickers.add(columns.tickerId[row]);
          const ticker=columns.tickerId[row],tickerKey=String(ticker);
          let complete=true;
          for(const sourceBlock of blocks){
            const sourcePosition=sourceBlock.start+target.offset;
            const sourceRow=rowByTickerSession.get(ticker+":"+sourcePosition);
            if(sourceRow===undefined||!finite(featureColumn[sourceRow])){complete=false;break;}
          }
          if(!byTicker[tickerKey])byTicker[tickerKey]={rawEligible:0,commonSupport:0};
          byTicker[tickerKey].rawEligible++;
          if(complete){
            commonSupport++;supportedTickers.add(ticker);
            byTicker[tickerKey].commonSupport++;
            supportRows.push(row);
          }
        }
        const retentionPct=rawEligible?100*commonSupport/rawEligible:0;
        const reasons=[];
        if(blockCount<minimumBlocks)reasons.push("insufficient_complete_blocks");
        if(retentionPct<minimumRetentionPct)reasons.push("common_support_below_minimum_retention");
        if(supportedTickers.size<minimumTickers)reasons.push("insufficient_supported_tickers");
        results.push({
          year,horizonTickerBars:horizon,feature:featureName,blockLengthSessions:blockLength,
          completeBlocks:blockCount,droppedTailSessions:droppedSessions,
          rawEligibleObservations:rawEligible,commonSupportObservations:commonSupport,
          retentionPct:Number(retentionPct.toFixed(4)),
          rawEligibleTickers:rawTickers.size,supportedTickers:supportedTickers.size,
          unavailableReasons:reasons,available:reasons.length===0,
          tickerSupport:Object.fromEntries(Object.entries(byTicker).map(([id,value])=>[tickerNames[Number(id)]||id,value]).sort((a,b)=>a[0].localeCompare(b[0]))),
          ...(includeSupportRows?{supportRows}: {})
        });
      }
    }
  }
  return {
    method:"exact-session common-support preflight for shared calendar-block feature permutations",
    thresholds:{minimumCompleteBlocksPerYear:minimumBlocks,minimumSupportedTickers:minimumTickers,minimumRetentionPct},
    status:"preflight_only_no_permutations_run",
    results
  };
}


function factorialCapped(n,cap=1e12){
  let value=1;
  for(let i=2;i<=n;i++){value*=i;if(value>cap)return cap;}
  return value;
}
function permutationPlan(blockCount,requested,seed){
  const total=factorialCapped(blockCount)-1;
  const target=Math.min(requested,total);
  const permutations=[];
  if(total<=requested){
    const current=Array.from({length:blockCount},(_,i)=>i);
    const visit=position=>{
      if(position===blockCount){
        if(current.some((value,i)=>value!==i))permutations.push([...current]);
        return;
      }
      for(let i=position;i<blockCount;i++){
        [current[position],current[i]]=[current[i],current[position]];
        visit(position+1);
        [current[position],current[i]]=[current[i],current[position]];
      }
    };
    visit(0);
  }else{
    let state=(seed>>>0)||0x9e3779b9;
    const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
    const seen=new Set();
    while(permutations.length<target){
      const next=Array.from({length:blockCount},(_,i)=>i);
      for(let i=next.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [next[i],next[j]]=[next[j],next[i]];
      }
      if(next.every((value,i)=>value===i))continue;
      const signature=next.join(",");
      if(seen.has(signature))continue;
      seen.add(signature);permutations.push(next);
    }
  }
  let hash=2166136261;
  for(const permutation of permutations){
    const signature=permutation.join(",")+";";
    for(let i=0;i<signature.length;i++){hash^=signature.charCodeAt(i);hash=Math.imul(hash,16777619);}
  }
  return {permutations,unique:permutations.length,digest:(hash>>>0).toString(16).padStart(8,"0")};
}
function featureBucket(value,cuts){
  for(let i=0;i<cuts.length;i++)if(value<=cuts[i])return i;
  return 4;
}
export function runTemporalBlockPermutation(index,columns,featureName,horizon,cuts,{
  years=[2024,2025,2026],preflightResults=null,replicates=5000,minimumBlocks=8,minimumTickers=20,minimumRetentionPct=80,seed=20261228
}={}){
  if(!Array.isArray(cuts)||cuts.length!==4||cuts.some(value=>!finite(value))){
    return {available:false,reason:"training_cutoffs_unavailable",feature:featureName,horizonTickerBars:horizon,pValue:null,qValue:null};
  }
  const support=preflightResults||buildTemporalPermutationPreflight(index,columns,{
    horizons:[horizon],years,minimumBlocks,minimumTickers,minimumRetentionPct,features:[featureName],includeSupportRows:true
  }).results;
  const byYear=new Map(support.map(item=>[item.year,item]));
  const yearData=[];
  for(const year of years){
    const item=byYear.get(year);
    if(!item||!item.available||!Array.isArray(item.supportRows)){
      return {
        available:false,reason:"common_support_or_block_feasibility_gate_failed",
        feature:featureName,horizonTickerBars:horizon,pValue:null,qValue:null,
        yearSupport:support.map(({supportRows,...rest})=>rest)
      };
    }
    const dates=index?.dates||[];
    const yearPositions=[];
    for(let i=0;i<dates.length;i++)if(Number(dates[i].slice(0,4))===year)yearPositions.push(i);
    const blockLength=Math.max(20,horizon+1),blockCount=Math.floor(yearPositions.length/blockLength);
    const blocks=Array.from({length:blockCount},(_,b)=>({id:b,start:yearPositions[b*blockLength]}));
    const blockByPosition=new Map();
    for(const block of blocks)for(let offset=0;offset<blockLength;offset++)blockByPosition.set(block.start+offset,{blockId:block.id,offset});
    const rowsByTargetBlock=Array.from({length:blockCount},()=>[]);
    for(const row of item.supportRows){
      const target=blockByPosition.get(columns.sessionIndex[row]);
      if(target)rowsByTargetBlock[target.blockId].push({row,offset:target.offset});
    }
    const rowByTickerSession=new Map();
    for(let row=0;row<columns.sessionIndex.length;row++)rowByTickerSession.set(columns.tickerId[row]+":"+columns.sessionIndex[row],row);
    const featureColumn=columns.features[featureName],returnColumn=columns.returns[horizon];
    const matrix=Array.from({length:blockCount},()=>Array.from({length:blockCount},()=>({lowSum:0,lowCount:0,highSum:0,highCount:0})));
    for(let targetBlock=0;targetBlock<blockCount;targetBlock++){
      for(let sourceBlock=0;sourceBlock<blockCount;sourceBlock++){
        const cell=matrix[targetBlock][sourceBlock];
        const sourceStart=blocks[sourceBlock].start;
        for(const entry of rowsByTargetBlock[targetBlock]){
          const row=entry.row,ticker=columns.tickerId[row];
          const sourceRow=rowByTickerSession.get(ticker+":"+(sourceStart+entry.offset));
          if(sourceRow===undefined||!finite(featureColumn[sourceRow]))return {
            available:false,reason:"common_support_consistency_failure",feature:featureName,horizonTickerBars:horizon,pValue:null,qValue:null
          };
          const bucket=featureBucket(featureColumn[sourceRow],cuts),ret=returnColumn[row];
          if(bucket===0){cell.lowSum+=ret;cell.lowCount++;}
          else if(bucket===4){cell.highSum+=ret;cell.highCount++;}
        }
      }
    }
    const effectiveSeed=(seed^(blockLength*2246822519)^(year*3266489917))>>>0;
    const plan=permutationPlan(blockCount,replicates,effectiveSeed);
    yearData.push({year,item,blocks,matrix,plan,effectiveSeed});
  }
  const aggregate=assignment=>{
    let lowSum=0,lowCount=0,highSum=0,highCount=0;
    for(let y=0;y<yearData.length;y++){
      const {matrix}=yearData[y],mapping=assignment?assignment[y]:Array.from({length:matrix.length},(_,i)=>i);
      for(let target=0;target<matrix.length;target++){
        const cell=matrix[target][mapping[target]];
        lowSum+=cell.lowSum;lowCount+=cell.lowCount;highSum+=cell.highSum;highCount+=cell.highCount;
      }
    }
    return lowCount&&highCount?highSum/highCount-lowSum/lowCount:null;
  };
  const observed=aggregate(null);
  const count=Math.min(...yearData.map(y=>y.plan.unique));
  const placebo=[];
  for(let replicate=0;replicate<count;replicate++){
    placebo.push(aggregate(yearData.map(y=>y.plan.permutations[replicate])));
  }
  const valid=placebo.filter(finite);
  if(!finite(observed)||!valid.length)return {
    available:false,reason:"no_valid_observed_or_permuted_spreads",feature:featureName,horizonTickerBars:horizon,pValue:null,qValue:null,
    observedSpreadPct:round(observed,6),replicates:valid.length
  };
  const placeboMedian=quantile(valid,.5);
  const centeredDistance=Math.abs(observed-placeboMedian);
  const centeredExtreme=valid.filter(value=>Math.abs(value-placeboMedian)>=centeredDistance).length;
  const uncenteredExtreme=valid.filter(value=>Math.abs(value)>=Math.abs(observed)).length;
  // Equal-tail randomization p-value does not assume a symmetric placebo
  // distribution: double the smaller empirical tail around the observed statistic.
  const lowerTail=(1+valid.filter(value=>value<=observed).length)/(valid.length+1);
  const upperTail=(1+valid.filter(value=>value>=observed).length)/(valid.length+1);
  const equalTailPValue=Math.min(1,2*Math.min(lowerTail,upperTail));
  const pValue=(1+centeredExtreme)/(valid.length+1);
  const uncenteredPValue=(1+uncenteredExtreme)/(valid.length+1);
  const planDigest=yearData.map(y=>y.year+":"+y.plan.digest).join("|");
  return {
    available:true,reason:"shared_calendar_block_feature_permutation_placebo",
    feature:featureName,horizonTickerBars:horizon,blockLengthSessions:Math.max(20,horizon+1),
    observedSpreadPct:round(observed,6),placeboMedianPct:round(placeboMedian,6),
    placeboP02_5Pct:round(quantile(valid,.025),6),placeboP97_5Pct:round(quantile(valid,.975),6),
    empiricalTwoSidedP:round(pValue,6),uncenteredTwoSidedP:round(uncenteredPValue,6),
    equalTailTwoSidedP:round(equalTailPValue,6),
    monteCarloResolution:round(1/(valid.length+1),6),replicates:valid.length,seed:seed>>>0,
    effectiveSeedsByYear:Object.fromEntries(yearData.map(y=>[y.year,y.effectiveSeed])),
    randomGenerator:"xorshift32-seeded Fisher-Yates; unique non-identity permutations sampled without replacement",
    uniquePermutationsByYear:Object.fromEntries(yearData.map(y=>[y.year,y.plan.unique])),
    permutationPlanDigest:planDigest,
    yearSupport:yearData.map(({year,item})=>({
      year,completeBlocks:item.completeBlocks,droppedTailSessions:item.droppedTailSessions,
      rawEligibleObservations:item.rawEligibleObservations,commonSupportObservations:item.commonSupportObservations,
      retentionPct:item.retentionPct,rawEligibleTickers:item.rawEligibleTickers,supportedTickers:item.supportedTickers
    }))
  };
}

export function buildTechnicalFactorStudy(index,documents,exclusions={},{
  horizons=[1,5,20,60,120,250],minimumBars=200,bootstrapReplicates=500,minBootstrapClusters=20,dateBlockLength=20,dateBootstrapReplicates=500,minDateBootstrapTickers=20,minDateBlocks=10
}={}){
  const names=Array.isArray(index?.tickers)?index.tickers:Object.keys(index?.tickers||documents||{});
  const byTickerEvents=eventMap(exclusions);
  const featureNames=["rsi14","adx14","diSpread14","cci20","relativeVolume30","distanceSma20Pct","distanceSma50Pct","distanceSma200Pct","atr14Pct","atr10To50","momentum20Pct"];
  const columns={
    year:[],tickerId:[],sessionIndex:[],
    features:Object.fromEntries(featureNames.map(name=>[name,[]])),
    returns:Object.fromEntries(horizons.map(h=>[h,[]])),
    exitYears:Object.fromEntries(horizons.map(h=>[h,[]])),
    hardPath:Object.fromEntries(horizons.map(h=>[h,[]])),
    eventPath:Object.fromEntries(horizons.map(h=>[h,[]])),
    nonOverlap:Object.fromEntries(horizons.map(h=>[h,[]]))
  };
  const audit={tickersExpected:names.length,tickerFilesLoaded:0,missingFiles:0,blockedTickers:0,shortHistoryTickers:0,usableTickers:0,totalValidBars:0,invalidIndices:0,invalidBars:0,observations:0,hardExcludedPaths:Object.fromEntries(horizons.map(h=>[String(h),0])),hardLookbackExcludedPaths:Object.fromEntries(horizons.map(h=>[String(h),0])),hardLookbackFeatureRowsMasked:0,eventQuarantinedPaths:Object.fromEntries(horizons.map(h=>[String(h),0]))};

  for(let tickerId=0;tickerId<names.length;tickerId++){
    const ticker=names[tickerId];
    const doc=documents?.[ticker];
    if(!doc){audit.missingFiles++;continue;}
    audit.tickerFilesLoaded++;
    const normalized=normalizeTicker(index,doc);
    audit.invalidIndices+=normalized.invalidIndices||0;
    audit.invalidBars+=normalized.invalidBars||0;
    if(!normalized.valid){audit.blockedTickers++;continue;}
    const bars=normalized.bars;
    const validation=engine.validateBars(bars);
    if(!validation.valid){audit.blockedTickers++;continue;}
    audit.totalValidBars+=bars.length;
    if(bars.length<minimumBars){audit.shortHistoryTickers++;continue;}
    audit.usableTickers++;

    const calculated=engine.calculate(bars,{smaPeriods:[20,50,200],rsiPeriod:14,atrPeriod:14,adxPeriod:14,cciPeriod:20,relativeVolumePeriod:30});
    const atr10=engine.atr(bars,10),atr50=engine.atr(bars,50);
    const tickerEvents=byTickerEvents.get(ticker)||[];
    const firstEligible=minimumBars-1;

    for(let i=firstEligible;i<bars.length;i++){
      const bar=bars[i],row=calculated.rows[i];
      const sma20=row.sma["20"],sma50=row.sma["50"],sma200=row.sma["200"];
      const feature={
        rsi14:row.rsi,
        adx14:row.adx,
        diSpread14:row.plusDI===null||row.minusDI===null?null:row.plusDI-row.minusDI,
        cci20:row.cci,
        relativeVolume30:row.relativeVolume,
        distanceSma20Pct:sma20===null?null:(bar.close/sma20-1)*100,
        distanceSma50Pct:sma50===null?null:(bar.close/sma50-1)*100,
        distanceSma200Pct:sma200===null?null:(bar.close/sma200-1)*100,
        atr14Pct:row.atr===null?null:row.atr/bar.close*100,
        atr10To50:atr10[i]===null||atr50[i]===null||atr50[i]===0?null:atr10[i]/atr50[i],
        momentum20Pct:i<20?null:(bar.close/bars[i-20].close-1)*100
      };
      const featureStartDate=bars[Math.max(0,i-199)].date;
      const hardLookbackAtSignal=tickerEvents.some(e=>e.hard&&overlaps(featureStartDate,bar.date,e));
      if(hardLookbackAtSignal)audit.hardLookbackFeatureRowsMasked++;
      const year=Number(bar.date.slice(0,4));
      columns.year.push(year);columns.tickerId.push(tickerId);columns.sessionIndex.push(bar.index);
      for(const name of featureNames)columns.features[name].push(!hardLookbackAtSignal&&finite(feature[name])?feature[name]:NaN);
      for(const h of horizons){
        const endIndex=i+h;
        if(endIndex>=bars.length){
          columns.returns[h].push(NaN);columns.exitYears[h].push(0);
          columns.hardPath[h].push(0);columns.eventPath[h].push(0);columns.nonOverlap[h].push(0);
          continue;
        }
        const endDate=bars[endIndex].date;
        const hard=hardLookbackAtSignal||tickerEvents.some(e=>e.hard&&overlaps(bar.date,endDate,e));
        const soft=tickerEvents.some(e=>!e.hard&&overlaps(bar.date,endDate,e));
        columns.returns[h].push((bars[endIndex].close/bar.close-1)*100);
        columns.exitYears[h].push(Number(endDate.slice(0,4)));
        columns.hardPath[h].push(hard?1:0);
        columns.eventPath[h].push(soft?1:0);
        columns.nonOverlap[h].push(((i-firstEligible)%(h+1))===0?1:0);
        if(hard)audit.hardExcludedPaths[String(h)]++;
        if(hardLookbackAtSignal)audit.hardLookbackExcludedPaths[String(h)]++;
        if(soft)audit.eventQuarantinedPaths[String(h)]++;
      }
    }
  }
  audit.observations=columns.year.length;

  const trainingCutoffsByKey=new Map();
  const results=[];
  for(const horizon of horizons){
    const split=makeIndices(columns,horizon);
    for(const featureName of featureNames){
      const featureColumn=columns.features[featureName],returnColumn=columns.returns[horizon];
      const trainValues=[];
      for(const index of split.train){const value=featureColumn[index];if(finite(value))trainValues.push(value);}
      const cuts=[.2,.4,.6,.8].map(q=>quantile(trainValues,q));
      trainingCutoffsByKey.set(horizon+":"+featureName,cuts);
      const summarize=indices=>summarizeIndices(indices,featureColumn,returnColumn,cuts);
      const bootstrap=(indices,setCode)=>clusterBootstrap(indices,featureColumn,returnColumn,cuts,columns.tickerId,{replicates:bootstrapReplicates,minClusters:minBootstrapClusters,seed:(2166136261^(horizon*16777619)^(featureNames.indexOf(featureName)*374761393)^setCode)>>>0});
      // Extend 10/40-session dependence sensitivity across every feature and horizon.
      // Keep the primary 20-session bootstrap and its FDR family unchanged.
      const blockLengthSensitivity=[10,40].map(blockLengthSessions=>({
          blockLengthSessions,
          ...twoWayBlockBootstrap(split.holdout,featureColumn,returnColumn,cuts,columns.tickerId,columns.sessionIndex,{
            blockLength:blockLengthSessions,replicates:dateBootstrapReplicates,minTickers:minDateBootstrapTickers,minBlocks:minDateBlocks,
            holdoutStartIndex:Math.max(0,index.dates.findIndex(d=>d>="2024-01-01")),
            seed:(2246822519^(horizon*3266489917)^(featureNames.indexOf(featureName)*668265263)^blockLengthSessions)>>>0
          })
        }));
      const annual={};
      for(const year of [2024,2025,2026])annual[year]=summarizeSpreadIndices(split.annual[year],featureColumn,returnColumn,cuts);
      results.push({
        horizonTickerBars:horizon,feature:featureName,
        trainingCutoffs:cuts.map(v=>round(v,8)),
        training:summarize(split.train),
        validation:summarize(split.validation),
        holdout:summarize(split.holdout),
        holdoutNonOverlapping:summarizeSpreadIndices(split.holdoutNonOverlap,featureColumn,returnColumn,cuts),
        holdoutEventQuarantined:summarizeSpreadIndices(split.holdoutEventQuarantined,featureColumn,returnColumn,cuts),
        holdoutTickerClusterBootstrap:bootstrap(split.holdout,1),
        holdoutNonOverlappingTickerClusterBootstrap:bootstrap(split.holdoutNonOverlap,2),
        holdoutEventQuarantinedTickerClusterBootstrap:bootstrap(split.holdoutEventQuarantined,3),
        holdoutTwoWayBlockBootstrap:twoWayBlockBootstrap(split.holdout,featureColumn,returnColumn,cuts,columns.tickerId,columns.sessionIndex,{blockLength:dateBlockLength,replicates:dateBootstrapReplicates,minTickers:minDateBootstrapTickers,minBlocks:minDateBlocks,holdoutStartIndex:Math.max(0,index.dates.findIndex(d=>d>="2024-01-01")),seed:(374761393^(horizon*668265263)^(featureNames.indexOf(featureName)*2246822519))>>>0}),
        holdoutEventQuarantinedTwoWayBlockBootstrap:twoWayBlockBootstrap(split.holdoutEventQuarantined,featureColumn,returnColumn,cuts,columns.tickerId,columns.sessionIndex,{blockLength:dateBlockLength,replicates:dateBootstrapReplicates,minTickers:minDateBootstrapTickers,minBlocks:minDateBlocks,holdoutStartIndex:Math.max(0,index.dates.findIndex(d=>d>="2024-01-01")),seed:(668265263^(horizon*2246822519)^(featureNames.indexOf(featureName)*3266489917)^4)>>>0}),
        holdoutBlockLengthSensitivity:blockLengthSensitivity,
        holdoutAnnual:annual
      });
    }
  }
  const tested=results.filter(r=>r.holdoutTwoWayBlockBootstrap.available&&finite(r.holdoutTwoWayBlockBootstrap.pValue)).sort((a,b)=>a.holdoutTwoWayBlockBootstrap.pValue-b.holdoutTwoWayBlockBootstrap.pValue);
  let runningQ=1;
  for(let i=tested.length-1;i>=0;i--){
    const q=Math.min(1,tested[i].holdoutTwoWayBlockBootstrap.pValue*tested.length/(i+1));
    runningQ=Math.min(runningQ,q);
    tested[i].holdoutTwoWayBlockBootstrap.qValue=round(runningQ,6);
  }
  const eventQuarantinedTested=results.filter(r=>r.holdoutEventQuarantinedTwoWayBlockBootstrap.available&&finite(r.holdoutEventQuarantinedTwoWayBlockBootstrap.pValue)).sort((a,b)=>a.holdoutEventQuarantinedTwoWayBlockBootstrap.pValue-b.holdoutEventQuarantinedTwoWayBlockBootstrap.pValue);
  let eventQuarantinedRunningQ=1;
  for(let i=eventQuarantinedTested.length-1;i>=0;i--){
    const q=Math.min(1,eventQuarantinedTested[i].holdoutEventQuarantinedTwoWayBlockBootstrap.pValue*eventQuarantinedTested.length/(i+1));
    eventQuarantinedRunningQ=Math.min(eventQuarantinedRunningQ,q);
    eventQuarantinedTested[i].holdoutEventQuarantinedTwoWayBlockBootstrap.qValue=round(eventQuarantinedRunningQ,6);
  }
  const eventQuarantinedTwoWayBlockBootstrap={
    status:"event_quarantined_robustness_sensitivity_not_primary",
    method:"same two-way ticker/date-block bootstrap applied only to holdout ticker paths outside registered issuer-event and corporate-action windows",
    testingFamily:"separate Benjamini-Hochberg family across available event-quarantined feature x horizon tests; never pooled with the primary holdout family",
    tests:eventQuarantinedTested.length,
    unavailableTests:results.length-eventQuarantinedTested.length,
    alpha:0.05,
    interpretation:"Robustness sensitivity only. Event-window removal changes the target sample and cannot replace the primary holdout result or establish event causality.",
    results:results.map(r=>({horizonTickerBars:r.horizonTickerBars,feature:r.feature,...r.holdoutEventQuarantinedTwoWayBlockBootstrap}))
  };
  const temporalPermutationPreflightInternal=buildTemporalPermutationPreflight(index,columns,{horizons,minimumBlocks:8,minimumTickers:20,minimumRetentionPct:80,includeSupportRows:true});
  const temporalPermutationPreflight={
    ...temporalPermutationPreflightInternal,
    status:"common_support_preflight_complete",
    results:temporalPermutationPreflightInternal.results.map(({supportRows,...item})=>item)
  };
  const rankingByHorizon={};
  for(const h of horizons){
    rankingByHorizon[h]=results.filter(r=>r.horizonTickerBars===h).sort((a,b)=>(b.training.topMinusBottomMeanPct??-Infinity)-(a.training.topMinusBottomMeanPct??-Infinity)).map((r,i)=>({
      trainingRank:i+1,feature:r.feature,trainingSpreadPct:r.training.topMinusBottomMeanPct,
      validationSpreadPct:r.validation.topMinusBottomMeanPct,holdoutSpreadPct:r.holdout.topMinusBottomMeanPct,
      holdoutNonOverlappingSpreadPct:r.holdoutNonOverlapping.topMinusBottomMeanPct,
      holdoutEventQuarantinedSpreadPct:r.holdoutEventQuarantined.topMinusBottomMeanPct,
      holdoutClusterCiLowerPct:r.holdoutTickerClusterBootstrap.ci95LowerPct,
      holdoutClusterCiUpperPct:r.holdoutTickerClusterBootstrap.ci95UpperPct,
      holdoutClusterProbabilityPositivePct:r.holdoutTickerClusterBootstrap.probabilityPositivePct,
      twoWayPValue:r.holdoutTwoWayBlockBootstrap.pValue,twoWayBHqValue:r.holdoutTwoWayBlockBootstrap.qValue,
      twoWayCiLowerPct:r.holdoutTwoWayBlockBootstrap.ci95LowerPct,twoWayCiUpperPct:r.holdoutTwoWayBlockBootstrap.ci95UpperPct,
      eventQuarantinedTwoWayPValue:r.holdoutEventQuarantinedTwoWayBlockBootstrap.pValue,
      eventQuarantinedTwoWayBHqValue:r.holdoutEventQuarantinedTwoWayBlockBootstrap.qValue
    }));
  }
  const crossHorizonStability=featureNames.map(feature=>{
    const rows=results.filter(result=>result.feature===feature).sort((a,b)=>a.horizonTickerBars-b.horizonTickerBars);
    const holdout=rows.map(row=>row.holdout.topMinusBottomMeanPct).filter(finite);
    const validation=rows.map(row=>row.validation.topMinusBottomMeanPct).filter(finite);
    const eventQuarantined=rows.map(row=>row.holdoutEventQuarantined.topMinusBottomMeanPct).filter(finite);
    return {
      feature,
      horizonsAvailable:rows.length,
      validationHorizonsAvailable:validation.length,
      holdoutHorizonsAvailable:holdout.length,
      eventQuarantinedHorizonsAvailable:eventQuarantined.length,
      positiveValidationHorizons:validation.filter(value=>value>0).length,
      positiveHoldoutHorizons:holdout.filter(value=>value>0).length,
      positiveEventQuarantinedHorizons:eventQuarantined.filter(value=>value>0).length,
      primaryFdrPassHorizons:rows.filter(row=>finite(row.holdoutTwoWayBlockBootstrap.qValue)&&row.holdoutTwoWayBlockBootstrap.qValue<=0.05).length,
      eventQuarantinedFdrPassHorizons:rows.filter(row=>finite(row.holdoutEventQuarantinedTwoWayBlockBootstrap.qValue)&&row.holdoutEventQuarantinedTwoWayBlockBootstrap.qValue<=0.05).length,
      medianValidationSpreadPct:round(quantile(validation,0.5),4),
      medianHoldoutSpreadPct:round(quantile(holdout,0.5),4),
      medianEventQuarantinedSpreadPct:round(quantile(eventQuarantined,0.5),4),
      byHorizon:rows.map(row=>({
        horizonTickerBars:row.horizonTickerBars,
        validationSpreadPct:row.validation.topMinusBottomMeanPct,
        holdoutSpreadPct:row.holdout.topMinusBottomMeanPct,
        eventQuarantinedSpreadPct:row.holdoutEventQuarantined.topMinusBottomMeanPct,
        primaryTwoWayQValue:row.holdoutTwoWayBlockBootstrap.qValue,
        eventQuarantinedTwoWayQValue:row.holdoutEventQuarantinedTwoWayBlockBootstrap.qValue
      }))
    };
  });
  const temporalBlockPermutationResults=[];
  for(const horizon of horizons){
    for(const featureName of featureNames){
      const supportRows=temporalPermutationPreflightInternal.results.filter(item=>item.horizonTickerBars===horizon&&item.feature===featureName);
      temporalBlockPermutationResults.push(runTemporalBlockPermutation(
        index,columns,featureName,horizon,trainingCutoffsByKey.get(horizon+":"+featureName),
        {years:[2024,2025,2026],preflightResults:supportRows,replicates:5000,minimumBlocks:8,minimumTickers:20,minimumRetentionPct:80,
          seed:20261228}
      ));
    }
  }
  const permutationTested=temporalBlockPermutationResults.filter(item=>item.available&&finite(item.empiricalTwoSidedP)).sort((a,b)=>a.empiricalTwoSidedP-b.empiricalTwoSidedP);
  let permutationRunningQ=1;
  for(let i=permutationTested.length-1;i>=0;i--){
    const q=Math.min(1,permutationTested[i].empiricalTwoSidedP*permutationTested.length/(i+1));
    permutationRunningQ=Math.min(permutationRunningQ,q);
    permutationTested[i].qValue=round(permutationRunningQ,6);
  }
  const uncenteredPermutationTested=temporalBlockPermutationResults.filter(item=>item.available&&finite(item.uncenteredTwoSidedP)).sort((a,b)=>a.uncenteredTwoSidedP-b.uncenteredTwoSidedP);
  let uncenteredRunningQ=1;
  for(let i=uncenteredPermutationTested.length-1;i>=0;i--){
    const q=Math.min(1,uncenteredPermutationTested[i].uncenteredTwoSidedP*uncenteredPermutationTested.length/(i+1));
    uncenteredRunningQ=Math.min(uncenteredRunningQ,q);
    uncenteredPermutationTested[i].uncenteredQValue=round(uncenteredRunningQ,6);
  }
  const equalTailPermutationTested=temporalBlockPermutationResults.filter(item=>item.available&&finite(item.equalTailTwoSidedP)).sort((a,b)=>a.equalTailTwoSidedP-b.equalTailTwoSidedP);
  let equalTailRunningQ=1;
  for(let i=equalTailPermutationTested.length-1;i>=0;i--){
    const q=Math.min(1,equalTailPermutationTested[i].equalTailTwoSidedP*equalTailPermutationTested.length/(i+1));
    equalTailRunningQ=Math.min(equalTailRunningQ,q);
    equalTailPermutationTested[i].equalTailQValue=round(equalTailRunningQ,6);
  }
  const temporalBlockPermutation={
    status:"retrospective_diagnostic_only_not_independent_validation",
    method:"shared within-year calendar-session feature-block permutation; returns remain fixed; one shared block mapping across tickers and features per replicate",
    requestedReplicates:5000,minimumCompleteBlocksPerYear:8,
    testingFamily:"all available feature x horizon combinations; Benjamini-Hochberg correction across available permutation p-values",
    tests:permutationTested.length,uncenteredSensitivityTests:uncenteredPermutationTested.length,equalTailSensitivityTests:equalTailPermutationTested.length,unavailableTests:temporalBlockPermutationResults.length-permutationTested.length,alpha:0.05,
    uncenteredQValueRole:"secondary zero-centered sensitivity only",
    equalTailQValueRole:"asymmetry-robust empirical equal-tail sensitivity; doubles the smaller observed-statistic tail",
    primaryInferenceStatus:"method comparison only; no permutation p-value family is accepted as confirmatory without independent validation",
    results:temporalBlockPermutationResults
  };
  return {
    schema_version:1,status:"exploratory_multihorizon_factor_study_not_validated",
    generated_at:new Date().toISOString(),asof:index?.asof||index?.dates?.at(-1)||null,
    dataset:{source_repository:"sayedyehia1994-collab/egx-screener-site",dateRange:{from:index?.dates?.[0]||null,to:index?.dates?.at(-1)||null},openFieldUsed:false,zeroVolumeBarsRetained:true},
    protocol:{
      horizonsTickerTradedBars:horizons,minimumBars:minimumBars,
      features:featureNames,
      periodStatus:"2024-2026 was previously inspected in project research; it is a retrospective diagnostic period, not an untouched holdout",untouchedOutOfSampleAvailable:false,partitions:{development:"signal years 2019-2022; labels must end by 2022-12-31",validation:"signal year 2023; labels must end by 2023-12-31",holdout:"legacy output key for previously viewed 2024-2026 retrospective diagnostics only; labels must end by 2026-12-31"},
      binning:"quintile cutoffs estimated on development observations only, separately per horizon and feature; frozen for validation and previously viewed retrospective diagnostics",
      nonOverlap:"retrospective diagnostic sensitivity sample selects one signal every horizon+1 ticker bars per ticker",
      bootstrap:{method:"ticker-cluster bootstrap of top-minus-bottom training-defined quintile spread",replicates:bootstrapReplicates,minimumEligibleTickerClusters:minBootstrapClusters,seed:"deterministic per horizon/feature/sample",notDateClustered:true},
      temporalBlockPermutation:{method:"shared calendar-session feature-block permutation placebo",blockLengthSessions:"max(20,horizon+1)",replicates:5000,minimumCompleteBlocksPerYear:8,minimumCommonSupportRetentionPct:80,minimumSupportedTickers:20,sharedAcrossTickersAndFeatures:true,returnsShuffled:false,blockLengthSensitivity:"40-session blocks fail the 8-block annual feasibility gate; 10-session blocks violate the 20-session minimum",periodStatus:"2024-2026 previously inspected; retrospective diagnostic only",multipleTesting:"Benjamini-Hochberg FDR across all available feature-horizon permutation tests"},
      twoWayBlockBootstrap:{method:"two-way pigeonhole bootstrap over ticker clusters and contiguous previously viewed retrospective diagnostic session blocks",blockLengthSessions:dateBlockLength,sensitivityBlockLengths:[10,40],sensitivityFeatures:"all_features",sensitivityHorizons:horizons,replicates:dateBootstrapReplicates,minimumEligibleTickerClusters:minDateBootstrapTickers,minimumEligibleDateBlocks:minDateBlocks,pValue:"centered two-sided bootstrap p-value; approximate",multipleTesting:"Benjamini-Hochberg false-discovery-rate q-values across available feature-horizon tests"},
      eventQuarantinedTwoWayBlockBootstrap:{method:"same two-way bootstrap on previously viewed retrospective diagnostic paths outside registered issuer-event and corporate-action windows",family:"separate from primary holdout two-way bootstrap",multipleTesting:"separate Benjamini-Hochberg FDR across available event-quarantined feature-horizon tests",role:"robustness sensitivity only"},
      crossHorizonStability:"descriptive sign/median consistency across all available horizons; not a factor ranking, selection rule or inferential test",
      outcome:"gross close-to-close price return over future ticker-traded bars; not an executable trade simulation",
      eventPolicy:"reported-final-delisting, inactive-market mandatory-delisting, and special-trading-mechanism windows are hard exclusions across the 200-bar feature lookback and forward outcome path; other registered event windows are retained in baseline and removed only in event-quarantined sensitivity",
      transactionCosts:"not deducted; no execution/open-price claim",
      productionEligibility:"always false"
    },
    exclusions:{eventsLoaded:(exclusions?.events||[]).length,hardEvents:(exclusions?.events||[]).filter(e=>["reported_final_delisting","inactive_market_mandatory_delisting_process","special_trading_mechanism_review"].includes(e.classification)).length},
    multipleTesting:{method:"Benjamini-Hochberg false-discovery-rate correction",family:"all available feature x horizon tests in the previously viewed 2024-2026 retrospective diagnostic period",tests:tested.length,alpha:0.05},
    audit,results,rankingByHorizon,crossHorizonStability,temporalPermutationPreflight,temporalBlockPermutation,eventQuarantinedTwoWayBlockBootstrap,
    limitations:[
      "Current surviving ticker universe is not point-in-time and retains survivorship bias.",
      "Historical price adjustment and corporate-action basis are not certified.",
      "Data redistribution/licensing rights are not certified by this research run.",
      "Outcomes are close-to-close descriptive returns over ticker-traded bars, not executable strategy returns.",
      "No brokerage, slippage, market impact or liquidity execution costs are included.",
      "Training-based factor rankings are discovery diagnostics and are not multiple-testing corrected; the primary holdout two-way bootstrap family uses Benjamini-Hochberg FDR, but no independent second holdout is available.",
      "Ticker-cluster bootstrap is not date-clustered and does not fully remove common-market or serial dependence.",
      "Event quarantines are sensitivity controls, not official corporate-action adjustments.",
      "The event-quarantined two-way bootstrap is a separate robustness family on a changed sample; it cannot replace the primary holdout inference or establish event causality.",
      "A positive factor spread does not authorize a BUY decision or establish a profitable strategy."
    ]
  };
}

async function main(){
  const args=process.argv.slice(2),value=(k,d)=>{const i=args.indexOf(k);return i>=0?args[i+1]:d;};
  const inputDir=resolve(value("--input-dir","../egx-screener-site"));
  const exclusionsPath=resolve(value("--exclusions","data/reference/research-exclusion-events.json"));
  const out=resolve(value("--out","/tmp/egx-technical-factor-lab.json"));
  const index=JSON.parse(await readFile(join(inputDir,"chart-data-index.json"),"utf8"));
  const names=Array.isArray(index.tickers)?index.tickers:Object.keys(index.tickers||{});
  const documents={};
  for(let start=0;start<names.length;start+=20){
    const batch=await Promise.all(names.slice(start,start+20).map(async ticker=>{
      try{return [ticker,JSON.parse(await readFile(join(inputDir,"chart-data",ticker+".json"),"utf8"))];}
      catch{return [ticker,null];}
    }));
    for(const [ticker,doc] of batch)documents[ticker]=doc;
  }
  const exclusions=JSON.parse(await readFile(exclusionsPath,"utf8"));
  const report=buildTechnicalFactorStudy(index,documents,exclusions);
  await mkdir(dirname(out),{recursive:true});
  await writeFile(out,JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({out,status:report.status,dataset:report.dataset,audit:report.audit,exclusions:report.exclusions,rankingByHorizon:report.rankingByHorizon},null,2));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))main().catch(error=>{console.error(error);process.exitCode=1;});
