// Power Stack editorial terminal — generic renderer, no private data in source.
import {loadBluebellyStockCoverage} from "./owner-bluebelly-stocks.mjs?v=20261127-ema1";
const finite=Number.isFinite, list=x=>Array.isArray(x)?x:[], txt=x=>typeof x==="string"?x.trim():"";
const fmt=x=>finite(x)?x.toLocaleString("en-GB",{maximumFractionDigits:3,minimumFractionDigits:Math.abs(x)<10?3:2}):"—";
const pct=x=>finite(x)?(x>0?"+":"")+x.toFixed(2)+"%":"—";
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined&&text!==null)n.textContent=String(text);return n};
const add=(parent,tag,text,cls)=>{const n=node(tag,text,cls);parent.append(n);return n};
const cleanUrl=x=>{try{const u=new URL(x);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null}catch{return null}};
const labels={buy:"BUY",add:"ADD",hold:"HOLD / NO ADD",wait:"WAIT FOR ENTRY",event:"WAIT FOR EVENT",reduce:"REDUCE",exit:"EXIT",research:"RESEARCH",unreviewed:"UNREVIEWED"};
const regions=["US","EU","ASIA"];
const property=new Set(["MAA","CPT","O","ESS","INVH","EXR","PLD","TOL","PHM","GRBK"]);
function loadStyle(){if(document.querySelector('link[data-ps-editorial]'))return;const l=node("link");l.rel="stylesheet";l.href="./editorial-terminal.css?v=20261202-simple1";l.dataset.psEditorial="1";document.head.append(l);}
function bandPosition(price,b){return !finite(price)||!b?"unavailable":price<b.lower?"below":price>b.upper?"above":"inside"}
function validBand(b){return b&&["D","W","M"].includes(b.frame)&&[20,50,100,200].includes(b.period)&&[b.lower,b.ema,b.upper].every(finite)&&b.lower>0&&b.lower<=b.ema&&b.ema<=b.upper&&b.lower<b.upper;}
function levelSet(r,q,m){
 if(property.has(r.ticker)||String(r.theme).toUpperCase()==="REAL_ESTATE"||String(r.sector).toLowerCase()==="real estate")return [];
 const source=list(list(m?.observedLevels).length?m.observedLevels:m?.levels).filter(b=>validBand(b)&&m.asOf===q.asOf&&m.currency===q.currency&&finite(m.price)&&finite(q.price)&&Math.abs(m.price-q.price)<=Math.max(0.00001,Math.abs(q.price)*0.00001)&&(b.frame==="M"?b.asOf<=q.asOf:b.asOf===q.asOf));
 if(source.length)return source.map(b=>({...b,anchorDay:b.asOf,position:bandPosition(q.price,b)}));
 const s=r.emaScan||q.emaScan;
 if(s?.asOf!==q.asOf||s?.method!=="FIRST_CLOSE_EMA_ROLLING_CLOSE_POPULATION_SD")return [];
 return list(s.observations).filter(b=>validBand(b)&&b.warmup==="READY"&&b.asOf===q.asOf&&b.multiplier===({20:1,50:1,100:.5,200:.25})[b.period]).map(b=>({...b,anchorDay:b.anchorDay||b.asOf,position:bandPosition(q.price,b)}));
}
// Conditional analyst interpretations; never infer an action from EMA strength alone.
export function actionFor(r,m,q){
 const a=txt(r.action).toUpperCase(),stance=txt(m?.stance).toUpperCase(),view=txt(m?.analystInterpretation),why=txt(r.why),ceiling=r.entryCheck?.currency===q.currency?r.entryCheck?.ceiling:m?.valuationCeiling;
 const explicit={"BUY":"buy","ADD":"add","HOLD":"hold","HOLD / NO ADD":"hold","HOLD, DO NOT ADD":"hold","REDUCE":"reduce","EXIT":"exit","WAIT FOR ENTRY":"wait","WAIT FOR EVENT":"event"};
 if(r.evidenceStatus==="VERIFIED"&&["why","business","valuation","downside","catalyst","invalidation","portfolioFit"].every(k=>txt(r[k]))&&list(r.evidence).some(e=>txt(e.claim)&&Number.isFinite(Date.parse(e.asOf))&&cleanUrl(e.url))&&list(r.scenarios).length&&list(r.hedges).length&&explicit[a])return {key:explicit[a],reason:why||view||"Recorded research decision"};
 if(!m&&!a&&!why)return {key:"unreviewed",reason:"No reviewed investment stance"};
 if(/(?:NO PRE[- ]EARNINGS ADD|WAIT.*EARNINGS|WAIT FOR EVENT|EARNINGS WATCH)/i.test([stance,view,why].join(" ")))return {key:"event",reason:txt(r.catalyst)||why||view};
 if(/^(HOLD|NO ADD)/.test(stance)&&!/CONDITIONAL ACCUMULATION/.test(stance))return {key:"hold",reason:"If held; "+(view||why||"prior hold stance")};
 if(/HIGH[- ]RISK|RESEARCH ONLY/i.test([stance,why,view].join(" ")))return {key:"research",reason:why||view||"Higher-risk research"};
 if(finite(ceiling)&&finite(q.price)&&q.price>ceiling)return {key:"wait",reason:"Above research ceiling "+q.currency+" "+fmt(ceiling)};
 if(/CONDITIONAL ACCUMULATION|WAIT FOR ENTRY|PRICE WATCH|PULLBACK/i.test(stance+" "+view))return {key:"wait",reason:view||why||"Conditional research; no buy approval"};
 return {key:"research",reason:why||view||"Underwriting incomplete"};
}
function rowsFor(p){
 const m=p.watchlistReview?.monitoringInstructions?.rows||{}, map=new Map();
 for(const r of [...list(p.universe),...list(p.opportunities)]){const t=txt(r.ticker||r.id);if(t)map.set(t,{...map.get(t),...r,ticker:t});}
 const pinned=new Map(list(p.decisionWatch).map((r,i)=>[r.ticker,i]));
 return [...map.values()].map(r=>{const q=r.marketObservation||{},o=m[r.ticker];const price=q.status==="SOURCE_DATED"&&finite(q.price)?q.price:null;const bands=finite(price)?levelSet(r,q,o):[];return {r,q,price,bands,action:actionFor(r,o,q),monitor:o}}).sort((a,b)=>(pinned.get(a.r.ticker)??999)-(pinned.get(b.r.ticker)??999)||(finite(a.r.rank)?a.r.rank:1e9)-(finite(b.r.rank)?b.r.rank:1e9)||a.r.ticker.localeCompare(b.r.ticker));
}
function publicRows(data){return list(data?.rows).map(q=>({r:{ticker:q.ticker,name:q.company,theme:q.theme,region:q.region},q,price:q.status==="SOURCE_DATED"?q.price:null,bands:levelSet(q,q,null),action:{key:"unreviewed",reason:"Public market data only"}}));}
function tag(a){return node("span",labels[a.key]||"UNREVIEWED","pse-action "+a.key)}
function reason(a){let s=txt(a.reason);return s.length>105?s.slice(0,102)+"…":s}
function panel(root,title,sub){const n=add(root,"section",undefined,"pse-panel");const h=add(n,"div",undefined,"pse-panelhead");add(h,"h2",title);add(h,"span",sub);return n}
function bandCell(td,row,frame){const b=row.bands.find(b=>b.frame===frame&&b.period===20);
 if(!b){add(td,"span","Unavailable","pse-state unavailable");return}
 const state=bandPosition(row.price,b);add(td,"span",state,"pse-state "+state);
 const track=add(td,"div",undefined,"pse-band");track.setAttribute("aria-label",state+" the 20 EMA band");add(track,"span",undefined,"pse-range");add(track,"span",undefined,"pse-mid");const dot=add(track,"span",undefined,"pse-dot");dot.style.left=Math.max(3,Math.min(97,20+60*(row.price-b.lower)/(b.upper-b.lower)))+"%";
 add(td,"small",fmt(b.lower)+"–"+fmt(b.upper),"pse-level");if(b.anchorDay)add(td,"small",b.anchorDay,"pse-anchor");
}
function table(root,heads,cls="pse-matrix"){const scroll=add(root,"div",undefined,"pse-scroll");const t=add(scroll,"table",undefined,cls);const tr=add(add(t,"thead"),"tr");for(const h of heads){const c=add(tr,"th",h);c.scope="col";}return add(t,"tbody")}
function showDetails(host,row){host.replaceChildren();const {r,q,bands,action,monitor}=row;const grid=add(host,"div",undefined,"pse-detailgrid");const first=add(grid,"div"),second=add(grid,"div");add(first,"h3","EMA levels · 20 / 50 / 100 / 200");const b=table(first,["Band","Anchor","Position","Lower","EMA","Upper","Last exit"],"pse-detailtable");for(const v of bands){const tr=add(b,"tr");for(const x of [v.frame+v.period,v.anchorDay||v.asOf,bandPosition(row.price,v),fmt(v.lower),fmt(v.ema),fmt(v.upper),v.lastExit?.direction||"—"])add(tr,"td",x)}if(!bands.length)add(first,"p","No validated matching history; no inferred signal.");add(second,"h3","Investment reasoning");second.append(tag(action));for(const [k,v] of [["Action rationale",action.reason],["Business",r.business],["Why",r.originalWhy||r.why],["Valuation",r.valuation],["Downside",r.downside],["Upside",r.upside],["Catalyst",r.catalyst],["Invalidation",r.invalidation],["Analyst view",monitor?.analystInterpretation],["Prior technical detail",r.technicalDetail||r.technical]]){if(!txt(v))continue;const p=add(second,"p");add(p,"strong",k+" · ");p.append(document.createTextNode(v));}
 for(const e of list(r.evidence)){const u=cleanUrl(e.url);if(!u)continue;const p=add(second,"p",undefined,"pse-caption");const a=add(p,"a",txt(e.claim)||"Original evidence");a.href=u;a.rel="noopener noreferrer";a.target="_blank";p.append(document.createTextNode(" · "+(e.asOf||"Undated")));}
 const u=cleanUrl(q.sourceUrl);if(u){const a=add(first,"a","Original price source ↗");a.href=u;a.rel="noopener noreferrer";a.target="_blank";}
}
function nextRef(row){const {r,q,price,bands,monitor}=row,refs=bands.flatMap(b=>[["lower",b.lower],["EMA",b.ema],["upper",b.upper]].map(([label,v])=>({v,label:b.frame+b.period+" "+label})));const lo=refs.filter(b=>b.v<=price).sort((a,b)=>b.v-a.v)[0],hi=refs.filter(b=>b.v>price).sort((a,b)=>a.v-b.v)[0];const ce=r.entryCheck?.currency===q.currency?r.entryCheck?.ceiling:monitor?.valuationCeiling;return {lo,hi,ce}}
function stockPanel(root,rows,title,limit){
 const n=panel(root,title,"20 EMA ±1 SD · D / W / M");const tools=add(n,"div",undefined,"pse-toolbar");const sel=add(tools,"select");sel.setAttribute("aria-label","Filter action");for(const [v,l] of [["all","All actions"],...Object.entries(labels)]){const o=add(sel,"option",l);o.value=v}const filter=add(tools,"select");filter.setAttribute("aria-label","Technical filter");for(const [v,l] of [["all","All positions"],["near","Near lower band"],["above","Above daily band"],["value","Within valuation reference"]]){const o=add(filter,"option",l);o.value=v}const input=add(tools,"input");input.type="search";input.placeholder="Find ticker or theme";input.setAttribute("aria-label","Search stock universe");const all=add(tools,"button",limit?"Show all":"Show priority");all.type="button";
 let expanded=!limit;const legend=add(n,"div",undefined,"pse-key");for(const k of ["buy","hold","wait","reduce","research","unreviewed"])legend.append(tag({key:k}));add(legend,"small","Conditional research stances, not orders");
 const body=table(n,["Company","Action","Close / 1·3·5D","Daily","Weekly","Monthly*","Next level / context",""]);const status=add(n,"p",undefined,"pse-caption");status.setAttribute("role","status");
 function render(){const search=input.value.toLowerCase().trim();let chosen=rows.filter(x=>[x.r.ticker,x.r.name,x.r.theme,x.r.industry].join(" ").toLowerCase().includes(search)).filter(x=>sel.value==="all"||x.action.key===sel.value).filter(x=>{const b=x.bands.find(b=>b.frame==="D"&&b.period===20);return filter.value==="all"||filter.value==="near"&&b&&Math.abs(x.price/b.lower-1)<=.03||filter.value==="above"&&b&&x.price>b.upper||filter.value==="value"&&finite(nextRef(x).ce)&&finite(x.price)&&x.price<=nextRef(x).ce});const total=chosen.length;if(!expanded&&!search&&sel.value==="all"&&filter.value==="all")chosen=chosen.slice(0,limit);body.replaceChildren();for(const row of chosen){const {r,q,price,action}=row,tr=add(body,"tr"),ticker=add(tr,"td");add(ticker,"strong",r.ticker,"pse-ticker");add(ticker,"small",[r.name||r.ticker,r.industry||r.theme].filter(Boolean).join(" · "),"pse-company");const act=add(tr,"td",undefined,"pse-actioncell");act.append(tag(action));add(act,"small",reason(action),"pse-reason");const close=add(tr,"td");add(close,"strong",finite(price)?q.currency+" "+fmt(price):"Unavailable","pse-price");add(close,"small",q.asOf||"No dated quote","pse-anchor");if(q.sessionFreshness==="BEHIND_US_SESSION")add(close,"small","Behind latest session","pse-stale");const moves=add(close,"div",undefined,"pse-moves");for(const v of [q.changePct,q.change3dPct,q.change5dPct])add(moves,"span",pct(v),v>0?"positive":v<0?"negative":"");for(const f of ["D","W","M"])bandCell(add(tr,"td"),row,f);const near=add(tr,"td",undefined,"pse-next"),{lo,hi,ce}=nextRef(row);if(lo)add(near,"div","Below: "+lo.label+" "+fmt(lo.v));if(hi)add(near,"div","Above: "+hi.label+" "+fmt(hi.v));if(finite(ce))add(near,"small","Ref. ceiling "+fmt(ce));if(!lo&&!hi&&!finite(ce))add(near,"small","No verified level");const b=add(add(tr,"td"),"button","Details +","pse-view");b.type="button";b.setAttribute("aria-expanded","false");const detail=add(body,"tr",undefined,"pse-detail");detail.hidden=true;const td=add(detail,"td");td.colSpan=8;b.addEventListener("click",()=>{detail.hidden=!detail.hidden;b.textContent=detail.hidden?"Details +":"Details −";b.setAttribute("aria-expanded",String(!detail.hidden));if(!detail.hidden)showDetails(td,row)});}
 status.textContent=chosen.length+" of "+total+" matching · *Monthly uses latest dated price against last completed anchor. Missing history is not neutral.";all.textContent=expanded?"Show priority":"Show all";all.hidden=!limit;
 }
 input.addEventListener("input",render);sel.addEventListener("change",render);filter.addEventListener("change",render);all.addEventListener("click",()=>{expanded=!expanded;render()});render();return n;
}
function sectorPanel(root,p){const rows=list(p.sectors).map(s=>{const a=[...txt(s.performance).matchAll(/(?:1D|3D|5D)\s+([+-]?\d+(?:\.\d+)?)%/g)].map(m=>Number(m[1]));return {name:s.name,values:a,source:s.evidence}}).filter(x=>x.values.length===3).sort((a,b)=>b.values[2]-a.values[2]);const n=panel(root,"Sector rotation","Ranked by 5D · matched close returns");if(!rows.length){add(n,"p","Comparable sector returns unavailable.");return}const tb=table(n,["Sector","5D strength","1D","3D","5D"],"pse-sector");const max=Math.max(...rows.map(x=>Math.abs(x.values[2])),.01);for(const x of rows){const tr=add(tb,"tr");add(tr,"td",x.name);const track=add(add(tr,"td"),"div",undefined,"pse-sectortrack");const bar=add(track,"span",undefined,x.values[2]<0?"negative":"positive");bar.style.width=Math.abs(x.values[2])/max*100+"%";for(const v of x.values)add(tr,"td",pct(v),v>0?"positive":v<0?"negative":"")}add(n,"p",p.rotation?.why||"Price returns, not flows.","pse-caption");}
function hero(root,p){const hero=add(root,"div",undefined,"pse-hero");hero.dataset.section="01";const v=add(hero,"section",undefined,"pse-verdict");add(v,"small","01 / DEPLOYMENT","pse-eyebrow");add(v,"h2",p.macro?.verdict||"Macro assessment unavailable");add(v,"p",p.macro?.why||"No current verified macro assessment.");add(v,"small",p.macro?.evidenceStatus==="VERIFIED"&&finite(p.macro.score)?p.macro.score+"/10 · verified":"Current macro score unverified · no automatic buys","pse-caption");const metrics=add(hero,"div",undefined,"pse-metrics");const benchmarks=p.watchlistReview?.monitoringInstructions?.benchmarks||{};for(const [t,period] of [["SMH","d1"],["RSP","d5"],["IWM","d5"],["QQQ","d5"]]){const v=benchmarks[t]?.returns?.[period];const a=add(metrics,"div");add(a,"small",t+" · "+period.replace("d","")+"D");add(a,"strong",pct(v),v>0?"positive":v<0?"negative":"");}}
const titles={index:"The investment desk",ideas:"Investment watchlist",sectors:"Sector rotation",portfolio:"Portfolio & allocation",research:"Research & evidence",decisions:"Decision records",archive:"Research archive"};
function mast(root,page,p){const h=add(root,"header",undefined,"pse-mast");const d=add(h,"div");add(d,"div","POWER STACK / INVESTMENT INTELLIGENCE","pse-eyebrow");add(d,"h1",titles[page]||"Investment desk");add(d,"p","What matters now. What to watch next.","pse-caption");const m=p.marketCoverage||{};const data=add(h,"div",undefined,"pse-dates");add(data,"strong",Object.keys(m.sessionDates||{}).filter(k=>k!=="unavailable").sort().reverse().join(" · ")||"Dated market observations");add(data,"small",finite(m.sourceDated)?m.sourceDated+" / "+m.tracked+" dated observations":"Source dates shown per row");add(data,"small",p.asOf?"Edition "+String(p.asOf).slice(0,16).replace("T"," "):"Public market data");}
function regimePanel(root,p,page){
 const r=p.regimeAssessment;if(!r||!Array.isArray(r.lenses)||!r.lenses.length)return;
 const n=panel(root,"Regime assessment","Provisional research · "+(r.sourceDate||"Undated"));
 add(n,"p",txt(r.basis)||"Research interpretation, not a confirmed signal.","pse-caption");
 const rows=table(n,["Driver","Assessment"],"pse-sector");
 for(const v of r.lenses){const tr=add(rows,"tr");add(tr,"td",v.name);const cell=add(tr,"td");const state=txt(v.state);const k=/deteriorat|pressure/i.test(state)?"risk":/scarcity|opportunity/i.test(state)?"opportunity":"watch";const label=add(cell,"strong",state);label.style.color=k==="risk"?"#a14c45":k==="opportunity"?"#286447":"#80531b";}
 const d=add(n,"details",undefined,"pse-archive");add(d,"summary","Research priorities and evidence limits");
 const priorities=table(d,["Research universe","Priority"],"pse-sector");for(const [name,why] of Object.entries(r.priorities||{})){const tr=add(priorities,"tr");add(tr,"td",name);add(tr,"td",why);}
 for(const c of list(r.caveats))add(d,"p",c,"pse-caption");
 add(d,"p","Market session "+(r.marketSession||"unknown")+" · Discretionary score "+(finite(r.discretionaryScore)?r.discretionaryScore+"/10":"unavailable")+" · Validated score "+(finite(r.validatedScore)?r.validatedScore+"/10":"unscored")+".","pse-caption");
 const u=cleanUrl(r.sourceUrl);if(u){const a=add(d,"a","Private research plan ↗");a.href=u;a.target="_blank";a.rel="noopener noreferrer";}
}

