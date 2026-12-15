import test from "node:test";import assert from "node:assert/strict";
import {projectParetoMarket,mergeParetoPrices,loadParetoMarket} from "../pareto-market.mjs";
import {projectEdition} from "../pareto-home.mjs";
import {quotes} from "../owner-portfolio-table.mjs";
const now=new Date("2026-12-07T07:00:00Z"),session="2026-12-04",at="2026-12-07T06:00:00Z",source="https://massive.com/docs/rest/stocks/aggregates/daily-market-summary",history="https://twelvedata.com/docs#time-series";
const row={revision:19,committed_at:at,snapshot:{version:1,hostedScope:"MARKET_AND_OFFICIAL",expectedSession:session,generatedAt:at,rows:[{symbol:"TSLA",price:410.64999,session,status:"INDICATIVE",sourceUrl:history,scan:{asOf:session,method:"FIRST_CLOSE_EMA_ROLLING_CLOSE_POPULATION_SD",recentSessionQuality:{status:"VERIFIED",expectedSession:session,missingSessions:[],unexpectedSessions:[]}},momentum:[{frame:"D",status:"INDICATIVE",asOf:session,d:97.2}]},{symbol:"NVDA",price:138.81,session,status:"INDICATIVE",sourceUrl:source,scan:null,momentum:[]}],bulkMarket:{sourceUrl:source,session,rows:[{symbol:"TSLA",status:"COMPLETED_CLOSE",close:410.65,session,returns:{1:-3,3:-2,5:2}},{symbol:"NVDA",status:"COMPLETED_CLOSE",close:138.81,session,returns:{1:-7,3:-11,5:-8}}]}}};
test("exact completed close and technical series stay distinct",()=>{const p=projectParetoMarket(row,now);assert.equal(p.rows[0].close,410.65);assert.equal(p.technicalRows[0].price,410.64999);assert.equal(p.technicalRows[0].oscillator.value,97.2);assert.equal(p.rows[0].technicals,null);assert.equal(p.technicalRows.length,1);assert.equal(p.rows.length,2);});
test("wrong source, stale or invalid timestamp, wrong owner-scope contract fail closed",()=>{for(const change of [{...row,revision:0},{...row,committed_at:"2027-01-01"},{...row,snapshot:{...row.snapshot,hostedScope:"PUBLIC"}},{...row,snapshot:{...row.snapshot,expectedSession:"2026-11-01"}}])assert.equal(projectParetoMarket(change,now),null);const bad=structuredClone(row);bad.snapshot.bulkMarket.rows[0].status="LIVE";assert.equal(projectParetoMarket(bad,now).rows.length,1);});
test("canonical close wins same-date conflict, but not newer fallback or mismatched currency",()=>{const p=projectParetoMarket(row,now),fallback={generatedAt:at,rows:[{ticker:"TSLA",currency:"USD",status:"CLOSED",sessionDate:session,close:999},{ticker:"NVDA",currency:"EUR",status:"CLOSED",sessionDate:session,close:88},{ticker:"OTHER",currency:"USD",status:"CLOSED",close:4,sessionDate:session}]};const f=mergeParetoPrices(fallback,p);assert.equal(f.rows[0].close,410.65);assert.equal(f.rows[1].currency,"EUR");assert.equal(f.rows[2].close,4);assert.equal(quotes(f,now).holding.get("TSLA").close,410.65);assert.equal(mergeParetoPrices({...fallback,rows:[{...fallback.rows[0],sessionDate:"2026-12-07",sourceUrl:"https://query1.finance.yahoo.com/v8/finance/chart/TSLA"}]},p).rows[0].close,999);assert.equal(mergeParetoPrices({...fallback,rows:[{...fallback.rows[0],sessionDate:"2026-12-07",sourceUrl:"https://example.org"}]},p).rows[0].close,410.65);});
test("homepage applies canonical price to existing universe without altering chart marks or adding holdings",()=>{const p=projectParetoMarket(row,now);const d={contract:"ps-investment-intelligence/1",asOf:at,decisionWatch:[{ticker:"TSLA",group:"CONSIDER"}],manualChartWatch:[{ticker:"TSLA",reference:450,currency:"USD",status:"RESEARCH_ONLY"}],universe:[{ticker:"TSLA",marketObservation:{status:"SOURCE_DATED",asOf:session,price:999,currency:"USD"}}]};const result=projectEdition(d,[],null,null,[],p);assert.equal(result.watchlist.length,1);assert.equal(result.watchlist[0].quote.price,410.65);assert.equal(result.watchlist[0].quote.change3dPct,-2);assert.equal(result.manualChartWatch[0].reference,450);assert.equal(result.oscillators[0].value,97.2);assert.equal(result.paretoMarket.revision,19);});
test("no owner means no read; owner filter and RLS read are required",async()=>{let calls=0;const db={from(name){assert.equal(name,"pareto_dashboard_snapshot");calls++;return {select(){return this},eq(k,v){if(k==="owner_id")assert.equal(v,"owner-fixture");return this},maybeSingle(){return Promise.resolve({data:row,error:null})}}}};assert.equal(await loadParetoMarket(db,null,now),null);assert.equal(calls,0);assert.equal((await loadParetoMarket(db,"owner-fixture",now)).revision,19);});

