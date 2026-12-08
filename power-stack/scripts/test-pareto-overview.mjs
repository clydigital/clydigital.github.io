import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";const read=n=>readFileSync(new URL("../"+n,import.meta.url),"utf8");test("public overview is dated and contains no account data",()=>{const html=read("index.html");const open=html.split('id="ps-open-overview"')[1].split('<section hidden id="gate-panel"')[0];assert.match(open,/No sign-in required/);assert.match(open,/Historical reference levels only/);assert.doesNotMatch(open,/owner_user_id|brokerQuantity|cash_delta|sb_secret_|service_role/);});test("private route keeps owner checks",()=>{const gate=read("auth-gate.mjs");assert.ok(gate.includes('if(PAGE==="index"&&publicOverview&&!explicitUnlock)'));assert.ok(gate.includes('authenticateAndRead'));assert.ok(gate.includes('power_stack_private_pages'));});
test("index fallback does not require login; explicit unlock preserves RLS",()=>{const gate=read("auth-gate.mjs");assert.match(gate,/if\(!session\)\{await openDesk\(\);return;\}/);assert.match(gate,/explicitUnlock/);assert.match(read("local-research-desk.mjs"),/Save research edition on this browser/);assert.doesNotMatch(read("ema-trade-brief.mjs"),/readFourH|Check 4H now|Daily\/4H/);});

import {projectEdition,readSnapshot,CACHE,stochBarColor} from "../pareto-home.mjs";
test("minimal default homepage isolates private research and deduplicates watchlist",()=>{
 const p={contract:"ps-investment-intelligence/1",asOf:"2026-12-02T00:00:00Z",decisionWatch:[{ticker:"ABC",group:"BUY",summary:"Conditional"},{ticker:"BAD",group:"EXECUTE"}],manualChartWatch:[{ticker:"ABC",status:"RESEARCH_ONLY",support:[10,-1],risk:"Risk"}],universe:[{ticker:"ABC",name:"Example",marketObservation:{status:"SOURCE_DATED",price:10,currency:"USD",asOf:"2026-12-01"}}],opportunities:[{ticker:"ABC",name:"Example"}],portfolio:{cash:123}};
 const result=projectEdition(p,[{ticker:"XYZ",name:"Other"}]);assert.deepEqual(result.watchlist.map(x=>x.ticker),["ABC","XYZ"]);assert.equal(result.decisionWatch.length,1);assert.deepEqual(result.manualChartWatch[0].support,[10]);assert.equal(result.portfolio,undefined);assert.equal(result.watchlist[0].quote.price,10);assert.equal(projectEdition(result).watchlist.length,2);assert.equal(readSnapshot({getItem:k=>k===CACHE?JSON.stringify(result):null}).decisionWatch[0].ticker,"ABC");assert.equal(projectEdition({contract:"wrong"}),null);
 const gate=read("auth-gate.mjs"),home=read("pareto-home.mjs");assert.match(gate,/mountParetoHome/);assert.match(home,/db.auth.getUser\(session.access_token\)/);assert.match(home,/power_stack_owner_snapshots/);assert.match(home,/power_stack_idea_tracker/);assert.match(home,/Save offline copy/);assert.doesNotMatch(home,/mountInvestmentIntelligence|mountEditorial|initDecisionDesk/);
});