/** Owner-supplied chart notes. Never treat a manual mark as a verified close. */
function manualChartPanel(root,p){
 const cards=list(p.manualChartWatch).filter(x=>x&&txt(x.ticker)&&txt(x.asOf)&&x.status==="RESEARCH_ONLY");
 if(!cards.length)return;
 const n=panel(root,"Accumulation & recovery watch","MANUAL RESEARCH / WEEKLY CHARTS");
 n.classList.add("pse-chart-watch");n.id="ps-accumulation-watch";
 add(n,"p","Chart references and conditional theses, not live quotes or buy orders. Unfinished weekly candles; check completed closes and fundamental evidence before sizing.","pse-chart-intro");
 const grid=add(n,"div",undefined,"pse-chart-grid");
 for(const x of cards){
  const card=add(grid,"article",undefined,"pse-chart-card");
  card.dataset.tone=["candidate","speculative","conditional","watch"].includes(x.tone)?x.tone:"watch";
  const head=add(card,"div",undefined,"pse-chart-cardhead");
  const identity=add(head,"div");add(identity,"h3",x.ticker);add(identity,"p",txt(x.name),"pse-chart-name");
  add(head,"span",txt(x.stance),"pse-chart-stance");
  if(finite(x.reference)){
   const ref=add(card,"div",undefined,"pse-chart-reference");add(ref,"small",txt(x.referenceLabel)||"Chart reference");
   add(ref,"strong","$"+fmt(x.reference));add(ref,"small","Not a verified closing quote");
  }
  const levels=add(card,"dl",undefined,"pse-chart-levels");
  for(const [label,key] of [["Support","support"],["Confirmation / EMA","confirm"],["Further reference","upside"]]){
   const nums=list(x[key]).filter(v=>finite(v)&&v>0);if(!nums.length)continue;
   add(levels,"dt",label);const dd=add(levels,"dd");for(const v of nums)add(dd,"span","$"+fmt(v),"pse-chart-level");
  }
  add(card,"p",txt(x.why),"pse-chart-thesis");
  const check=add(card,"div",undefined,"pse-chart-check");add(check,"strong","What confirms");add(check,"p",txt(x.trigger));
  const risk=add(card,"details",undefined,"pse-chart-risk");add(risk,"summary","Risk / invalidation");add(risk,"p",txt(x.risk));
  add(card,"footer",x.asOf+" · "+(txt(x.source)||"Manual chart"),"pse-chart-source");
 }
}


