/* Egyptian market breadth and sector-rotation diagnostics. Descriptive only; never a trade signal. */
(function(global){
  "use strict";
  const n=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isFinite(Number(v))?Number(v):null;
  const median=values=>{
    const a=values.filter(v=>v!==null).sort((x,y)=>x-y);
    if(!a.length)return null;
    const m=Math.floor(a.length/2);
    return a.length%2?a[m]:(a[m-1]+a[m])/2;
  };
  function summarize(rows){
    const validChange=rows.map(r=>n(r.change)).filter(v=>v!==null);
    const advancers=validChange.filter(v=>v>0).length;
    const decliners=validChange.filter(v=>v<0).length;
    const unchanged=validChange.filter(v=>v===0).length;
    const above50=rows.filter(r=>typeof r.above_sma50==="boolean");
    const above200=rows.filter(r=>typeof r.above_sma200==="boolean");
    const countAbove50=above50.filter(r=>r.above_sma50).length;
    const countAbove200=above200.filter(r=>r.above_sma200).length;
    const median1w=median(rows.map(r=>n(r.perf_1w)));
    const median1m=median(rows.map(r=>n(r.perf_1m)));
    const breadth50Pct=above50.length?countAbove50/above50.length*100:null;
    const breadth200Pct=above200.length?countAbove200/above200.length*100:null;
    let breadthLabel="اتساع متباين";
    if(breadth200Pct!==null&&median1m!==null&&breadth200Pct>=60&&median1m>0)breadthLabel="اتساع إيجابي";
    else if((breadth200Pct!==null&&breadth200Pct<=40)||(median1m!==null&&median1m<0))breadthLabel="اتساع ضعيف";
    const groups=new Map();
    for(const r of rows){
      const sector=String(r.sector_ar||r.sector||"غير مصنف").trim()||"غير مصنف";
      if(!groups.has(sector))groups.set(sector,[]);
      groups.get(sector).push(r);
    }
    const totalTurnover=rows.reduce((sum,r)=>sum+(n(r.turnover)||0),0);
    const sectors=[...groups.entries()].map(([sector,items])=>{
      const coverage=items.filter(r=>typeof r.above_sma50==="boolean");
      const above=coverage.filter(r=>r.above_sma50).length;
      const turnover=items.reduce((sum,r)=>sum+(n(r.turnover)||0),0);
      return {
        sector,count:items.length,
        breadth50Pct:coverage.length?above/coverage.length*100:null,
        median1w:median(items.map(r=>n(r.perf_1w))),
        median1m:median(items.map(r=>n(r.perf_1m))),
        turnover,turnoverSharePct:totalTurnover>0?turnover/totalTurnover*100:null
      };
    }).sort((a,b)=>(b.median1m??-Infinity)-(a.median1m??-Infinity));
    return {
      universe:rows.length,changeCoverage:validChange.length,advancers,decliners,unchanged,
      above50Coverage:above50.length,above50Count:countAbove50,breadth50Pct,
      above200Coverage:above200.length,above200Count:countAbove200,breadth200Pct,
      median1w,median1m,breadthLabel,sectors
    };
  }
  global.EGXMarketIntelligence={summarize};
})(window);
