const finite = Number.isFinite;

function validateBars(bars) {
  if (!Array.isArray(bars)) throw new TypeError("bars must be an array");
  for (let i=0;i<bars.length;i++) {
    const b=bars[i];
    if (!b || typeof b.date!=="string" || !Number.isFinite(Date.parse(b.date))) throw new Error(`invalid date at index ${i}`);
    if (i && !(Date.parse(b.date)>Date.parse(bars[i-1].date))) throw new Error(`dates must be strictly increasing at index ${i}`);
    for (const key of ["open","high","low","close"]) if (!finite(Number(b[key])) || Number(b[key])<=0) throw new Error(`invalid ${key} at index ${i}`);
    if (Number(b.high)<Number(b.low) || Number(b.open)>Number(b.high) || Number(b.open)<Number(b.low) || Number(b.close)>Number(b.high) || Number(b.close)<Number(b.low)) throw new Error(`invalid OHLC range at index ${i}`);
    if (b.volume===undefined || !finite(Number(b.volume)) || Number(b.volume)<0) throw new Error(`invalid volume at index ${i}`);
  }
}

function trueRange(bars,i) {
  const high=Number(bars[i].high),low=Number(bars[i].low);
  if (i===0) return high-low;
  const previous=Number(bars[i-1].close);
  return Math.max(high-low,Math.abs(high-previous),Math.abs(low-previous));
}

function atrAt(bars,index,period) {
  if (index<period) return null;
  let total=0;
  for (let i=index-period+1;i<=index;i++) total+=trueRange(bars,i);
  return total/period;
}

export function detectConfirmedPivots(bars,{left=3,right=3,atrPeriod=14}={}) {
  validateBars(bars);
  if (![left,right,atrPeriod].every(Number.isInteger) || left<1 || right<1 || atrPeriod<1) throw new Error("left, right and atrPeriod must be positive integers");
  const pivots=[];
  for (let pivotIndex=left;pivotIndex+right<bars.length;pivotIndex++) {
    const pivot=bars[pivotIndex], confirmationIndex=pivotIndex+right;
    const leftBars=bars.slice(pivotIndex-left,pivotIndex),rightBars=bars.slice(pivotIndex+1,confirmationIndex+1);
    const high=Number(pivot.high),low=Number(pivot.low);
    const isHigh=leftBars.every(b=>high>=Number(b.high)) && rightBars.every(b=>high>Number(b.high));
    const isLow=leftBars.every(b=>low<=Number(b.low)) && rightBars.every(b=>low<Number(b.low));
    if (!isHigh&&!isLow) continue;
    const scale=atrAt(bars,confirmationIndex,atrPeriod);
    if (!(scale>0)) continue;
    if (isHigh) pivots.push({type:"high",pivotIndex,confirmationIndex,date:pivot.date,confirmationDate:bars[confirmationIndex].date,price:high,atrAtConfirmation:scale});
    if (isLow) pivots.push({type:"low",pivotIndex,confirmationIndex,date:pivot.date,confirmationDate:bars[confirmationIndex].date,price:low,atrAtConfirmation:scale});
  }
  return pivots;
}

function median(values) {
  const a=[...values].sort((x,y)=>x-y),m=Math.floor(a.length/2);
  return a.length%2?a[m]:(a[m-1]+a[m])/2;
}

function clusterPivots(pivots,atr,zoneAtr) {
  const tolerance=atr*zoneAtr;
  const sorted=[...pivots].sort((a,b)=>a.price-b.price||a.pivotIndex-b.pivotIndex);
  const groups=[];
  for (const pivot of sorted) {
    let group=groups.at(-1);
    if (!group || pivot.price-median(group.map(x=>x.price))>tolerance) groups.push([pivot]);
    else group.push(pivot);
  }
  return groups.map(group=>{
    const center=median(group.map(x=>x.price));
    return {center,lower:center-tolerance/2,upper:center+tolerance/2,pivots:group,regionId:`${group[0].type}:${Math.min(...group.map(p=>p.pivotIndex))}`};
  });
}

/**
 * Builds a causal, per-bar view of confirmed historical pivot regions.
 * A pivot at p is unavailable until p + right bars have closed.
 * Regions are recomputed only from pivots confirmed by the current bar;
 * emitted events are timestamped and never backdated.
 */