/** Compact owner decision watch. Conditional analyst research; not broker instructions. */
function decisionWatchPanel(root,p){
 const rows=list(p.decisionWatch).filter(x=>x&&txt(x.ticker)&&["BUY","SELL","CONSIDER"].includes(x.group));
 if(!rows.length)return false;
 const n=panel(root,"What to buy / sell / consider","DATED RESEARCH · "+(rows[0].asOf||"Date unavailable"));
 n.id="ps-decision-watch";n.classList.add("pse-simple-watch");
 const grid=add(n,"div",undefined,"pse-simple-grid");
 for(const [key,title,empty] of [["BUY","BUY","No conditional buy candidates recorded."],["SELL","SELL","No sell candidates recorded."],["CONSIDER","CONSIDER","No other watch candidates recorded."]]){
  const col=add(grid,"section",undefined,"pse-simple-col");col.dataset.group=key;
  add(col,"h3",title);const subset=rows.filter(r=>r.group===key);
  if(!subset.length){add(col,"p",empty,"pse-caption");continue;}
  for(const row of subset){
   const item=add(col,"article",undefined,"pse-simple-item");
   add(item,"h4",row.ticker);add(item,"p",txt(row.condition),"pse-simple-condition");
   add(item,"p",txt(row.summary),"pse-simple-summary");
  }
 }
 add(n,"p","Conditional views, not executed trades. Sell only if held and the stated setup confirms. Chart marks are not verified live quotes.","pse-caption");
 return true;
}

