/* Deterministic technical indicators for validated OHLCV bars.
 * Research-only foundation: does not certify source rights, ticker identity,
 * corporate-action adjustment, or production trading eligibility.
 */
(function(root){
  "use strict";
  const finite = value => value !== null && value !== undefined && value !== "" &&
    typeof value !== "boolean" && Number.isFinite(Number(value));
  const number = value => finite(value) ? Number(value) : null;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  function validGregorianDate(value){
    if(typeof value!=="string"||!datePattern.test(value))return false;
    const [year,month,day]=value.split("-").map(Number);
    if(year<1||month<1||month>12)return false;
    const leap=year%4===0&&(year%100!==0||year%400===0);
    const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
    return day>=1&&day<=days[month-1];
  }

  function validateBars(bars){
    const errors=[],warnings=[];
    if(!Array.isArray(bars)||bars.length===0)return {valid:false,count:0,errors:["bars must be a non-empty array"],warnings};
    let previousDate=null;
    for(let i=0;i<bars.length;i++){
      const bar=bars[i]||{},date=String(bar.date??"");
      if(!validGregorianDate(date))errors.push({index:i,code:"invalid_date",message:"date must be a real YYYY-MM-DD calendar date"});
      else{
        if(previousDate!==null){
          if(date===previousDate)errors.push({index:i,code:"duplicate_date",message:"duplicate session date"});
          else if(date<previousDate)errors.push({index:i,code:"non_ascending_date",message:"bars must be strictly chronological"});
          const gap=(Date.parse(date+"T00:00:00Z")-Date.parse(previousDate+"T00:00:00Z"))/86400000;
          if(gap>7)warnings.push({index:i,code:"calendar_gap",days:gap,message:"calendar gap retained; no exchange calendar is assumed"});
        }
        if(previousDate===null||date>previousDate)previousDate=date;
      }
      const high=number(bar.high),low=number(bar.low),close=number(bar.close),hasOpen=bar.open!==undefined&&bar.open!==null,open=hasOpen?number(bar.open):null;
      if(high===null||low===null||close===null||high<=0||low<=0||close<=0)errors.push({index:i,code:"invalid_ohlc",message:"high, low and close must be finite positive numbers"});
      if(hasOpen&&open===null)errors.push({index:i,code:"invalid_open",message:"supplied open must be a finite positive number"});
      else{
        if(high<low||close>high||close<low)errors.push({index:i,code:"inconsistent_ohlc",message:"high/low must contain close"});
        if(open!==null&&(open<=0||open>high||open<low))errors.push({index:i,code:"inconsistent_open",message:"open must be positive and inside high/low"});
      }
      if(bar.volume!==undefined&&bar.volume!==null){const volume=number(bar.volume);if(volume===null||volume<0)errors.push({index:i,code:"invalid_volume",message:"volume must be null or a finite non-negative number"});}
    }
    return {valid:errors.length===0,count:bars.length,start:bars[0]?.date??null,end:bars[bars.length-1]?.date??null,errors,warnings};
  }

  function sma(values,period){
    if(!Number.isInteger(period)||period<1)throw new TypeError("period must be a positive integer");
    const out=Array(values.length).fill(null);let sum=0;
    for(let i=0;i<values.length;i++){const v=number(values[i]);if(v===null)throw new TypeError("values must be finite numbers");sum+=v;if(i>=period)sum-=Number(values[i-period]);if(i>=period-1)out[i]=sum/period;}
    return out;
  }

  function ema(values,period){
    if(!Number.isInteger(period)||period<1)throw new TypeError("EMA period must be a positive integer");
    const out=Array(values.length).fill(null);if(values.length<period)return out;
    const initial=values.slice(0,period).map(number);
    if(initial.some(value=>value===null))throw new TypeError("values must be finite numbers");
    let current=initial.reduce((sum,value)=>sum+value,0)/period;
    out[period-1]=current;
    const alpha=2/(period+1);
    for(let i=period;i<values.length;i++){
      const value=number(values[i]);if(value===null)throw new TypeError("values must be finite numbers");
      current=current+alpha*(value-current);out[i]=current;
    }
    return out;
  }

  function macd(values,fastPeriod=12,slowPeriod=26,signalPeriod=9){
    if(!Number.isInteger(fastPeriod)||fastPeriod<1||!Number.isInteger(slowPeriod)||slowPeriod<1||fastPeriod>=slowPeriod){
      throw new TypeError("MACD periods must be positive integers with fastPeriod < slowPeriod");
    }
    if(!Number.isInteger(signalPeriod)||signalPeriod<1)throw new TypeError("MACD signal period must be a positive integer");
    const fast=ema(values,fastPeriod),slow=ema(values,slowPeriod);
    const line=Array(values.length).fill(null),signal=Array(values.length).fill(null),histogram=Array(values.length).fill(null);
    const first=slowPeriod-1,validLine=[];
    for(let i=first;i<values.length;i++){line[i]=fast[i]-slow[i];validLine.push(line[i]);}
    const signalValues=ema(validLine,signalPeriod);
    for(let i=0;i<signalValues.length;i++){
      const index=first+i;signal[index]=signalValues[i];
      if(signalValues[i]!==null)histogram[index]=line[index]-signalValues[i];
    }
    return {line,signal,histogram};
  }

  function rsi(closes,period=14){
    if(!Number.isInteger(period)||period<2)throw new TypeError("RSI period must be an integer >= 2");
    const out=Array(closes.length).fill(null);if(closes.length<=period)return out;
    let gain=0,loss=0;
    for(let i=1;i<=period;i++){const change=closes[i]-closes[i-1];gain+=Math.max(change,0);loss+=Math.max(-change,0);}
    let avgGain=gain/period,avgLoss=loss/period;
    const value=()=>avgLoss===0?(avgGain===0?50:100):100-(100/(1+avgGain/avgLoss));
    out[period]=value();
    for(let i=period+1;i<closes.length;i++){const change=closes[i]-closes[i-1];avgGain=(avgGain*(period-1)+Math.max(change,0))/period;avgLoss=(avgLoss*(period-1)+Math.max(-change,0))/period;out[i]=value();}
    return out;
  }

  function cci(bars,period=20){
    if(!Number.isInteger(period)||period<2)throw new TypeError("CCI period must be an integer >= 2");
    const typical=bars.map(b=>(Number(b.high)+Number(b.low)+Number(b.close))/3);
    const out=Array(bars.length).fill(null);
    for(let i=period-1;i<bars.length;i++){
      const window=typical.slice(i-period+1,i+1);
      if(window.every(value=>value===window[0])){out[i]=null;continue;}
      const mean=window.reduce((a,b)=>a+b,0)/period;
      const meanDeviation=window.reduce((s,v)=>s+Math.abs(v-mean),0)/period;
      out[i]=meanDeviation===0?null:(typical[i]-mean)/(0.015*meanDeviation);
    }
    return out;
  }

  // Chaikin Money Flow: rolling money-flow volume divided by rolling volume.
  // A zero-range bar contributes a zero multiplier; missing volume invalidates only windows containing it.
  function cmf(bars,period=20){
    if(!Number.isInteger(period)||period<1)throw new TypeError("CMF period must be a positive integer");
    const out=Array(bars.length).fill(null);
    for(let i=period-1;i<bars.length;i++){
      let flow=0,totalVolume=0,valid=true;
      for(let j=i-period+1;j<=i;j++){
        const bar=bars[j],high=number(bar.high),low=number(bar.low),close=number(bar.close),volume=number(bar.volume);
        if(high===null||low===null||close===null||volume===null){valid=false;break;}
        const multiplier=high===low?0:((close-low)-(high-close))/(high-low);
        flow+=multiplier*volume;totalVolume+=volume;
      }
      if(valid&&totalVolume>0)out[i]=flow/totalVolume;
    }
    return out;
  }

  // Money Flow Index uses period price changes and their associated typical-price volume.
  function mfi(bars,period=14){
    if(!Number.isInteger(period)||period<1)throw new TypeError("MFI period must be a positive integer");
    const typical=bars.map(bar=>(Number(bar.high)+Number(bar.low)+Number(bar.close))/3),out=Array(bars.length).fill(null);
    for(let i=period;i<bars.length;i++){
      let positive=0,negative=0,totalVolume=0,valid=true;
      for(let j=i-period+1;j<=i;j++){
        const volume=number(bars[j].volume);
        if(volume===null||!Number.isFinite(typical[j])||!Number.isFinite(typical[j-1])){valid=false;break;}
        const flow=typical[j]*volume;totalVolume+=volume;
        if(typical[j]>typical[j-1])positive+=flow;else if(typical[j]<typical[j-1])negative+=flow;
      }
      if(!valid||totalVolume===0)continue;
      out[i]=positive===0&&negative===0?50:negative===0?100:positive===0?0:100-(100/(1+positive/negative));
    }
    return out;
  }

  // OBV starts at zero; a missing volume observation breaks the cumulative series thereafter.
  function obv(bars){
    const out=Array(bars.length).fill(null);if(!bars.length)return out;
    let current=0,broken=false;
    for(let i=0;i<bars.length;i++){
      const volume=number(bars[i].volume);
      if(volume===null){broken=true;continue;}
      if(broken)continue;
      if(i>0){const close=number(bars[i].close),previous=number(bars[i-1].close);
        if(close===null||previous===null){broken=true;continue;}
        if(close>previous)current+=volume;else if(close<previous)current-=volume;
      }
      out[i]=current;
    }
    return out;
  }

  function obvChange(bars,period=20){
    if(!Number.isInteger(period)||period<1)throw new TypeError("OBV change period must be a positive integer");
    const values=obv(bars),out=Array(bars.length).fill(null);
    for(let i=period;i<bars.length;i++)if(values[i]!==null&&values[i-period]!==null)out[i]=values[i]-values[i-period];
    return out;
  }

  // Current volume divided by the mean of the preceding n completed bars.
  // The current bar is intentionally excluded from its own reference average.
  function relativeVolume(bars,period=20){
    if(!Number.isInteger(period)||period<1)throw new TypeError("relative-volume period must be a positive integer");
    const out=Array(bars.length).fill(null);
    for(let i=period;i<bars.length;i++){
      const current=number(bars[i].volume);
      const prior=bars.slice(i-period,i).map(b=>number(b.volume));
      if(current===null||prior.some(v=>v===null))continue;
      const average=prior.reduce((a,b)=>a+b,0)/period;
      out[i]=average===0?null:current/average;
    }
    return out;
  }

  function trueRanges(bars){
    return bars.map((bar,i)=>{const high=Number(bar.high),low=Number(bar.low);if(i===0)return high-low;const previousClose=Number(bars[i-1].close);return Math.max(high-low,Math.abs(high-previousClose),Math.abs(low-previousClose));});
  }

  function atr(bars,period=14){
    if(!Number.isInteger(period)||period<1)throw new TypeError("ATR period must be a positive integer");
    const tr=trueRanges(bars),out=Array(bars.length).fill(null);if(bars.length<period)return out;
    let current=tr.slice(0,period).reduce((a,b)=>a+b,0)/period;out[period-1]=current;
    for(let i=period;i<bars.length;i++){current=((current*(period-1))+tr[i])/period;out[i]=current;}
    return out;
  }

  function adx(bars,period=14){
    if(!Number.isInteger(period)||period<2)throw new TypeError("ADX period must be an integer >= 2");
    const length=bars.length,plusDM=Array(length).fill(0),minusDM=Array(length).fill(0),tr=trueRanges(bars);
    const out=Array(length).fill(null),plusDI=Array(length).fill(null),minusDI=Array(length).fill(null);
    for(let i=1;i<length;i++){const up=Number(bars[i].high)-Number(bars[i-1].high),down=Number(bars[i-1].low)-Number(bars[i].low);plusDM[i]=up>down&&up>0?up:0;minusDM[i]=down>up&&down>0?down:0;}
    let smoothTR=tr.slice(1,period+1).reduce((a,b)=>a+b,0),smoothPlus=plusDM.slice(1,period+1).reduce((a,b)=>a+b,0),smoothMinus=minusDM.slice(1,period+1).reduce((a,b)=>a+b,0);
    const dx=[];
    for(let i=period;i<length;i++){
      if(i>period){smoothTR=smoothTR-(smoothTR/period)+tr[i];smoothPlus=smoothPlus-(smoothPlus/period)+plusDM[i];smoothMinus=smoothMinus-(smoothMinus/period)+minusDM[i];}
      const p=smoothTR===0?0:100*smoothPlus/smoothTR,m=smoothTR===0?0:100*smoothMinus/smoothTR;plusDI[i]=p;minusDI[i]=m;
      const denom=p+m;dx.push({index:i,value:denom===0?0:100*Math.abs(p-m)/denom});
    }
    if(dx.length<period)return {adx:out,plusDI,minusDI};
    let current=dx.slice(0,period).reduce((s,x)=>s+x.value,0)/period;out[dx[period-1].index]=current;
    for(let j=period;j<dx.length;j++){current=((current*(period-1))+dx[j].value)/period;out[dx[j].index]=current;}
    return {adx:out,plusDI,minusDI};
  }

  // A pivot is emitted only on its confirmation bar, after rightBars subsequent bars exist.
  // The pivot's original date is metadata; callers must not backdate the event to that date.
  function confirmedSwings(bars,leftBars=3,rightBars=3){
    if(!Number.isInteger(leftBars)||leftBars<1)throw new TypeError("swing leftBars must be a positive integer");
    if(!Number.isInteger(rightBars)||rightBars<1)throw new TypeError("swing rightBars must be a positive integer");
    const out=Array(bars.length).fill(null),highs=[],lows=[];
    for(let confirmationIndex=0;confirmationIndex<bars.length;confirmationIndex++){
      let confirmedHigh=null,confirmedLow=null;
      const pivotIndex=confirmationIndex-rightBars;
      if(pivotIndex>=leftBars){
        const start=pivotIndex-leftBars,end=pivotIndex+rightBars;
        const pivotHigh=number(bars[pivotIndex].high),pivotLow=number(bars[pivotIndex].low);
        let uniqueHigh=pivotHigh!==null,uniqueLow=pivotLow!==null;
        for(let j=start;j<=end;j++)if(j!==pivotIndex){
          const high=number(bars[j].high),low=number(bars[j].low);
          if(high===null||pivotHigh===null||pivotHigh<=high)uniqueHigh=false;
          if(low===null||pivotLow===null||pivotLow>=low)uniqueLow=false;
        }
        if(uniqueHigh){confirmedHigh={type:"high",pivotIndex,pivotDate:bars[pivotIndex].date,confirmationIndex,confirmationDate:bars[confirmationIndex].date,price:pivotHigh};highs.push(confirmedHigh);}
        if(uniqueLow){confirmedLow={type:"low",pivotIndex,pivotDate:bars[pivotIndex].date,confirmationIndex,confirmationDate:bars[confirmationIndex].date,price:pivotLow};lows.push(confirmedLow);}
      }
      let structure="insufficient_history";
      if(highs.length>=2&&lows.length>=2){
        const highDelta=highs.at(-1).price-highs.at(-2).price,lowDelta=lows.at(-1).price-lows.at(-2).price;
        structure=highDelta>0?(lowDelta>0?"higher_high_higher_low":lowDelta<0?"higher_high_lower_low":"higher_high_equal_low"):
          highDelta<0?(lowDelta>0?"lower_high_higher_low":lowDelta<0?"lower_high_lower_low":"lower_high_equal_low"):
          lowDelta>0?"equal_high_higher_low":lowDelta<0?"equal_high_lower_low":"equal_high_equal_low";
      }
      out[confirmationIndex]={confirmedHigh,confirmedLow,structure,latestHigh:highs.at(-1)??null,previousHigh:highs.at(-2)??null,latestLow:lows.at(-1)??null,previousLow:lows.at(-2)??null};
    }
    return out;
  }

  // Upward breakout lifecycle. Resistance must have been confirmed before the current bar.
  // Events are emitted only when observable; no later bar rewrites an earlier event.
  function confirmedBreakouts(bars,atrValues,swingValues,options={}){
    if(!Array.isArray(bars)||!Array.isArray(atrValues)||!Array.isArray(swingValues)||atrValues.length!==bars.length||swingValues.length!==bars.length)throw new TypeError("breakout inputs must align with bars");
    const breakoutAtrBuffer=options.breakoutAtrBuffer??0.1,retestAtrTolerance=options.retestAtrTolerance??0.25,maxRetestBars=options.maxRetestBars??10;
    if(!Number.isFinite(breakoutAtrBuffer)||breakoutAtrBuffer<0)throw new TypeError("breakoutAtrBuffer must be non-negative");
    if(!Number.isFinite(retestAtrTolerance)||retestAtrTolerance<0)throw new TypeError("retestAtrTolerance must be non-negative");
    if(!Number.isInteger(maxRetestBars)||maxRetestBars<1)throw new TypeError("maxRetestBars must be a positive integer");
    const out=Array(bars.length).fill(null);let active=null;
    for(let i=0;i<bars.length;i++){
      const close=number(bars[i].close),low=number(bars[i].low),high=number(bars[i].high),atrNow=number(atrValues[i]),relativeVolume=number(options.relativeVolumeValues?.[i]);
      const event={upwardBreakout:null,upwardRetest:null,failedUpwardBreakout:null,upwardContinuation:null,activeLevel:active?.level??null,phase:active?(active.retested?"retested":"awaiting_retest"):"idle"};
      if(active&&i-active.breakoutIndex>maxRetestBars)active=null;
      if(active&&close!==null&&close<=active.level){
        event.failedUpwardBreakout={level:active.level,breakoutDate:active.breakoutDate,date:bars[i].date,barsSinceBreakout:i-active.breakoutIndex,afterRetest:active.retested,relativeVolume};
        active=null;
      }else if(active){
        const age=i-active.breakoutIndex;
        if(!active.retested&&i>active.breakoutIndex&&low!==null&&close!==null&&atrNow!==null&&low<=active.level+atrNow*retestAtrTolerance&&low>=active.level-atrNow*retestAtrTolerance&&close>active.level){
          active.retested=true;active.retestDate=bars[i].date;event.upwardRetest={level:active.level,breakoutDate:active.breakoutDate,date:bars[i].date,barsSinceBreakout:age,relativeVolume};
        }else if(active.retested&&i>active.retestIndex&&close!==null&&close>active.breakoutHigh){
          event.upwardContinuation={level:active.level,breakoutDate:active.breakoutDate,retestDate:active.retestDate,date:bars[i].date,barsSinceBreakout:age,breakoutHigh:active.breakoutHigh,relativeVolume};
          active=null;
        }
      }
      if(!active&&!event.failedUpwardBreakout&&!event.upwardContinuation&&i>0&&close!==null&&number(bars[i-1].close)!==null&&atrNow!==null){
        const priorSwing=swingValues[i-1]?.latestHigh,level=number(priorSwing?.price),priorAtr=number(atrValues[i-1]);
        if(level!==null&&priorAtr!==null){
          const priorThreshold=level+priorAtr*breakoutAtrBuffer,currentThreshold=level+atrNow*breakoutAtrBuffer;
          if(number(bars[i-1].close)<=priorThreshold&&close>currentThreshold){
            active={level,breakoutIndex:i,breakoutDate:bars[i].date,breakoutHigh:high,retested:false,retestIndex:null,retestDate:null};
            event.upwardBreakout={level,date:bars[i].date,confirmationDate:priorSwing.confirmationDate,breakoutHigh:high,buffer:atrNow*breakoutAtrBuffer,relativeVolume};
          }
        }
      }
      if(event.upwardRetest)active.retestIndex=i;
      event.activeLevel=active?.level??null;event.phase=active?(active.retested?"retested":"awaiting_retest"):"idle";
      out[i]=event;
    }
    return out;
  }

  function calculate(bars,options={}){
    const validation=validateBars(bars);
    if(!validation.valid){const error=new TypeError("Invalid OHLCV bars; calculation blocked");error.validation=validation;throw error;}
    const smaPeriods=options.smaPeriods||[20,50,200],emaPeriods=options.emaPeriods||[20,50,200],rsiPeriod=options.rsiPeriod??14,atrPeriod=options.atrPeriod??14,adxPeriod=options.adxPeriod??14,cciPeriod=options.cciPeriod??20,relativeVolumePeriod=options.relativeVolumePeriod??20;
    const macdFastPeriod=options.macdFastPeriod??12,macdSlowPeriod=options.macdSlowPeriod??26,macdSignalPeriod=options.macdSignalPeriod??9;
    const cmfPeriod=options.cmfPeriod??20,mfiPeriod=options.mfiPeriod??14,obvChangePeriod=options.obvChangePeriod??20,swingLeftBars=options.swingLeftBars??3,swingRightBars=options.swingRightBars??3,breakoutAtrBuffer=options.breakoutAtrBuffer??0.1,retestAtrTolerance=options.retestAtrTolerance??0.25,maxRetestBars=options.maxRetestBars??10;
    if(!Array.isArray(smaPeriods)||smaPeriods.some(p=>!Number.isInteger(p)||p<1))throw new TypeError("smaPeriods must be an array of positive integers");
    if(!Array.isArray(emaPeriods)||emaPeriods.some(p=>!Number.isInteger(p)||p<1))throw new TypeError("emaPeriods must be an array of positive integers");
    if(!Number.isInteger(cmfPeriod)||cmfPeriod<1)throw new TypeError("cmfPeriod must be a positive integer");
    if(!Number.isInteger(mfiPeriod)||mfiPeriod<1)throw new TypeError("mfiPeriod must be a positive integer");
    if(!Number.isInteger(obvChangePeriod)||obvChangePeriod<1)throw new TypeError("obvChangePeriod must be a positive integer");
    if(!Number.isInteger(swingLeftBars)||swingLeftBars<1)throw new TypeError("swingLeftBars must be a positive integer");
    if(!Number.isInteger(swingRightBars)||swingRightBars<1)throw new TypeError("swingRightBars must be a positive integer");
    if(!Number.isFinite(breakoutAtrBuffer)||breakoutAtrBuffer<0)throw new TypeError("breakoutAtrBuffer must be non-negative");
    if(!Number.isFinite(retestAtrTolerance)||retestAtrTolerance<0)throw new TypeError("retestAtrTolerance must be non-negative");
    if(!Number.isInteger(maxRetestBars)||maxRetestBars<1)throw new TypeError("maxRetestBars must be a positive integer");
    const closes=bars.map(b=>Number(b.close)),smaByPeriod=Object.fromEntries(smaPeriods.map(p=>[String(p),sma(closes,p)])),emaByPeriod=Object.fromEntries(emaPeriods.map(p=>[String(p),ema(closes,p)]));
    const rsiValues=rsi(closes,rsiPeriod),atrValues=atr(bars,atrPeriod),adxValues=adx(bars,adxPeriod),cciValues=cci(bars,cciPeriod),relativeVolumeValues=relativeVolume(bars,relativeVolumePeriod),macdValues=macd(closes,macdFastPeriod,macdSlowPeriod,macdSignalPeriod),cmfValues=cmf(bars,cmfPeriod),mfiValues=mfi(bars,mfiPeriod),obvValues=obv(bars),obvChangeValues=obvChange(bars,obvChangePeriod),swingValues=confirmedSwings(bars,swingLeftBars,swingRightBars),breakoutValues=confirmedBreakouts(bars,atrValues,swingValues,{breakoutAtrBuffer,retestAtrTolerance,maxRetestBars,relativeVolumeValues});
    const rows=bars.map((bar,i)=>({date:bar.date,sma:Object.fromEntries(smaPeriods.map(p=>[String(p),smaByPeriod[String(p)][i]])),ema:Object.fromEntries(emaPeriods.map(p=>[String(p),emaByPeriod[String(p)][i]])),macdLine:macdValues.line[i],macdSignal:macdValues.signal[i],macdHistogram:macdValues.histogram[i],cmf:cmfValues[i],mfi:mfiValues[i],obv:obvValues[i],obvChange:obvChangeValues[i],confirmedSwingHigh:swingValues[i]?.confirmedHigh??null,confirmedSwingLow:swingValues[i]?.confirmedLow??null,swingStructure:swingValues[i]?.structure??"insufficient_history",latestConfirmedSwingHigh:swingValues[i]?.latestHigh??null,previousConfirmedSwingHigh:swingValues[i]?.previousHigh??null,latestConfirmedSwingLow:swingValues[i]?.latestLow??null,previousConfirmedSwingLow:swingValues[i]?.previousLow??null,upwardBreakout:breakoutValues[i]?.upwardBreakout??null,upwardRetest:breakoutValues[i]?.upwardRetest??null,failedUpwardBreakout:breakoutValues[i]?.failedUpwardBreakout??null,upwardContinuation:breakoutValues[i]?.upwardContinuation??null,breakoutPhase:breakoutValues[i]?.phase??"idle",activeBreakoutLevel:breakoutValues[i]?.activeLevel??null,rsi:rsiValues[i],atr:atrValues[i],plusDI:adxValues.plusDI[i],minusDI:adxValues.minusDI[i],adx:adxValues.adx[i],cci:cciValues[i],relativeVolume:relativeVolumeValues[i]}));
    return {schemaVersion:1,method:"SMA arithmetic rolling mean; EMA SMA-seeded exponential smoothing; MACD fast EMA minus slow EMA with EMA signal; RSI Wilder smoothing; ATR Wilder smoothing with first true range high-low; ADX Wilder directional-movement smoothing; CCI typical-price mean deviation; relative volume against preceding completed bars; CMF rolling money-flow-volume ratio; MFI typical-price directional money-flow ratio; OBV cumulative signed volume; confirmed swing pivots emitted only after right-side confirmation bars; upward breakout lifecycle uses prior-bar confirmed resistance and ATR-scaled buffers/tolerances",parameters:{smaPeriods,emaPeriods,macdFastPeriod,macdSlowPeriod,macdSignalPeriod,cmfPeriod,mfiPeriod,obvChangePeriod,swingLeftBars,swingRightBars,breakoutAtrBuffer,retestAtrTolerance,maxRetestBars,rsiPeriod,atrPeriod,adxPeriod,cciPeriod,relativeVolumePeriod},validation,rows};
  }
  root.EGXTechnicalEngine={validateBars,sma,ema,macd,rsi,atr,adx,cci,relativeVolume,cmf,mfi,obv,obvChange,confirmedSwings,confirmedBreakouts,calculate};
})(typeof window!=="undefined"?window:globalThis);