export function buildBehavioralFingerprint(bars,{ticker=null,left=3,right=3,atrPeriod=14,zoneAtr=0.75,minPivots=2,cooldownBars=5}={}) {
  validateBars(bars);
  if (!(zoneAtr>0) || !Number.isInteger(minPivots) || minPivots<2 || !Number.isInteger(cooldownBars) || cooldownBars<1) throw new Error("zoneAtr must be positive; minPivots >= 2; cooldownBars >= 1");
  const pivots=detectConfirmedPivots(bars,{left,right,atrPeriod});
  const events=[],coverage={bars:bars.length,barsWithAtr:0,barsWithConfirmedPivots:0,barsWithEligibleRegions:0};
  const lastTouch=new Map();
  const timeline=[];
  for (let i=0;i<bars.length;i++) {
    const atr=atrAt(bars,i,atrPeriod);
    if (!(atr>0)) {timeline.push({index:i,date:bars[i].date,atr:null,confirmedPivotCount:0,eligibleRegionCount:0});continue;}
    coverage.barsWithAtr++;
    const known=pivots.filter(p=>p.confirmationIndex<=i);
    if (known.length) coverage.barsWithConfirmedPivots++;
    const regions=[];
    for (const type of ["low","high"]) {
      const groups=clusterPivots(known.filter(p=>p.type===type),atr,zoneAtr);
      for (const group of groups) if (group.pivots.length>=minPivots) regions.push({type, ...group});
    }
    if (regions.length) coverage.barsWithEligibleRegions++;
    timeline.push({index:i,date:bars[i].date,atr,confirmedPivotCount:known.length,eligibleRegionCount:regions.length});
    for (const region of regions) {
      const barLow=Number(bars[i].low),barHigh=Number(bars[i].high);
      if (barLow>region.upper || barHigh<region.lower) continue;
      const key=region.regionId;
      const previous=lastTouch.get(key);
      if (previous!==undefined && i-previous<cooldownBars) continue;
      lastTouch.set(key,i);
      events.push({
        ticker,date:bars[i].date,index:i,regionId:region.regionId,side:region.type==="low"?"support_test":"resistance_test",
        regionCenter:Number(region.center.toFixed(6)),regionLower:Number(region.lower.toFixed(6)),regionUpper:Number(region.upper.toFixed(6)),
        atr:Number(atr.toFixed(6)),normalizedDistance:Number(((Number(bars[i].close)-region.center)/atr).toFixed(4)),
        distinctHistoricalPivots:region.pivots.length,
        pivotIndices:region.pivots.map(p=>p.pivotIndex),
        latestPivotConfirmationDate:region.pivots.reduce((latest,p)=>p.confirmationIndex>latest.confirmationIndex?p:latest).confirmationDate,
        availableAt:bars[i].date
      });
    }
  }
  return {
    schemaVersion:1,status:"research_only_unvalidated",
    methodology:{pivot:"left/right local extrema; right-side bars required before confirmation",region:"median pivot price clustered within zoneAtr × current trailing simple ATR",touch:"bar range intersects a region built only from pivots confirmed by that bar",cooldownBars,entryOrTradeSignal:false},
    ticker,coverage,pivots,events,timeline,
    limitations:["Descriptive region/touch research only; no reaction outcome or predictive probability is inferred.","No corporate-action adjustment is performed; callers must gate input series by verified identity and price basis.","Greedy clustering is a candidate method and requires pre-registered parameter comparison and chronological holdout validation.","A bar-range touch does not prove an executable fill or a support/resistance reaction."]
  };
}


/**
 * Descriptive, forward-only outcome labels for already-detected region touches.
 * The event close is a measurement anchor, not an assumed executable fill.
 * Horizons count complete bars strictly after the touch bar; incomplete
 * horizons are explicitly censored rather than treated as zero returns.
 */
export function evaluateTouchOutcomes(bars, events, { horizons=[5,10,20] } = {}) {
  validateBars(bars);
  if (!Array.isArray(events)) throw new TypeError("events must be an array");
  if (!Array.isArray(horizons) || !horizons.length ||
      horizons.some(h => !Number.isInteger(h) || h<1) ||
      new Set(horizons).size!==horizons.length) {
    throw new Error("horizons must be unique positive integers");
  }
  return events.map(event => {
    if (!event || !Number.isInteger(event.index) || event.index<0 ||
        event.index>=bars.length || !["support_test","resistance_test"].includes(event.side)) {
      throw new Error("invalid touch event");
    }
    const anchor=Number(bars[event.index].close);
    const direction=event.side==="support_test"?1:-1;
    const measurements=horizons.map(horizon => {
      const end=Math.min(bars.length-1,event.index+horizon);
      const observedBars=end-event.index;
      const complete=observedBars===horizon;
      if (!observedBars) return {horizon,observedBars,complete:false,censored:true,outcomeAvailableAt:null};
      let favorable=-Infinity,adverse=Infinity;
      for(let i=event.index+1;i<=end;i++){
        const high=Number(bars[i].high),low=Number(bars[i].low);
        if(direction===1){favorable=Math.max(favorable,(high/anchor-1)*100);adverse=Math.min(adverse,(low/anchor-1)*100);}
        else {favorable=Math.max(favorable,(anchor/low-1)*100);adverse=Math.min(adverse,(anchor/high-1)*100);}
      }
      const terminal=(Number(bars[end].close)/anchor-1)*100*direction;
      return {
        horizon,observedBars,complete,censored:!complete,
        favorableExcursionPct:Number(favorable.toFixed(4)),
        adverseExcursionPct:Number(adverse.toFixed(4)),
        directionalCloseReturnPct:Number(terminal.toFixed(4)),
        outcomeAvailableAt:bars[end].date
      };
    });
    return {eventIndex:event.index,eventDate:event.date,side:event.side,anchor:"touch_bar_close_measurement_only",measurements};
  });
}