export function mountEditorial(page,main,p,legacy,options={}){
 if(!p||main.querySelector("#ps-investment-intelligence"))return;
 loadStyle();const root=node("section",undefined,"pse-terminal");root.id="ps-investment-intelligence";mast(root,page,p);const rows=rowsFor(p);
 if(page==="index"){if(decisionWatchPanel(root,p)){const watch=add(root,"details",undefined,"pse-archive pse-simple-drawer");add(watch,"summary","Full watchlist & EMA levels");stockPanel(watch,rows,"All tracked names",0);const charts=add(root,"details",undefined,"pse-archive pse-simple-drawer");add(charts,"summary","Chart levels, thesis & invalidation");manualChartPanel(charts,p);const market=add(root,"details",undefined,"pse-archive pse-simple-drawer");add(market,"summary","Macro, regime & sector rotation");hero(market,p);regimePanel(market,p,page);sectorPanel(market,p);}else{hero(root,p);manualChartPanel(root,p);regimePanel(root,p,page);sectorPanel(root,p);stockPanel(root,rows,"Priority watchlist",8);}}
 else if(page==="sectors"){manualChartPanel(root,p);sectorPanel(root,p);regimePanel(root,p,page);stockPanel(root,rows,"Stock opportunities by sector",10);}
 else if(page==="portfolio"){add(root,"p","Research universe, not live broker holdings. Protected holdings and ledger are preserved below.","pse-caption");stockPanel(root,rows,"Holdings research & comparison",8);}
 else if(page==="archive"){hero(root,p);}
 else {if(["research","decisions","ideas"].includes(page)){decisionWatchPanel(root,p);manualChartPanel(root,p);regimePanel(root,p,page);}stockPanel(root,rows,page==="decisions"?"Conditional investment actions":"Investment watchlist",page==="ideas"?12:8);}
 const d=add(root,"details",undefined,"pse-archive");add(d,"summary","Full research, divergences, valuation scenarios and previous interface");let rendered=false;d.addEventListener("toggle",()=>{if(!d.open||rendered)return;rendered=true;const slot=add(d,"div");try{legacy(page,slot,p,options);const old=slot.querySelector("#ps-investment-intelligence");if(old)old.id="ps-editorial-legacy";}catch(e){add(slot,"p","Detailed research could not be loaded; original protected records remain available.");console.error(e);}});
 for(const old of main.querySelectorAll("#ps-pareto-quick,#ps-pareto-format-20261130"))old.remove();
 main.prepend(root);return root;
}
export async function mountPublicEditorial(host){loadStyle();const root=node("section",undefined,"pse-terminal pse-public");mast(root,"index",{});const n=add(root,"p","Loading public Bluebelly observations…","pse-caption");host.replaceChildren(root);const data=await loadBluebellyStockCoverage();if(!data){n.textContent="Public feed unavailable. No current price or EMA position inferred.";return;}n.textContent="Public feed · dates and freshness shown per instrument. Investment actions are private; unlock protected records or use your saved local edition.";const dated=data.rows.filter(q=>q.status==="SOURCE_DATED"),sessions={};for(const q of dated)sessions[q.asOf]=(sessions[q.asOf]||0)+1;root.firstElementChild.remove();const h=node("div");mast(h,"index",{marketCoverage:{...data.coverage,sessionDates:sessions}});root.prepend(h.firstElementChild);stockPanel(root,publicRows(data),"Market watchlist",12);}
