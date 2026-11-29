// Power Stack: decision-ready explanation of canonical Bluebelly observations.
// No recalculation of market signals, owner data, broker access or execution.
import {loadBluebellyStockCoverage} from "./owner-bluebelly-stocks.mjs?v=20261127-ema1";
const widths={20:1,50:1,100:.5,200:.25};
const finite=Number.isFinite;
const list=x=>Array.isArray(x)?x:[];
const realEstate=new Set(["MAA","CPT","O","ESS","INVH","EXR","PLD","TOL","PHM","GRBK","JLL"]);
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+"T00:00:00Z"));
const days=(a,b)=>(Date.parse(a+"T00:00:00Z")-Date.parse(b+"T00:00:00Z"))/86400000;
const fmt=(n,c)=>c+" "+n.toLocaleString("en-GB",{maximumFractionDigits:3});
// Only source-reported crossing events and EMA approaches are used; proximity alone is not a crossing.
export function boundaryEvents(levels,q){
 const out=[];
 for(const o of levels){
  const w=o.windows?.["1"];
  for(const e of list(w?.events)){
   if(e.session!==q.asOf||!["ema","lower","upper"].includes(e.boundary)||!["up","down"].includes(e.direction))continue;
   const level=o[e.boundary];if(e.direction==="up"?q.price<=level:q.price>=level)continue;
   out.push({frame:o.frame,kind:"CROSS",period:o.period,boundary:e.boundary,direction:e.direction,level,asOf:e.session});
  }
  for(const k of ["1","3","5"]){const a=o.windows?.[k]?.approach;if(!["up_to","down_to"].includes(a)||Math.abs(o.distancePct)>1)continue;out.push({frame:o.frame,kind:"APPROACH",period:o.period,boundary:"ema",direction:a==="up_to"?"up":"down",level:o.ema,asOf:q.asOf,window:k});break;}
 }
 return out.sort((a,b)=>(a.kind==="CROSS"?0:1)-(b.kind==="CROSS"?0:1)||Math.abs(q.price-a.level)-Math.abs(q.price-b.level));
}
export function tradeObservation(row,now=new Date()){
 const q=row.marketObservation||row,scan=row.emaScan||q.emaScan;
 const ticker=row.ticker||row.id;
 if(!ticker||realEstate.has(ticker)||String(row.theme||"").toUpperCase()==="REAL_ESTATE"||String(row.sector||"").toLowerCase()==="real estate")return null;
 if(q.status!=="SOURCE_DATED"||!day(q.asOf)||!finite(q.price)||q.price<=0||typeof q.currency!=="string"||!q.currency||scan?.asOf!==q.asOf||scan?.method!=="FIRST_CLOSE_EMA_ROLLING_CLOSE_POPULATION_SD")return null;
 const age=now.getTime()-Date.parse(q.asOf+"T00:00:00Z");
 if(age<0||age>8*86400000)return null;
 const levels=list(scan.observations).filter(o=>o?.warmup==="READY"&&o.asOf===q.asOf&&["D","W","M"].includes(o.frame)&&widths[o.period]===o.multiplier&&[o.lower,o.ema,o.upper,o.distancePct].every(finite)&&o.lower>0&&o.lower<o.upper&&o.lower<=o.ema&&o.ema<=o.upper);
 if(!levels.length)return null;
 const quality=scan.recentSessionQuality;
 const verified=age<=4*86400000&&quality?.status==="VERIFIED"&&quality.expectedSession===q.asOf&&list(quality.missingSessions).length===0&&list(quality.unexpectedSessions).length===0&&row.sessionFreshness!=="BEHIND_US_SESSION"&&q.sessionFreshness!=="BEHIND_US_SESSION";
 const daily=levels.filter(o=>o.frame==="D");
 const retests=daily.filter(o=>{const r=o.bandRespect?.lastRetest;return r&&day(r.session)&&days(q.asOf,r.session)>=0&&days(q.asOf,r.session)<=7&&finite(r.level)&&r.level>0&&((r.boundary==="lower"&&r.direction==="support")||(r.boundary==="upper"&&r.direction==="resistance"))}).sort((a,b)=>b.bandRespect.lastRetest.session.localeCompare(a.bandRespect.lastRetest.session)||a.period-b.period);
 const last=retests[0];let chosen=null,side=null,stage="LEVEL WATCH",eventDate=null,reason="No verified recent retest or hold against D/W/M bands. Proximity is not a signal.";
 if(verified&&last){
  const r=last.bandRespect.lastRetest,latest=retests.filter(o=>o.bandRespect.lastRetest.session===r.session);
  const contradictory=latest.some(o=>o.bandRespect.lastRetest.direction!==r.direction||o.bandRespect.status!==last.bandRespect.status);
  chosen=last;eventDate=r.session;
  if(contradictory){stage="CONFLICT / WAIT";reason="Recent daily bands disagree; do not infer a directional bias."}
  else if(last.bandRespect.status==="RESET"){stage="RESET / WAIT";reason="Prior respected band has reset after sustained closes outside; establish a new retest."}
  else if(last.bandRespect.status==="BREAK_PENDING"){stage="BREAK PENDING / WAIT";reason="Prior respected band is under pressure; the required three-close reset is not confirmed."}
  else if(last.bandRespect.status==="RESPECTED"){
   side=r.direction==="support"?"LONG":"SHORT";stage=side+" RETEST WATCH";
   reason="Last observed daily "+last.period+" EMA band "+r.direction+" retest on "+r.session+" at "+fmt(r.level,q.currency)+"; closed back inside the preceding band. This is a bias observation, not an execution trigger.";
  }
 }
 if(verified&&!last){
  const holds=levels.flatMap(o=>list(o.closeHolds).filter(h=>h.status==="HOLD_CONFIRMED"&&Number.isInteger(h.consecutiveCloses)&&h.consecutiveCloses>=3&&day(h.crossedOn)&&days(q.asOf,h.crossedOn)>=0&&days(q.asOf,h.crossedOn)<=7&&((h.boundary==="upper"&&h.direction==="up"&&q.price>o.upper)||(h.boundary==="lower"&&h.direction==="down"&&q.price<o.lower))).map(h=>({o,h}))).sort((a,b)=>b.h.crossedOn.localeCompare(a.h.crossedOn)||a.o.period-b.o.period);
  const h=holds[0];if(h){chosen=h.o;eventDate=h.h.crossedOn;const conflict=holds.some(x=>x.h.crossedOn===eventDate&&x.h.direction!==h.h.direction);if(conflict){stage="CONFLICT / WAIT";reason="Recent confirmed breaks point in opposing directions."}else{side=h.h.direction==="up"?"LONG":"SHORT";stage=side+" BREAK & HOLD WATCH";reason=h.h.consecutiveCloses+" completed daily closes held beyond the "+h.o.frame+" "+h.o.period+" EMA "+h.h.boundary+" SD band after "+eventDate+". Wait for a clean retest; do not chase.";}}
 }
 if(!chosen)chosen=[...levels].sort((a,b)=>Math.min(Math.abs(q.price-a.lower),Math.abs(q.price-a.upper))-Math.min(Math.abs(q.price-b.lower),Math.abs(q.price-b.upper)))[0];
 if(!verified){stage="DATED LEVELS / WAIT";side=null;reason="Completed-session continuity/latest-session proof is missing. Display levels only; no directional signal.";}
 const events=verified?boundaryEvents(levels,q):[];
 if(verified&&!side&&stage==="LEVEL WATCH"&&events.length){const e=events[0];chosen=levels.find(o=>o.frame===e.frame&&o.period===e.period)||chosen;stage=e.kind==="CROSS"?"FRESH CROSS / WAIT":"EMA APPROACH / WATCH";reason=e.kind==="CROSS"?"A completed daily price observation crossed the "+e.frame+" "+e.period+" EMA "+e.boundary+" boundary "+e.direction+". Wait for a three-close hold or retest.":"Price is approaching the "+e.frame+" "+e.period+" EMA from "+(e.direction==="up"?"below":"above")+" across "+e.window+" sessions. Proximity is not an entry."}
 const isBreak=stage.includes("BREAK & HOLD");
 const boundary=side==="LONG"?(isBreak?chosen.upper:chosen.lower):side==="SHORT"?(isBreak?chosen.lower:chosen.upper):null;
 const next=side?levels.flatMap(x=>[x.ema,x.lower,x.upper]).filter(n=>side==="LONG"?n>Math.max(q.price,boundary):n<Math.min(q.price,boundary)).sort((a,b)=>side==="LONG"?a-b:b-a)[0]:null;
 const higher=levels.filter(x=>x.frame!=="D").sort((a,b)=>Math.abs(a.distancePct)-Math.abs(b.distancePct))[0];
 return {ticker,name:row.name||row.company||ticker,currency:q.currency,price:q.price,asOf:q.asOf,sourceUrl:q.sourceUrl,moves:[q.changePct,q.change3dPct,q.change5dPct],thesis:typeof row.why==="string"?row.why:null,theme:row.industry||row.theme||row.sector||"Market coverage",stage,side,reason,chosen,levels,verified,eventDate,higher,boundary,next,events,priority:side?0:events.length?1:verified?2:3};
}
export function rankedTrades(rows,now=new Date()){
 return list(rows).map(x=>tradeObservation(x,now)).filter(Boolean).sort((a,b)=>a.priority-b.priority||(b.eventDate||"").localeCompare(a.eventDate||"")||b.asOf.localeCompare(a.asOf)||Math.abs(a.chosen.distancePct)-Math.abs(b.chosen.distancePct)||a.ticker.localeCompare(b.ticker));
}
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function fact(root,label,value){const p=node("p",undefined,"ps-recap-fact");p.append(node("strong",label+" · "),document.createTextNode(value));root.append(p)}
function source(root,url){try{const u=new URL(url);if(u.protocol==="https:"&&!u.username&&!u.password){const a=node("a","Original price source ↗");a.href=u.href;a.rel="noopener noreferrer";a.target="_blank";root.append(a)}}catch{}}
export function renderTradeCard(t){
 const c=node("article",undefined,"ps-recap-visual-card ps-ema-trade-card"),o=t.chosen,frame={D:"Daily",W:"Weekly",M:"Monthly"}[o.frame],price=n=>fmt(n,t.currency);
 c.append(node("small",t.ticker+" · "+t.theme.replaceAll("_"," ")),node("h3",t.name),node("p",t.stage,"ps-ema-stage"));
 fact(c,"Price",price(t.price)+" · "+t.asOf+" completed-session observation");
 if(t.moves.some(finite))fact(c,"1D / 3D / 5D",t.moves.map(n=>finite(n)?(n>0?"+":"")+n.toFixed(2)+"%":"—").join(" / "));
 fact(c,"What / why",t.reason);
 if(t.thesis)fact(c,"Investment context",t.thesis);
 fact(c,"Key zone",frame+" "+o.period+" EMA "+price(o.ema)+" · ±"+o.multiplier+" SD "+price(o.lower)+" – "+price(o.upper));
 if(t.events.length)fact(c,"Recent EMA events",t.events.slice(0,3).map(e=>e.frame+" "+e.kind+" "+e.period+" "+e.boundary+" "+e.direction+" "+price(e.level)).join(" · "));
 for(const f of ["D","W","M"]){const v=t.levels.filter(x=>x.frame===f).sort((a,b)=>Math.abs(a.distancePct)-Math.abs(b.distancePct))[0];if(v)fact(c,({D:"Daily",W:"Weekly",M:"Monthly"})[f]+" context",v.period+" EMA "+price(v.ema)+" · "+v.side+" EMA · "+String(v.band).replaceAll("_"," ")+" · "+v.distancePct.toFixed(2)+"% from EMA");else fact(c,({D:"Daily",W:"Weekly",M:"Monthly"})[f]+" context","No READY band available");}
 if(t.side){
  fact(c,"Entry trigger","Recheck "+price(t.boundary)+" against fresh bands. "+(t.side==="LONG"?"Require support/reclaim and a close back inside/above the relevant band":"Require resistance/rejection and a close back inside/below the relevant band")+". Use completed daily price confirmation and check weekly/monthly structure for opposing levels.");
  fact(c,"Invalidation / stop","Failure of the retest or sustained break against the thesis. Actual stop beyond the retest swing with ATR buffer; no numeric stop without a verified swing and ATR.");
  fact(c,"Target / risk", (finite(t.next)?"Next observed EMA/SD reference "+price(t.next)+"; check whether it offers sufficient room. ":"No verified next level. ")+"Only consider a partial at 2R after actual entry and stop are known; no R:R claim yet.");
 }else{fact(c,"Next action","Wait for a verified directional retest or break-and-hold; recheck daily, weekly and monthly levels. No entry, stop or target established.")}
 const link=node("a","Check this instrument in Bluebelly technical terminal ↗");link.href="https://bluebelly-desk.vercel.app/market-tools?technical="+encodeURIComponent(t.ticker);link.target="_blank";link.rel="noopener noreferrer";c.append(link);

 const d=node("details");d.append(node("summary","Daily / weekly / monthly levels & evidence"));for(const v of t.levels){let note=v.frame+" "+v.period+" EMA "+price(v.ema)+" · "+price(v.lower)+" – "+price(v.upper)+" · "+v.side+" EMA";if(v.anchorDay)note+=" · anchor "+v.anchorDay;if(v.bandRespect?.status)note+=" · "+v.bandRespect.status;const h=list(v.closeHolds).filter(x=>x.status==="HOLD_CONFIRMED");if(h.length)note+=" · "+h.map(x=>x.boundary+" "+x.direction+" "+x.consecutiveCloses+" daily closes").join(", ");d.append(node("p",note));}source(d,t.sourceUrl);c.append(d);return c;
}

