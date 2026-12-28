import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildCompanyEventBehaviorStudy } from "./company-event-behavior-study.mjs";

const sourceRegister = JSON.parse(await readFile("data/reference/company-event-register.json", "utf8"));
assert.equal(sourceRegister.events.length, 7);
const sourceById = new Map(sourceRegister.events.map(event => [event.id, event]));
for (const [id, ticker, timestamp, firstSession] of [
  ["TMGH-ICON-Sovereign-Fund-partnership-2026-12-03", "TMGH", "2026-12-02T22:05:00+02:00", "2026-12-03"],
  ["MILS-CEO-resignation-2026-12-03", "MILS", "2026-12-02T18:43:00+02:00", "2026-12-03"],
  ["ORHD-Makadi-Heights-loan-facility-2026-12-21", "ORHD", "2026-12-20T18:51:00+02:00", "2026-12-21"],
  ["GPIM-EGM-failed-quorum-2026-12-21", "GPIM", "2026-12-20T19:03:00+02:00", "2026-12-21"]
]) {
  const event = sourceById.get(id);
  assert.ok(event, `missing December issuer event ${id}`);
  assert.equal(event.ticker, ticker);
  assert.equal(event.announcementTimestamp, timestamp);
  assert.equal(event.firstTradableSession, firstSession);
  assert.equal(event.status, "confirmed");
  assert.ok(event.sourceUrl.startsWith("https://"));
  assert.ok(event.tickerMappingEvidenceUrl.startsWith("https://"));
  assert.equal(sourceRegister.priceBasisByTicker[ticker], "unknown");
}
assert.equal(sourceById.get("TMGH-ICON-Sovereign-Fund-partnership-2026-12-03").primarySourceVerified, true);
assert.equal(sourceById.get("MILS-CEO-resignation-2026-12-03").primarySourceVerified, true);
assert.equal(sourceById.get("ORHD-Makadi-Heights-loan-facility-2026-12-21").primarySourceVerified, false);
assert.equal(sourceById.get("GPIM-EGM-failed-quorum-2026-12-21").primarySourceVerified, false);
const ciraDividend = sourceById.get("CIRA-cash-dividend-announcement-2026-12-09");
assert.ok(ciraDividend);
assert.equal(ciraDividend.ticker, "CIRA");
assert.equal(ciraDividend.category, "cash_dividend_announcement");
assert.equal(ciraDividend.announcementTimestamp, "2026-12-09T12:37:00+02:00");
assert.equal(ciraDividend.firstTradableSession, "2026-12-09");
assert.equal(ciraDividend.primarySourceVerified, true);
assert.equal(sourceRegister.priceBasisByTicker.CIRA, "unknown");
const dates=[];
let close=100;
for(let i=0;i<220;i++){
  const date=new Date(Date.UTC(2025,0,1+i));
  dates.push(date.toISOString().slice(0,10));
  close*=1+(i%7===0?0.004:-0.0005);
}
const market={dates,closes:dates.map((_,i)=>1000+i*1.7+(i%5)*0.8)};
const stock={dates,closes:dates.map((_,i)=>100+i*0.12+(i%4)*0.07),volumes:dates.map((_,i)=>1000+i*2)};
const event={id:"evt-1",ticker:"TEST",isin:"EGS95001C011",category:"major_contract",stage:"award",status:"confirmed",
  transactionId:"TEST-contract-transaction",announcementTimestamp:dates[159]+"T15:30:00+02:00",firstTradableSession:dates[160],
  sourceUrl:"https://example.org/official-disclosure",primarySourceVerified:true,tickerMappingEvidenceUrl:"https://example.org/ticker-mapping"};