test("expanded grouped symbols are not required to have native technical rows",()=>{
 const expanded=structuredClone(row);expanded.snapshot.bulkMarket.rows.push({symbol:"AMZN",status:"COMPLETED_CLOSE",close:200,session,returns:{1:1,3:100*(200/190-1),5:2},closeHistory:[{date:"2026-12-01",close:190},{date:"2026-12-02",close:191},{date:"2026-12-03",close:198},{date:session,close:200}]});expanded.snapshot.bulkMarket.sessions=[session,"2026-12-03","2026-12-02","2026-12-01"];
 const p=projectParetoMarket(expanded,now);assert.equal(p.rows.length,3);assert.equal(p.technicalRows.length,1);assert.equal(p.rows.find(x=>x.ticker==="AMZN").closeHistory.length,4);
 const d=projectEdition({contract:"ps-investment-intelligence/1",asOf:at,universe:[{ticker:"AMZN",name:"Amazon"}]},[],null,null,[],p);assert.equal(d.watchlist[0].closeHistory.points.length,4);
 expanded.snapshot.bulkMarket.rows.at(-1).closeHistory[1].date="2026-11-29";assert.equal(projectParetoMarket(expanded,now).rows.at(-1).closeHistory.length,0);
 expanded.snapshot.bulkMarket.rows.push(expanded.snapshot.bulkMarket.rows.at(-1));assert.equal(projectParetoMarket(expanded,now),null);
});

test("priority compact technical evidence feeds PowerStack without inventing full trade scans",()=>{
 const expanded=structuredClone(row);
 expanded.snapshot.bulkMarket.rows.push({symbol:"AMZN",status:"COMPLETED_CLOSE",close:200,session,returns:{1:1,3:3,5:5}});
 const measurement={frame:"D",period:20,asOf:session,ema:190,lower:180,upper:200,multiplier:1,warmup:"READY",sampleCount:1000};
 const compact={symbol:"AMZN",price:200.01,session,sourceUrl:history,scan:{asOf:session,recentSessionQuality:{status:"VERIFIED",expectedSession:session,missingSessions:[],unexpectedSessions:[]},observations:[measurement,{...measurement,period:200,sampleCount:50}]},momentum:[{frame:"D",status:"INDICATIVE",asOf:session,d:63.27}]};
 expanded.snapshot.sharedHistoryRows=[compact];
 const p=projectParetoMarket(expanded,now),t=p.technicalRows.find(x=>x.ticker==="AMZN");
 assert.equal(t.emaScan,null);assert.equal(t.emaMeasurements.length,1);assert.equal(t.oscillator.value,63.27);
 assert.equal(p.rows.find(x=>x.ticker==="AMZN").close,200);
 const d=projectEdition({contract:"ps-investment-intelligence/1",asOf:at,universe:[{ticker:"AMZN"}]},[],null,null,[],p);
 assert.equal(d.oscillators.find(x=>x.ticker==="AMZN").value,63.27);
 for(const invalid of [{...compact,session:"2026-12-03"},{...compact,sourceUrl:"https://example.com"},{...compact,scan:{...compact.scan,recentSessionQuality:{...compact.scan.recentSessionQuality,missingSessions:[session]}}}]){
 expanded.snapshot.sharedHistoryRows=[invalid];assert.equal(projectParetoMarket(expanded,now).technicalRows.some(x=>x.ticker==="AMZN"),false);
 }
});

 test("universe daily close bridge is displayed as provisional measurements, never a native scan",()=>{
 const input=structuredClone(row);const t="NVDA",close=138.81;
 input.snapshot.universeDaily={session,rows:[{symbol:t,session,basis:"PROVISIONAL_CLOSE_BRIDGE",historySession:"2026-12-03",technicalClose:close,bands:[{frame:"D",period:20,anchorDay:session,warmup:"READY",sampleCount:100,ema:145,lower:140,upper:150},{frame:"D",period:50,anchorDay:session,warmup:"READY",sampleCount:250,ema:150,lower:143,upper:157}],dailyStochRsi:{asOf:session,d:21}}]};
 const market=projectParetoMarket(input,now),r=market.technicalRows.find(x=>x.ticker===t);
 assert.equal(r.dailyBasis,"PROVISIONAL_CLOSE_BRIDGE");assert.equal(r.emaScan,null);assert.equal(r.dailyLevels.length,2);assert.equal(r.dailyLevels[0].band,"below_lower");assert.equal(market.coverage.provisionalDaily,1);
 const d=projectEdition({contract:"ps-investment-intelligence/1",asOf:at,universe:[{ticker:t}]},[],null,null,[],market);assert.equal(d.dailyTechnical[0].dailyBasis,"PROVISIONAL_CLOSE_BRIDGE");assert.equal(projectEdition(d).dailyTechnical.length,1);
 const bad=structuredClone(input);bad.snapshot.universeDaily.rows[0].technicalClose=100;assert.equal(projectParetoMarket(bad,now).technicalRows.some(x=>x.ticker===t),false);
 const duplicate=structuredClone(input);duplicate.snapshot.universeDaily.rows.push(duplicate.snapshot.universeDaily.rows[0]);assert.equal(projectParetoMarket(duplicate,now).technicalRows.some(x=>x.ticker===t),false);
 });
