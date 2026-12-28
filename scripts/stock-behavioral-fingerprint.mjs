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
    return {ticker:event.ticker??null,eventIndex:event.index,eventDate:event.date,side:event.side,anchor:"touch_bar_close_measurement_only",measurements};
  });
}


/**
 * Aggregate descriptive outcome labels by ticker, event side, and horizon.
 * Only completed horizons enter outcome distributions and the favorable
 * close-return rate; censored observations remain visible in the denominator
 * audit but are never treated as zero or as failures.
 */
export function summarizeTouchOutcomes(outcomes, { minSampleSize = 5 } = {}) {
  if (!Array.isArray(outcomes)) throw new TypeError("outcomes must be an array");
  if (!Number.isInteger(minSampleSize) || minSampleSize < 1) {
    throw new Error("minSampleSize must be a positive integer");
  }
  const groups = new Map();
  for (const outcome of outcomes) {
    if (!outcome || typeof outcome.side !== "string" || !Array.isArray(outcome.measurements)) {
      throw new Error("invalid outcome record");
    }
    for (const measurement of outcome.measurements) {
      if (!measurement || !Number.isInteger(measurement.horizon) || measurement.horizon < 1) {
        throw new Error("invalid outcome measurement");
      }
      const key = JSON.stringify([outcome.ticker ?? null, outcome.side, measurement.horizon]);
      if (!groups.has(key)) groups.set(key, {
        ticker: outcome.ticker ?? null,
        side: outcome.side,
        horizon: measurement.horizon,
        visits: 0,
        completed: 0,
        censored: 0,
        favorableCloseCount: 0,
        closeReturns: [],
        favorableExcursions: [],
        adverseExcursions: []
      });
      const group = groups.get(key);
      group.visits++;
      if (!measurement.complete || measurement.censored) {
        group.censored++;
        continue;
      }
      const values = [
        measurement.directionalCloseReturnPct,
        measurement.favorableExcursionPct,
        measurement.adverseExcursionPct
      ];
      if (!values.every(Number.isFinite)) throw new Error("completed measurement requires finite outcome metrics");
      group.completed++;
      if (measurement.directionalCloseReturnPct > 0) group.favorableCloseCount++;
      group.closeReturns.push(measurement.directionalCloseReturnPct);
      group.favorableExcursions.push(measurement.favorableExcursionPct);
      group.adverseExcursions.push(measurement.adverseExcursionPct);
    }
  }
  const average = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const medianValue = values => {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  return [...groups.values()]
    .sort((a, b) => String(a.ticker).localeCompare(String(b.ticker)) ||
      a.side.localeCompare(b.side) || a.horizon - b.horizon)
    .map(group => ({
      ticker: group.ticker,
      side: group.side,
      horizon: group.horizon,
      visits: group.visits,
      completed: group.completed,
      censored: group.censored,
      favorableCloseRatePct: group.completed
        ? Number((group.favorableCloseCount / group.completed * 100).toFixed(2))
        : null,
      meanDirectionalCloseReturnPct: average(group.closeReturns) === null
        ? null : Number(average(group.closeReturns).toFixed(4)),
      medianDirectionalCloseReturnPct: medianValue(group.closeReturns) === null
        ? null : Number(medianValue(group.closeReturns).toFixed(4)),
      meanFavorableExcursionPct: average(group.favorableExcursions) === null
        ? null : Number(average(group.favorableExcursions).toFixed(4)),
      medianFavorableExcursionPct: medianValue(group.favorableExcursions) === null
        ? null : Number(medianValue(group.favorableExcursions).toFixed(4)),
      meanAdverseExcursionPct: average(group.adverseExcursions) === null
        ? null : Number(average(group.adverseExcursions).toFixed(4)),
      medianAdverseExcursionPct: medianValue(group.adverseExcursions) === null
        ? null : Number(medianValue(group.adverseExcursions).toFixed(4)),
      evidenceStatus: group.completed < minSampleSize ? "insufficient_evidence" : "descriptive_only"
    }));
}


/**
 * Partition already-causal events into chronological development, validation,
 * and untouched holdout windows. An event is eligible only when its complete
 * maximum forward-label horizon remains inside its own partition. Boundary
 * embargo bars are excluded from event assignment; they are not deleted from
 * the underlying price history used to warm up causal features.
 *
 * This helper does not tune parameters, calculate metrics, or establish
 * statistical significance. Call it only after point-in-time data eligibility
 * and causal event generation have been enforced.
 */
export function splitChronologicalEvents(bars, events, {
  developmentFraction = 0.6,
  validationFraction = 0.2,
  developmentEndIndex = null,
  validationEndIndex = null,
  maxHorizon = 20,
  embargoBars = 0
} = {}) {
  validateBars(bars);
  if (!Array.isArray(events)) throw new TypeError("events must be an array");
  if (!finite(developmentFraction) || !finite(validationFraction) ||
      developmentFraction <= 0 || validationFraction <= 0 ||
      developmentFraction + validationFraction >= 1) {
    throw new Error("development and validation fractions must be positive and sum to less than one");
  }
  if (!Number.isInteger(maxHorizon) || maxHorizon < 1 ||
      !Number.isInteger(embargoBars) || embargoBars < 0) {
    throw new Error("maxHorizon must be positive and embargoBars must be a non-negative integer");
  }
  const hasExplicitBoundaries = developmentEndIndex !== null || validationEndIndex !== null;
  if (hasExplicitBoundaries &&
      (!Number.isInteger(developmentEndIndex) || !Number.isInteger(validationEndIndex))) {
    throw new Error("developmentEndIndex and validationEndIndex must be supplied together as integers");
  }
  const developmentEnd = hasExplicitBoundaries
    ? developmentEndIndex : Math.floor(bars.length * developmentFraction);
  const validationEnd = hasExplicitBoundaries
    ? validationEndIndex : Math.floor(bars.length * (developmentFraction + validationFraction));
  if (developmentEnd < 1 || validationEnd <= developmentEnd || validationEnd >= bars.length) {
    throw new Error("bar history is too short for the requested chronological partitions");
  }
  if (developmentEnd + embargoBars >= validationEnd ||
      validationEnd + embargoBars >= bars.length) {
    throw new Error("embargo leaves no usable validation or holdout partition");
  }
  const definitions = [
    { name: "development", startIndex: 0, endIndex: developmentEnd, embargoStart: 0 },
    { name: "validation", startIndex: developmentEnd + embargoBars, endIndex: validationEnd, embargoStart: developmentEnd },
    { name: "holdout", startIndex: validationEnd + embargoBars, endIndex: bars.length, embargoStart: validationEnd }
  ];
  const splits = definitions.map(definition => ({ ...definition, events: [] }));
  const excludedEvents = [];
  for (const event of events) {
    if (!event || !Number.isInteger(event.index) || event.index < 0 ||
        event.index >= bars.length || !["support_test", "resistance_test"].includes(event.side)) {
      throw new Error("invalid event in chronological split");
    }
    let partitionIndex = -1;
    if (event.index < developmentEnd) partitionIndex = 0;
    else if (event.index < validationEnd) partitionIndex = 1;
    else partitionIndex = 2;

    const split = splits[partitionIndex];
    if (event.index < split.startIndex) {
      excludedEvents.push({ eventIndex: event.index, eventDate: event.date ?? bars[event.index].date, reason: "embargo_after_previous_partition" });
      continue;
    }
    if (event.index + maxHorizon >= split.endIndex) {
      excludedEvents.push({ eventIndex: event.index, eventDate: event.date ?? bars[event.index].date, reason: "outcome_window_crosses_partition_boundary" });
      continue;
    }
    split.events.push(event);
  }
  return {
    schemaVersion: 1,
    methodology: {
      partitioning: "chronological contiguous development/validation/holdout",
      maxForwardHorizonBars: maxHorizon,
      embargoBars,
      outcomeWindowsCrossPartitions: false,
      randomShuffling: false
    },
    boundaries: { developmentEndExclusive: developmentEnd, validationEndExclusive: validationEnd },
    splits: splits.map(({ name, startIndex, endIndex, events: splitEvents }) => ({
      name,
      startIndex,
      endIndexExclusive: endIndex,
      startDate: bars[startIndex]?.date ?? null,
      endDate: bars[endIndex - 1]?.date ?? null,
      candidateEvents: splitEvents.length,
      events: splitEvents
    })),
    excludedEvents
  };
}