test("new homepage anchors do not route back to the legacy dashboard",()=>{const gate=read("auth-gate.mjs"),html=read("index.html");assert.match(gate,/isParetoHash/);assert.match(gate,/#pp-\(decisions\|watchlist\|categories\|portfolio\|research\)/);assert.match(html,/id="pp-loading"/);assert.match(html,/<section hidden id="ps-open-overview"/);});


test("expanded tabs retain source-dated returns, conditional allocations and safe research-only portfolio projection",()=>{
 const raw={contract:"ps-investment-intelligence/1",asOf:"2026-12-03",universe:[{ticker:"ABC",sector:"Technology",marketObservation:{status:"SOURCE_DATED",price:10,asOf:"2026-12-02",changePct:1,change3dPct:-2,change5dPct:3}}],opportunities:[{ticker:"ABC",marketObservation:{status:"SOURCE_DATED",price:8,asOf:"2026-11-28"}}],portfolio:{brokerStatus:"Unverified",cash:123,holdings:[{quantity:3}]},recommendedPortfolio:{allocations:[{name:"Cash reserve",amount:54},{name:"Research candidate",ticker:"ABC",amount:40}]},divergences:[{name:"Hypothesis",why:"Test"}]};
 const p=projectEdition(raw,[],{watchlist:[{ticker:"XYZ"}]});
 assert.equal(p.watchlist.length,2);assert.equal(p.watchlist[0].quote.price,10);assert.equal(p.watchlist[0].quote.change3dPct,-2);
 assert.deepEqual(Object.keys(p.portfolio).sort(),["brokerStatus","capitalRecycling","overlap"]);assert.equal(p.recommendedPortfolio.allocations.length,2);
 assert.equal(projectEdition(p).divergences.length,1);
 const home=read("pareto-home.mjs"),css=read("pareto-home.css");for(const id of ["pp-categories","pp-portfolio","pp-research","pp-watchlist"])assert.ok(home.includes(id));
 assert.ok(home.includes("JSON.stringify(researchOnly)"));assert.ok(css.includes(".pp-allocation-svg"));assert.ok(css.includes(".pp-return-svg"));assert.ok(css.includes("align-self:start;height:auto"));
});

test("Stoch RSI D uses source dates and valid smoothed readings; only the gauge bar is tinted",()=>{
 const row={ticker:"ABC",value:88,asOf:"2026-12-02",frame:"1D",source:"Independent history"};
 const raw={contract:"ps-investment-intelligence/1",asOf:"2026-12-03",stochRsiReview:{rows:[row,{...row,ticker:"BAD",value:101}]}};
 const tape={rows:[{ticker:"ABC",status:"CLOSED",sessionDate:"2026-12-01",technicals:{asOf:"2026-12-01",stochRsiD:10,stochRsiDMethod:"14,14,3,3 SMA D"}},{ticker:"RAW",status:"CLOSED",sessionDate:"2026-12-02",technicals:{asOf:"2026-12-02",stochRsi14:100}}]};
 const p=projectEdition(raw,[],null,tape);
 assert.equal(p.oscillators.length,1);assert.equal(p.oscillators[0].value,88);
 assert.deepEqual(projectEdition(p).oscillators,p.oscillators);
 assert.equal(stochBarColor(80),"#f4c7c9");assert.equal(stochBarColor(20),"#c6e8ce");assert.equal(stochBarColor(50),"#e2e6e1");assert.equal(stochBarColor(null),"#e2e6e1");
 assert.ok(read("pareto-home.mjs").includes("fill:stochBarColor(o.value)"));
});

 test("fresh completed quotes reach decision watchlist without rewriting chart levels or accepting stale returns",()=>{const raw={contract:"ps-investment-intelligence/1",asOf:"2026-12-07",decisionWatch:[{ticker:"ABC",group:"BUY"},{ticker:"XYZ",group:"CONSIDER"}],manualChartWatch:[{ticker:"ABC",status:"RESEARCH_ONLY",reference:10,currency:"USD",support:[8],asOf:"2026-12-02"}],universe:[{ticker:"ABC",marketObservation:{status:"SOURCE_DATED",price:10,currency:"USD",asOf:"2026-12-02",changePct:5}}],latestQuoteReview:{rows:[{ticker:"ABC",currency:"USD",regular:{status:"SOURCE_DATED",price:12,asOf:"2026-12-04"}}]}};const tape={rows:[{ticker:"ABC",currency:"USD",status:"CLOSED",close:12,sessionDate:"2026-12-04",changePct:2},{ticker:"XYZ",currency:"USD",status:"CLOSED",close:7,sessionDate:"2026-12-04"}]};const q=[{ticker:"ABC",price:"13",currency:"USD",observed_on:"2026-12-04",source_name:"Owner source",timestamp_basis:"source_observation"},{ticker:"ABC",price:"9",currency:"USD",observed_on:"2026-12-01",timestamp_basis:"source_observation"},{ticker:"XYZ",price:999,currency:"USD",observed_on:"2026-12-07",timestamp_basis:"provisional"},{ticker:"UNRELATED",price:99,currency:"USD",observed_on:"2026-12-04",timestamp_basis:"source_observation"}];const p=projectEdition(raw,[],null,tape,q);assert.equal(p.watchlist[0].quote.price,13);assert.equal(p.watchlist[0].quote.changePct,null);assert.equal(p.watchlist[0].quote.asOf,"2026-12-04");assert.equal(p.watchlist[1].quote.price,7);assert.equal(p.manualChartWatch[0].reference,10);assert.equal(p.watchlist.length,2);assert.equal(projectEdition(p).watchlist[0].quote.source,"Owner source");});

import {closeAnchoredChart,compactLevels} from "../pareto-home.mjs";
test("price ladders use only source-dated close, never a historical chart mark",()=>{const c={reference:10,currency:"USD",support:[8],confirm:[15],asOf:"2026-12-02"};const q={price:12,currency:"USD",asOf:"2026-12-04"};const a=closeAnchoredChart(c,q);assert.equal(a.reference,12);assert.equal(a.asOf,c.asOf);assert.equal(c.reference,10);assert.deepEqual(compactLevels(a).filter(x=>x.type==="reference"),[{value:12,type:"reference",label:"Latest close"}]);assert.equal(closeAnchoredChart(c,null).reference,null);assert.equal(closeAnchoredChart(c,{...q,currency:"MYR"}).reference,null);assert.equal(compactLevels(c).some(x=>x.type==="reference"),false);assert.doesNotMatch(read("pareto-home.mjs"),/Chart mark ·|not a verified close/);});

import {threeDayHistory} from "../pareto-home.mjs";
test("three session close strip ends at authoritative close, rejects missing range and preserves raw dates",()=>{const q={price:12,currency:"USD",asOf:"2026-12-04"};const pts=[{date:"2026-12-01",close:10,currency:"USD"},{date:"2026-12-02",close:11,currency:"USD"},{date:"2026-12-03",close:9,currency:"USD"},{date:"2026-12-04",close:99,currency:"USD"}];const h=threeDayHistory(q,pts);assert.equal(h.points.at(-1).close,12);assert.equal(h.low,9);assert.equal(h.high,12);assert.ok(Math.abs(h.change-20)<1e-8);assert.equal(threeDayHistory(q,pts.slice(2)),null);assert.equal(threeDayHistory({...q,change3dPct:1},pts),null);});

import {powerStackGapRows} from "../pareto-home.mjs";
test("freshness triage distinguishes access from absent or stale evidence",()=>{
 const now=Date.parse("2026-12-09T03:00:00+08:00");
 const publicRows=powerStackGapRows(null,"public",now);assert.ok(publicRows.some(x=>x.cause==="ACCESS"));assert.ok(!publicRows.some(x=>x.priority==="P0"));
 const p={asOf:"2026-12-08",macro:{sourceAsOf:"2026-12-01"},sourceResearch:{latestSweep:{asOf:"2026-12-08"}},paretoMarket:{session:"2026-12-07"},decisionWatch:[{ticker:"ABC",group:"BUY",asOf:"2026-12-01"},{ticker:"XYZ",group:"CONSIDER",asOf:"2026-12-08"}],watchlist:[{ticker:"ABC",valuation:"Fair value needs review",quote:{currency:"USD",asOf:"2026-12-04"}}]};
 const rows=powerStackGapRows(p,"owner",now);
 for(const area of ["Macro evidence","Decision price coverage","Decision price freshness","Decision review dates","Decision valuation","Valuation qualification"])assert.ok(rows.some(x=>x.area===area),area);
 assert.ok(!rows.some(x=>x.area==="Investment research edition"));
 assert.ok(powerStackGapRows(p,"saved",now).some(x=>x.area==="Saved research edition"));
});