/** Source-dated coverage is an observation, not a directional trade screen. */
export function mountCurrentConditions(host,rows,now=new Date()){
 const all=list(rows),wrap=node("section",undefined,"ps-recap-visual-card");
 wrap.append(node("h3","Shared market conditions · automatically read on page load"),node("p","All listed assets, including unavailable and conflicting readings. Higher-frame bands are prior completed anchors evaluated against the dated daily close, not native W/M close signals. Research valuations remain separate."));
 const search=node("input");search.type="search";search.placeholder="Search market conditions";search.setAttribute("aria-label","Search current market conditions");const status=node("p");status.setAttribute("role","status");const results=node("div");wrap.append(search,status,results);
 function render(){const q=String(search.value||"").toLowerCase().trim(),found=all.filter(r=>[r.ticker,r.company,r.theme].join(" ").toLowerCase().includes(q));status.textContent=found.length+" of "+all.length+" monitored instruments · "+found.filter(r=>r.status==="SOURCE_DATED").length+" source-dated";results.replaceChildren();
 for(const r of found){const d=node("details");const obs=tradeObservation(r,now);const price=r.status==="SOURCE_DATED"&&finite(r.price)?fmt(r.price,r.currency)+" · "+r.asOf:"Unavailable";d.append(node("summary",r.ticker+" · "+price+" · "+[r.changePct,r.change3dPct,r.change5dPct].map(v=>finite(v)?(v>0?"+":"")+v.toFixed(2)+"%":"—").join(" / ")));fact(d,"1D / 3D / 5D","Matched source returns; missing is not zero.");
 fact(d,"Session status",r.sessionFreshness||r.unavailableReason||r.status);if(r.sourceUrl)source(d,r.sourceUrl);
 if(obs){fact(d,"Coverage",obs.verified?"Session continuity verified":"Dated levels only; continuity not verified");for(const b of obs.levels){fact(d,b.frame+" "+b.period+" EMA",fmt(b.ema,r.currency)+" · lower "+fmt(b.lower,r.currency)+" · upper "+fmt(b.upper,r.currency)+" · "+String(b.band||"unknown")+" · "+String(b.side||"unknown")+" EMA"+(b.anchorDay?" · anchor "+b.anchorDay:"")+" · "+b.distancePct.toFixed(2)+"% vs EMA");}const missing=["D","W","M"].flatMap(f=>[20,50,100,200].filter(k=>!obs.levels.some(b=>b.frame===f&&b.period===k)).map(k=>f+k));fact(d,"Unavailable periods",missing.join(", ")||"None");if(obs.events.length)fact(d,"Observed events",obs.events.map(e=>e.frame+e.period+" "+e.boundary+" "+e.direction+" "+e.kind+" · "+e.asOf).join(" / "));
 }else fact(d,"Technical coverage",String(r.theme||"").toUpperCase()==="REAL_ESTATE"||realEstate.has(r.ticker)?"Valuation-only property research":"No validated matching EMA history; no inferred signal");results.append(d);
 }}
 search.addEventListener("input",render);render();host.append(wrap);
}