const register={schemaVersion:1,asOf:dates.at(-1),priceBasisByTicker:{TEST:"split_adjusted"},events:[event]};
const report=buildCompanyEventBehaviorStudy({register,pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(report.totals.eligibleEvents,1);
assert.equal(report.events[0].status,"computed");
assert.equal(report.events[0].estimationObservations,100);
assert.equal(report.events[0].windows.length,4);
assert.equal(report.events[0].reactionProfile.priorVolumeObservations,20);
assert.ok(report.events[0].reactionProfile.eventDayRelativeVolume>0);
assert.ok(Number.isFinite(report.events[0].reactionProfile.realizedReturn0to20Pct));
assert.ok(Number.isFinite(report.events[0].reactionProfile.maxFavorableExcursion20Pct));
assert.ok(Number.isFinite(report.events[0].reactionProfile.maxAdverseExcursion20Pct));
assert.equal(report.events[0].reactionProfile.maxAdverseExcursion20Pct,0,"a rising-only path must have zero adverse excursion");
assert.ok(report.events[0].reactionProfile.maxFavorableExcursion20Pct>0);
assert.ok(report.events[0].windows.every(window=>window.status==="diagnostic"));
assert.equal(report.companyProfiles.length,4);
assert.ok(report.companyProfiles.every(profile=>profile.evidenceStatus==="insufficient_company_event_history"));
const sparseStock={dates:stock.dates.filter((_,i)=>![163,167].includes(i)),
  closes:stock.closes.filter((_,i)=>![163,167].includes(i)),
  volumes:stock.volumes.filter((_,i)=>![163,167].includes(i))};
const sparseReport=buildCompanyEventBehaviorStudy({register,pricesByTicker:{TEST:sparseStock},benchmarkSeries:market});
assert.equal(sparseReport.events[0].status,"computed");
assert.ok(sparseReport.events[0].windows.some(window=>window.window==="[0,+5]"&&window.status==="blocked_missing_aligned_return"));
assert.ok(Number.isFinite(sparseReport.events[0].reactionProfile.realizedReturn0to5Pct));
assert.equal(sparseReport.events[0].reactionProfile.postEventSessionsAvailable,16);
assert.equal(sparseReport.events[0].reactionProfile.maxFavorableExcursion20Pct,null);
assert.equal(sparseReport.events[0].reactionProfile.postEventDailyVolatility20Pct,null);
const noEventSessionBar={dates:stock.dates.filter((_,i)=>i!==160),
  closes:stock.closes.filter((_,i)=>i!==160),volumes:stock.volumes.filter((_,i)=>i!==160)};
const missingEventClose=buildCompanyEventBehaviorStudy({register,pricesByTicker:{TEST:noEventSessionBar},benchmarkSeries:market});
assert.equal(missingEventClose.events[0].status,"blocked");
assert.ok(missingEventClose.events[0].blockingReasons.includes("first_tradable_session_missing_stock_close"));
const sparseEstimation={dates:stock.dates.filter((_,i)=>!(i>=40&&i<70)),
  closes:stock.closes.filter((_,i)=>!(i>=40&&i<70)),
  volumes:stock.volumes.filter((_,i)=>!(i>=40&&i<70))};
const lowCoverage=buildCompanyEventBehaviorStudy({register,pricesByTicker:{TEST:sparseEstimation},benchmarkSeries:market});
assert.equal(lowCoverage.events[0].status,"blocked");
assert.ok(lowCoverage.events[0].blockingReasons.includes("insufficient_estimation_coverage"));
const blocked=buildCompanyEventBehaviorStudy({register:{...register,priceBasisByTicker:{TEST:"unknown"}},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(blocked.totals.eligibleEvents,0);
assert.ok(blocked.events[0].blockingReasons.includes("unreconciled_price_basis"));
const overlap=buildCompanyEventBehaviorStudy({register:{...register,events:[event,{...event,id:"evt-2",firstTradableSession:dates[165]}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(overlap.events[0].confoundedByNearbyEvents,true);
assert.equal(overlap.companyProfiles.length,0);
const unconfirmed=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,status:"rumor"}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(unconfirmed.events[0].status,"blocked");
assert.ok(unconfirmed.events[0].blockingReasons.includes("event_not_confirmed"));
assert.equal(report.policy.factorPromotionAllowed,false);
const badTiming=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[161]+"T10:00:00+02:00"}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(badTiming.events[0].status,"blocked");
assert.ok(badTiming.events[0].blockingReasons.includes("first_tradable_session_precedes_public_disclosure"));
const dateOnly=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[159]}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.ok(dateOnly.events[0].blockingReasons.includes("missing_valid_first_public_timestamp"));
const noTimezone=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[159]+"T12:00:00"}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.ok(noTimezone.events[0].blockingReasons.includes("missing_valid_first_public_timestamp"));
const invalidIsin=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,isin:"EGS000000000"}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.ok(invalidIsin.events[0].blockingReasons.includes("missing_or_invalid_isin_identity"));
const missingIsin=buildCompanyEventBehaviorStudy({register:{...register,events:[(({isin,...rest})=>rest)(event)]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.ok(missingIsin.events[0].blockingReasons.includes("missing_or_invalid_isin_identity"));
const afterCloseSameDay=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[160]+"T15:30:00+02:00",firstTradableSession:dates[160]}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.ok(afterCloseSameDay.events[0].blockingReasons.includes("first_tradable_session_precedes_public_trading_session"));
const beforeCloseSameDay=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[160]+"T12:00:00+02:00",firstTradableSession:dates[160]}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(beforeCloseSameDay.events[0].status,"computed");
const utcAfterClose=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[160]+"T13:00:00Z",firstTradableSession:dates[160]}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.ok(utcAfterClose.events[0].blockingReasons.includes("first_tradable_session_precedes_public_trading_session"),"13:00Z must be interpreted as 15:00 Cairo time in winter");
const utcBeforeClose=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[160]+"T10:00:00Z",firstTradableSession:dates[160]}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(utcBeforeClose.events[0].status,"computed","10:00Z must be interpreted as 12:00 Cairo time in winter");
const truncatedHistory=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,announcementTimestamp:dates[99]+"T12:00:00+02:00",firstTradableSession:dates[100]}]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(truncatedHistory.events[0].status,"blocked");
assert.ok(truncatedHistory.events[0].blockingReasons.includes("insufficient_estimation_coverage"));
assert.equal(truncatedHistory.events[0].estimationSessionCount,100);
const secondStage={...event,id:"evt-2",transactionId:event.transactionId,stage:"final_listing",announcementTimestamp:dates[189]+"T12:00:00+02:00",firstTradableSession:dates[190]};
const stagedTransaction=buildCompanyEventBehaviorStudy({register:{...register,events:[event,secondStage]},pricesByTicker:{TEST:stock},benchmarkSeries:market});
assert.equal(stagedTransaction.events.length,2);
assert.equal(stagedTransaction.events[0].confoundedByNearbyEvents,false);
assert.equal(stagedTransaction.events[1].confoundedByNearbyEvents,false);
assert.equal(stagedTransaction.companyProfiles.length,4);
assert.ok(stagedTransaction.companyProfiles.every(profile=>profile.eventCount===1),"distant stages of one transaction count once per profile");
const shortHistory={dates:dates.slice(0,216),closes:stock.closes.slice(0,216),volumes:stock.volumes.slice(0,216)};
const shortEvent=buildCompanyEventBehaviorStudy({register:{...register,events:[{...event,firstTradableSession:dates[210]}]},pricesByTicker:{TEST:shortHistory},benchmarkSeries:market});
assert.equal(shortEvent.events[0].status,"computed");
assert.equal(shortEvent.events[0].reactionProfile.maxFavorableExcursion20Pct,null);
assert.equal(shortEvent.events[0].reactionProfile.postEventDailyVolatility20Pct,null);
console.log("Company event behavior study PASS: session-aligned event windows, stale-bar coverage guard, event timing, market-model AR/CAR, unknown-basis blocking, overlap quarantine and small-sample guard.");