export function mountTradeBrief(host,rows,now=new Date()){
 const ranked=rankedTrades(rows,now),active=ranked.filter(x=>x.side).length;
 host.append(node("p",ranked.length+" instruments with usable dated EMA levels · "+active+" conditional directional watches · D/W/M only. Weekly and monthly bands use completed prior periods; crosses and holds count daily price observations, not weekly/monthly closes.","ps-open-muted"));
 if(!ranked.length){host.append(node("p","No validated matching EMA observations available. Do not treat missing signals as neutral."));return;}
 const grid=node("div",undefined,"ps-open-grid ps-recap-technical-grid");for(const t of ranked.slice(0,3))grid.append(renderTradeCard(t));host.append(grid);
 if(ranked.length>3){const d=node("details");d.append(node("summary","All "+ranked.length+" EMA observations"));let rendered=false;d.addEventListener("toggle",()=>{if(d.open&&!rendered){rendered=true;for(const t of ranked.slice(3))d.append(renderTradeCard(t));}});host.append(d);}
}
// A cold canonical monitor refresh can exceed the normal interactive timeout.
// One request per click; no parallel retry loop or independent scanner.
export const OPEN_FEED_TIMEOUT_MS=90000;

/** Independent scheduled tape: retain its own listing identity, dates and basis.
 * Never merge these close values with a Bluebelly band or private valuation. */
export function independentTapeRows(packet,now=new Date()){
 if(packet?.contractVersion!=="power-stack-public-prices/1"||!Array.isArray(packet.rows)||packet.rows.length>200)return [];
 const seen=new Set(),out=[];
 const currencies=new Set(["USD","HKD","MYR","CNY","EUR","DKK","KRW","TWD","GBP","JPY","SGD","CHF","CAD","AUD","NOK","SEK","INR"]);
 for(const r of packet.rows){
  if(!r||typeof r.ticker!=="string"||!/^[A-Z0-9][A-Z0-9.\-]{0,17}$/.test(r.ticker)||seen.has(r.ticker))continue;
  seen.add(r.ticker);
  let validSource=false;
  try{const u=new URL(r.sourceUrl);validSource=u.protocol==="https:"&&!u.username&&!u.password&&((["query1.finance.yahoo.com","query2.finance.yahoo.com"].includes(u.hostname)&&u.pathname.startsWith("/v8/finance/chart/"))||(u.hostname==="stooq.com"&&u.pathname==="/q/d/l/")||(r.ticker==="BTC"&&u.hostname==="api.coingecko.com"&&u.pathname==="/api/v3/coins/bitcoin/market_chart"));}catch{}
  const dated=day(r.sessionDate)&&new Date(r.sessionDate+"T00:00:00Z").toISOString().slice(0,10)===r.sessionDate&&r.sessionDate<=now.toISOString().slice(0,10);
  const available=currencies.has(r.currency)&&validSource&&dated&&finite(r.close)&&r.close>0&&["CLOSED","STALE"].includes(r.status);
  const age=available?days(now.toISOString().slice(0,10),r.sessionDate):null;
  out.push({ticker:r.ticker,currency:r.currency,session:available?r.sessionDate:null,price:available?r.close:null,status:!available?"UNAVAILABLE":r.status==="STALE"||age>8?"STALE":"DATED",moves:available?[r.changePct,r.change3dPct,r.change5dPct].map(v=>finite(v)?v:null):[null,null,null],source:available?r.sourceUrl:null});
 }
 return out;
}
export function mountIndependentTape(host,packet,now=new Date()){
 const rows=independentTapeRows(packet,now);host.replaceChildren();const d=node("details");d.append(node("summary","Independent PowerStack scheduled closes · "+rows.length+" listed"),node("p","Separate public delayed price tape. Dates and returns belong to this source only. No substitution into Bluebelly EMA bands, valuations or portfolio accounting."));
 if(!rows.length){d.append(node("p","Independent scheduled tape unavailable."));host.append(d);return;}
 const counts={};for(const r of rows)if(r.session)counts[r.session]=(counts[r.session]||0)+1;
 host.append(node("p",Object.entries(counts).sort((a,b)=>b[0].localeCompare(a[0])).map(([date,n])=>date+" · "+n).join(" / ")+" · "+rows.filter(r=>r.status==="STALE").length+" stale · "+rows.filter(r=>r.status==="UNAVAILABLE").length+" unavailable"));
 const search=node("input");search.type="search";search.placeholder="Search independent closes";search.setAttribute("aria-label","Search independent closes");const results=node("div");d.append(search,results);
 function render(){results.replaceChildren();const q=String(search.value||"").trim().toUpperCase();for(const r of rows.filter(r=>r.ticker.includes(q))){const line=node("p",r.ticker+" · "+(r.price===null?"Unavailable":fmt(r.price,r.currency)+" · "+r.session+" · "+r.status+" · 1/3/5D "+r.moves.map(v=>finite(v)?(v>0?"+":"")+v.toFixed(2)+"%":"—").join(" / ")));if(r.source)source(line,r.source);results.append(line);}}
 search.addEventListener("input",render);d.addEventListener("toggle",()=>{if(d.open&&!results.childNodes.length)render()});host.append(d);
}
export async function loadIndependentTape(fetcher=fetch){
 try{const r=await fetcher("./market-prices.json",{cache:"no-store",signal:AbortSignal.timeout(10000)});return r.ok?await r.json():null}catch{return null}
}

export async function initOpenTradeBrief(host,loader=()=>loadBluebellyStockCoverage((url,opts)=>fetch(url,{...opts,signal:AbortSignal.timeout(OPEN_FEED_TIMEOUT_MS)})),independentLoader=loadIndependentTape){
 host.replaceChildren();const independent=node("div"),shared=node("div");host.append(independent,shared);
 independent.append(node("p","Reading scheduled independent price tape…"));
 const status=node("p","Reading Bluebelly D/W/M observations. A cold market cache can take longer.");status.setAttribute("role","status");shared.append(status);
 const independentWork=Promise.resolve().then(()=>independentLoader()).then(p=>mountIndependentTape(independent,p),()=>mountIndependentTape(independent,null));
 let p=null;try{p=await loader()}catch{}
 shared.replaceChildren();
 if(!p){shared.append(node("p","Bluebelly EMA feed unavailable or failed validation. Independent dated closes remain separate; no inferred EMA signals."));const retry=node("button","Retry Bluebelly data");retry.type="button";retry.addEventListener("click",()=>{retry.disabled=true;void initOpenTradeBrief(host,loader,independentLoader);},{once:true});shared.append(retry);await independentWork;return;}
 const us=p.rows.filter(r=>r.region==="US"),latest=us.filter(r=>r.sessionFreshness==="LATEST_COMPLETED_US_SESSION").length,behind=us.filter(r=>r.sessionFreshness==="BEHIND_US_SESSION").length;
 shared.append(node("p","Bluebelly US freshness: "+latest+"/"+us.length+" latest completed session · "+behind+" behind · "+(us.length-latest-behind)+" unavailable or unverified. Dated coverage is not current-session coverage."));
 mountCurrentConditions(shared,p.rows);
 const optional=node("details");optional.append(node("summary","Optional analyst-style technical interpretation"));mountTradeBrief(optional,p.rows);shared.append(optional);await independentWork;
}
