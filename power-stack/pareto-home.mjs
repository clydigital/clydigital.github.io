import {loadParetoMarket} from "./pareto-market.mjs";
// Minimal default homepage. Private decisions are read only after Auth + owner RLS.
// No automatic orders, no legacy dashboard mounting, no private data embedded.
export const CACHE="ps-pareto-snapshot/1";
const OLD="ps-local-research-edition/1";
const list=x=>Array.isArray(x)?x:[];
const text=x=>typeof x==="string"?x.trim():"";
const finite=Number.isFinite;
const validTicker=t=>/^[A-Z0-9][A-Z0-9.:-]{0,19}$/.test(t);
const validDate=d=>typeof d==="string"&&Number.isFinite(Date.parse(d));
const clean=(x,limit=1800)=>text(x).slice(0,limit);
const levels=x=>list(x).filter(v=>finite(v)&&v>0).slice(0,12);
const fmt=x=>finite(x)?x.toLocaleString("en-US",{maximumFractionDigits:3}):"—";
const localDate=x=>validDate(x)?new Date(x).toLocaleString("en-GB",{timeZone:"Asia/Kuala_Lumpur",day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false})+" MYT":"Date unavailable";
export function stochBarColor(value){return !finite(value)?"#e2e6e1":value>=80?"#f4c7c9":value<=20?"#c6e8ce":"#e2e6e1";}
export function threeDayHistory(quote,points){
 if(!quote||!finite(quote.price)||!quote.asOf)return null;
 const map=new Map();for(const x of list(points))if(x&&x.currency===quote.currency&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&validDate(x.date)&&x.date<=quote.asOf&&finite(x.close)&&x.close>0)map.set(x.date,x.close);
 map.set(quote.asOf,quote.price);
 const a=[...map].sort((x,y)=>x[0].localeCompare(y[0])).slice(-4).map(([date,close])=>({date,close,currency:quote.currency}));
 // Do not present a multi-week gap as three sessions. Weekend gaps are allowed.
 if(a.length!==4||Date.parse(a[3].date)-Date.parse(a[0].date)>7*86400000||a.slice(1).some((x,i)=>Date.parse(x.date)-Date.parse(a[i].date)>4*86400000))return null;
 const expected=quote.change3dPct,change=100*(a[3].close/a[0].close-1);
 if(finite(expected)&&Math.abs(change-expected)>0.1)return null;
 return {points:a,change,low:Math.min(...a.map(x=>x.close)),high:Math.max(...a.map(x=>x.close))};
}
export function projectEdition(p,tracker=[],snapshot=null,tape=null,observations=[],pareto=null){
 if(!p||p.contract!=="ps-investment-intelligence/1"||!validDate(p.asOf))return null;
 const decisions=list(p.decisionWatch).filter(x=>x&&validTicker(x.ticker)&&["BUY","SELL","CONSIDER"].includes(x.group)).map(x=>({ticker:x.ticker,group:x.group,condition:clean(x.condition,220),summary:clean(x.summary,600),watch:clean(x.watch,200),asOf:clean(x.asOf,50)}));
 const charts=list(p.manualChartWatch).filter(x=>x&&validTicker(x.ticker)&&x.status==="RESEARCH_ONLY").map(x=>({ticker:x.ticker,name:clean(x.name,160),stance:clean(x.stance,180),reference:finite(x.reference)?x.reference:null,referenceLabel:clean(x.referenceLabel,120),currency:clean(x.currency,8)||"USD",momentum:finite(x.momentum)&&x.momentum>=0&&x.momentum<=100?x.momentum:null,momentumFrame:clean(x.momentumFrame,12),support:levels(x.support),confirm:levels(x.confirm),upside:levels(x.upside),why:clean(x.why),trigger:clean(x.trigger),risk:clean(x.risk),asOf:clean(x.asOf,50),source:clean(x.source,180),status:"RESEARCH_ONLY"}));
 const oscByTicker=new Map();
 function accept(o){if(!o||!validTicker(o.ticker)||!finite(o.value)||o.value<0||o.value>100||!validDate(o.asOf)||o.frame!=="1D")return;
  const old=oscByTicker.get(o.ticker);if(!old||Date.parse(o.asOf)>=Date.parse(old.asOf))oscByTicker.set(o.ticker,{ticker:o.ticker,value:o.value,asOf:clean(o.asOf,50),frame:"1D",source:clean(o.source,200)});}
 for(const x of list(tape?.rows)){const t=x.technicals;if(x.status==="CLOSED"&&x.sessionDate===t?.asOf&&t.stochRsiDMethod==="14,14,3,3 SMA D")accept({ticker:x.ticker,value:t.stochRsiD,asOf:t.asOf,frame:"1D",source:x.sourceName||"Scheduled daily price feed"});}
 for(const x of [...list(p.stochRsiReview?.rows),...list(p.oscillators)])accept(x);
 const byTicker=new Map();
 // Stored minimal snapshots use the same shape as projected current editions.
 for(const x of [...list(snapshot?.watchlist),...list(p.universe),...list(p.opportunities),...list(p.watchlist),...list(tracker)]){
  if(!x||!validTicker(x.ticker))continue;
  const prev=byTicker.get(x.ticker)||{ticker:x.ticker};
  const q=x.marketObservation||x.quote||{};
  const quote=q.status==="SOURCE_DATED"&&finite(q.price)&&q.price>0&&validDate(q.asOf)&&(!prev.quote||Date.parse(q.asOf)>=Date.parse(prev.quote.asOf))?{status:"SOURCE_DATED",price:q.price,currency:clean(q.currency,8),asOf:q.asOf,source:clean(q.source,180),changePct:finite(q.changePct)?q.changePct:null,change3dPct:finite(q.change3dPct)?q.change3dPct:null,change5dPct:finite(q.change5dPct)?q.change5dPct:null}:prev.quote;
  byTicker.set(x.ticker,{ticker:x.ticker,name:clean(x.name,150)||prev.name||x.ticker,theme:clean(x.theme,100)||prev.theme||"",sector:clean(x.researchSector||x.sector,100)||prev.sector||"",industry:clean(x.industry,100)||prev.industry||"",region:clean(x.region||x.market,60)||prev.region||"",action:clean(x.action,180)||prev.action||"",why:clean(x.why||x.thesis,700)||prev.why||"",entry:clean(x.entry,600)||prev.entry||"",valuation:clean(x.valuation,700)||prev.valuation||"",risk:clean(x.invalidation||x.risk,500)||prev.risk||"",researchDate:clean(x.asOf||x.researchDate,50)||prev.researchDate||"",quote});
 }
 for(const x of charts){const prev=byTicker.get(x.ticker)||{ticker:x.ticker};byTicker.set(x.ticker,{...prev,name:x.name||prev.name||x.ticker});}
 for(const d of decisions)if(!byTicker.has(d.ticker))byTicker.set(d.ticker,{ticker:d.ticker,name:d.ticker});
 // Apply price observations only to instruments already in this private research universe.
 // Preserve analytical/chart dates. Never substitute proxy instruments or provisional quotes.
 function applyQuote(t,q){
  const prev=byTicker.get(t);if(!prev||!q||q.status!=="SOURCE_DATED"||!finite(q.price)||q.price<=0||!/^\d{4}-\d{2}-\d{2}$/.test(q.asOf)||!validDate(q.asOf)||Date.parse(q.asOf)>Date.now()+86400000||!["USD","MYR","HKD","KRW","CNY","EUR","DKK","TWD","GBP","JPY","SGD","CAD","AUD","CHF","INR"].includes(q.currency))return;
  const old=prev.quote;if(old&&Date.parse(old.asOf)>Date.parse(q.asOf)||old?.currency&&old.currency!==q.currency)return;
  const same=old&&old.asOf===q.asOf&&old.price===q.price;
  byTicker.set(t,{...prev,quote:{status:"SOURCE_DATED",price:q.price,currency:q.currency,asOf:q.asOf,source:clean(q.source,180),changePct:finite(q.changePct)?q.changePct:same?old.changePct??null:null,change3dPct:finite(q.change3dPct)?q.change3dPct:same?old.change3dPct??null:null,change5dPct:finite(q.change5dPct)?q.change5dPct:same?old.change5dPct??null:null}});
 }
 for(const x of list(p.latestQuoteReview?.rows)){const q=x?.regular;if(q?.status==="SOURCE_DATED")applyQuote(x.ticker,{...q,currency:x.currency});}
 for(const x of list(tape?.rows))if(x?.status==="CLOSED")applyQuote(x.ticker,{status:"SOURCE_DATED",price:x.close,currency:x.currency,asOf:x.sessionDate,source:x.sourceName,changePct:x.changePct,change3dPct:x.change3dPct,change5dPct:x.change5dPct});
 for(const x of list(observations))if(x?.timestamp_basis==="source_observation")applyQuote(x.ticker,{status:"SOURCE_DATED",price:Number(x.price),currency:x.currency,asOf:x.observed_on,source:x.source_name});
 const canonical=new Set();for(const r of list(pareto?.rows)){const prev=byTicker.get(r.ticker);if(!prev||prev.quote?.currency&&prev.quote.currency!==r.currency||prev.quote?.asOf>r.sessionDate)continue;applyQuote(r.ticker,{status:"SOURCE_DATED",price:r.close,currency:r.currency,asOf:r.sessionDate,source:r.sourceName,changePct:r.changePct,change3dPct:r.change3dPct,change5dPct:r.change5dPct});canonical.add(r.ticker);}
 const technicalByTicker=new Map();
 // Saved browser copies keep their original date and provenance; newer authorized readings supersede them.
 for(const r of [...list(p.dailyTechnical),...list(pareto?.technicalRows)]){
  if(!byTicker.has(r.ticker)||!validDate(r.asOf)||!["NATIVE_HISTORY","PROVISIONAL_CLOSE_BRIDGE"].includes(r.dailyBasis)||!finite(r.dailyPrice)||r.dailyPrice<=0)continue;
  const bands=list(r.dailyLevels).filter(b=>b.frame==="D"&&[20,50].includes(b.period)&&b.asOf===r.asOf&&b.anchorDay===r.asOf&&["READY","SHORT_WARMUP"].includes(b.warmup)&&Number.isSafeInteger(b.sampleCount)&&b.sampleCount>=b.period&&(b.warmup!=="READY"||b.sampleCount>=5*b.period)&&[b.lower,b.ema,b.upper].every(v=>finite(v)&&v>0)&&b.lower<=b.ema&&b.ema<=b.upper);
  if(!bands.length||new Set(bands.map(b=>b.period)).size!==bands.length)continue;
  const old=technicalByTicker.get(r.ticker);
  if(old&&Date.parse(old.asOf)>Date.parse(r.asOf))continue;
  technicalByTicker.set(r.ticker,{ticker:r.ticker,asOf:r.asOf,dailyBasis:r.dailyBasis,dailyPrice:r.dailyPrice,dailyLevels:bands.map(b=>({frame:"D",period:b.period,asOf:r.asOf,anchorDay:r.asOf,ema:b.ema,lower:b.lower,upper:b.upper,warmup:b.warmup,sampleCount:b.sampleCount})),dailySource:r.dailyBasis==="NATIVE_HISTORY"?"Native daily history":"Provisional close bridge · adjustment parity unverified"});
 }
 for(const r of list(pareto?.technicalRows)){if(byTicker.has(r.ticker)&&r.oscillator)accept(r.oscillator);}
 const histories=new Map();function push(t,x){if(!byTicker.has(t)||canonical.has(t))return;const a=histories.get(t)||[];a.push(x);histories.set(t,a);}
 for(const x of list(p.watchlist))for(const y of list(x.closeHistory?.points))push(x.ticker,y);
 for(const x of list(tape?.rows))if(x.status==="CLOSED")for(const y of list(x.closeHistory))push(x.ticker,{...y,currency:x.currency});
 for(const x of list(observations))if(x.timestamp_basis==="source_observation")push(x.ticker,{date:x.observed_on,close:Number(x.price),currency:x.currency});
 for(const r of list(pareto?.rows))if(canonical.has(r.ticker))histories.set(r.ticker,list(r.closeHistory).map(x=>({...x,currency:r.currency})));
 for(const [ticker,x] of byTicker)byTicker.set(ticker,{...x,closeHistory:threeDayHistory(x.quote,histories.get(ticker))});
 const priority=new Map(decisions.map((d,i)=>[d.ticker,i]));
 const watchlist=[...byTicker.values()].sort((a,b)=>(priority.get(a.ticker)??999)-(priority.get(b.ticker)??999)||a.ticker.localeCompare(b.ticker));
 const evidence=rows=>list(rows).filter(x=>x&&typeof x==="object").slice(0,40).map(x=>({claim:clean(x.claim,500),asOf:clean(x.asOf,50),side:clean(x.side,140),url:clean(x.url,800)}));
 const research=(rows,keys)=>list(rows).filter(x=>x&&typeof x==="object").slice(0,80).map(x=>({...Object.fromEntries(keys.map(k=>[k,clean(x[k],900)])),evidence:evidence(x.evidence)}));
 return {contract:p.contract,asOf:p.asOf,...(pareto?{paretoMarket:{revision:pareto.revision,session:pareto.session,coverage:pareto.coverage}}:{}),decisionWatch:decisions,manualChartWatch:charts,dailyTechnical:[...technicalByTicker.values()],watchlist,oscillators:[...oscByTicker.values()],sectors:research(p.sectors,["name","performance","drivers","risks"]),divergences:research(p.divergences,["name","why","countercase","resolution"]),scenarios:research(p.scenarios,["name","mechanism","triggers","response","invalidation"]),recommendedPortfolio:{asOf:clean(p.recommendedPortfolio?.asOf,50),note:clean(p.recommendedPortfolio?.note,500),currency:clean(p.recommendedPortfolio?.currency,8),allocations:list(p.recommendedPortfolio?.allocations).filter(x=>x&&typeof x.name==="string"&&finite(x.amount)&&x.amount>=0).slice(0,12).map(x=>({name:clean(x.name,100),ticker:clean(x.ticker,20),amount:x.amount,condition:clean(x.condition,400)}))},...(p.portfolio&&[p.portfolio.brokerStatus,p.portfolio.overlap,p.portfolio.capitalRecycling].some(v=>clean(v))?{portfolio:{brokerStatus:clean(p.portfolio.brokerStatus,600),overlap:clean(p.portfolio.overlap,600),capitalRecycling:clean(p.portfolio.capitalRecycling,600)}}:{}),sourceResearch:{url:clean(p.sourceResearch?.url,800),status:clean(p.sourceResearch?.status,400),latestSweep:{asOf:clean(p.sourceResearch?.latestSweep?.asOf,50),status:clean(p.sourceResearch?.latestSweep?.status,700),url:clean(p.sourceResearch?.latestSweep?.url,800),implications:list(p.sourceResearch?.latestSweep?.implications).map(x=>clean(x,1000)).filter(Boolean).slice(0,12)},rotation:{verdict:clean(p.rotation?.verdict||p.sourceResearch?.rotation?.verdict,220),why:clean(p.rotation?.why||p.sourceResearch?.rotation?.why,800)},monitoringNotes:list(p.watchlistReview?.monitoringInstructions?.decisionRules||p.sourceResearch?.monitoringNotes).filter(x=>typeof x==="string"&&/3 Dec manual review|Monitor RSP\/SPY|Manual stock review/.test(x)).map(x=>clean(x,1200)).slice(-6)},macro:{verdict:clean(p.macro?.verdict,180),why:clean(p.macro?.why,600),sourceAsOf:clean(p.macro?.sourceAsOf||p.watchlistReview?.asOf,60),credit:clean(p.macro?.credit,700),inflation:clean(p.macro?.inflation,700),opportunityCost:clean(p.macro?.opportunityCost,700),evidence:evidence(p.macro?.evidence)}};
}
export function readSnapshot(storage){
 try{for(const k of [CACHE,OLD]){const raw=storage.getItem(k);if(!raw)continue;try{const p=projectEdition(JSON.parse(raw));if(p)return p;}catch{}}}catch{}return null;
}
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined&&value!==null)n.textContent=String(value);return n;};
const add=(host,tag,value,cls)=>{const n=el(tag,value,cls);host.append(n);return n;};
const button=(host,label,fn)=>{const b=add(host,"button",label);b.type="button";b.addEventListener("click",fn);return b;};
const link=(host,label,href)=>{const a=add(host,"a",label);a.href=href;return a;};
export function levelScale(c){
 const refs=[c.reference,...levels(c.support),...levels(c.confirm),...levels(c.upside)].filter(v=>finite(v)&&v>0);
 if(!refs.length)return null;
 const min=Math.min(...refs),max=Math.max(...refs),pad=Math.max((max-min)*.06,min*.012);
 return {low:Math.max(0,min-pad),high:max+pad};
}
const cash=(c,v)=>(c.currency==="MYR"?"RM ":c.currency==="USD"?"$":(c.currency||"")+" ")+fmt(v);
const delta=(r,v)=>finite(r)&&r>0?(v>=r?"+":"")+((v/r-1)*100).toFixed(1)+"%":"";
function svgNode(tag,attrs={}){const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n}
// A compact vertical price ladder; all source levels remain in the expandable detail.
export function closeAnchoredChart(c,q){if(!c)return null;return {...c,reference:q&&q.currency===c.currency&&finite(q.price)&&q.price>0?q.price:null,referenceKind:"close"};}
export function compactLevels(c){
 const r=c.referenceKind==="close"?c.reference:null, supports=levels(c.support).sort((a,b)=>a-b), confirms=levels(c.confirm).sort((a,b)=>a-b), targets=levels(c.upside).sort((a,b)=>a-b);
 const below=supports.filter(v=>!finite(r)||v<r), upper=[...new Set([...confirms,...targets])].filter(v=>!finite(r)||v>r).sort((a,b)=>a-b);
 const picked=[];
 if(below.length) picked.push({value:below.at(-1),type:"support",label:"Support"});
 if(below.length>1&&below[0]!==below.at(-1))picked.push({value:below[0],type:"support",label:"Deeper support"});
 if(finite(r)&&r>0)picked.push({value:r,type:"reference",label:"Latest close"});
 if(upper.length)picked.push({value:upper[0],type:targets.includes(upper[0])?"upside":"confirm",label:targets.includes(upper[0])?"Further level":"Next upper level"});
 const further=upper.at(-1);
 if(upper.length>1&&further!==upper[0])picked.push({value:further,type:targets.includes(further)?"upside":"confirm",label:"Further level"});
 return picked.sort((a,b)=>b.value-a.value);
}
function stochGauge(parent,o){
 const m=add(parent,"div",undefined,"pp-vertical-momentum");
 add(m,"small",(o?.frame||"1D")+" Stoch RSI D");
 if(!finite(o?.value)){add(m,"small","Unavailable");return;}
 const gauge=svgNode("svg",{viewBox:"0 0 46 110",class:"pp-momentum-svg",role:"img","aria-label":"Stochastic RSI D "+fmt(o.value)+" out of 100"});
 gauge.append(svgNode("rect",{x:18,y:5,width:10,height:100,rx:4,fill:stochBarColor(o.value)}));
 const yy=105-o.value;
 gauge.append(svgNode("line",{x1:11,x2:35,y1:yy,y2:yy,stroke:"#202b38","stroke-width":2.5}),svgNode("circle",{cx:23,cy:yy,r:4,fill:"#202b38"}));
 for(const [v,y] of [[80,25],[20,85]]){gauge.append(svgNode("line",{x1:18,x2:28,y1:y,y2:y,stroke:"#8b9690","stroke-width":.65}));const t=svgNode("text",{x:0,y:y+3,"font-size":9,fill:"#657067"});t.textContent=String(v);gauge.append(t);}
 m.append(gauge);add(m,"strong",fmt(o.value));add(m,"small",o.value>=80?"Overbought":o.value<=20?"Oversold":"Neutral");
 if(o.asOf)add(m,"small",o.asOf);
 if(o.source)m.title=o.source;
}
export function chartMap(parent,c,osc=null){
 const marks=compactLevels(c);if(!marks.length)return;
 const domain=levelScale({reference:c.reference,support:marks.filter(x=>x.type==="support").map(x=>x.value),confirm:marks.filter(x=>x.type==="confirm").map(x=>x.value),upside:marks.filter(x=>x.type==="upside").map(x=>x.value)});if(!domain)return;
 const panel=add(parent,"div",undefined,"pp-level-map pp-vertical-map");
 const body=add(panel,"div",undefined,"pp-visual-pair");
 const svg=svgNode("svg",{viewBox:"0 0 220 132",role:"img","aria-label":"Vertical price ladder, higher prices at top. "+"Source-dated close when available, historical technical levels.",class:"pp-vertical-svg"});
 const title=svgNode("title");title.textContent="Higher prices are above lower prices. Labels are spaced for legibility; ticks use a linear price scale. Technical levels retain their original analysis date.";svg.append(title);
 const y=v=>10+112*(domain.high-v)/(domain.high-domain.low);
 const palette={support:"#32724c",reference:"#202b38",confirm:"#9a651e",upside:"#3b639e"};
 svg.append(svgNode("rect",{x:9,y:8,width:8,height:116,rx:4,fill:"#e2e6e1"}));
 const positions=marks.map(m=>y(m.value));
 for(let i=1;i<positions.length;i++)positions[i]=Math.max(positions[i],positions[i-1]+23);
 if(positions.at(-1)>120){const shift=positions.at(-1)-120;for(let i=0;i<positions.length;i++)positions[i]-=shift;}
 if(positions[0]<10){const shift=10-positions[0];for(let i=0;i<positions.length;i++)positions[i]+=shift;}
 marks.forEach((m,i)=>{
  const yy=y(m.value),ly=positions[i],color=palette[m.type];
  svg.append(svgNode("rect",{x:7,y:yy-2,width:12,height:4,rx:2,fill:color}));
  svg.append(svgNode("path",{d:"M 19 "+yy+" H 25 L 32 "+ly+" H 37",stroke:color,"stroke-width":1,fill:"none",opacity:.75}));
  const value=svgNode("text",{x:42,y:ly+4,fill:color,"font-size":13,"font-weight":m.type==="reference"?800:650});value.textContent=cash(c,m.value);svg.append(value);
  const label=svgNode("text",{x:120,y:ly+4,fill:color,"font-size":10.5});label.textContent=m.label;svg.append(label);
 });
 body.append(svg);
 const manual=finite(c.momentum)?{value:c.momentum,frame:c.momentumFrame||"1D",asOf:c.asOf,source:c.source}:null;
 const reading=osc&&(!manual||manual.frame==="1D"&&Date.parse(osc.asOf)>=Date.parse(manual.asOf))?osc:manual;
 stochGauge(body,reading);

}
function chartDetails(parent,c){
 const d=add(parent,"details",undefined,"pp-detail");add(d,"summary","Levels & reasoning");
 // Historical chart marks are never displayed as prices. Original evidence is retained in storage.
 for(const [label,k] of [["Support","support"],["Confirmation / EMA","confirm"],["Further levels","upside"]])if(c[k]?.length)add(d,"p",label+": "+c[k].map(v=>cash(c,v)).join(" / "));
 for(const [label,k] of [["Why","why"],["Confirm","trigger"],["Risk","risk"]])if(c[k]){const p=add(d,"p");add(p,"strong",label+" · ");p.append(document.createTextNode(c[k]));}
 add(d,"small",[c.asOf,c.source].filter(Boolean).join(" · "));
}
function closeStrip(parent,x){
 const h=x?.closeHistory, q=x?.quote;if(!q)return;
 const box=add(parent,"div",undefined,"pp-detail");add(box,"small","3-session price change · ending "+q.asOf);
 if(!h){if(finite(q.change3dPct))add(box,"strong",(q.change3dPct>=0?"+":"")+q.change3dPct.toFixed(2)+"% · full close history unavailable");else add(box,"small","3-session history unavailable");return;}
 const color=h.change>=0?"#36754f":"#a85750",svg=svgNode("svg",{viewBox:"0 0 230 76",width:"100%",height:"76",role:"img","aria-label":h.points.map(p=>p.date+" "+cash(q,p.close)).join(", ")});
 const span=h.high-h.low||Math.max(h.high*.01,.0001),y=v=>12+36*(h.high-v)/span;
 const pts=h.points.map((p,i)=>[14+67*i,y(p.close)]);
 svg.append(svgNode("polyline",{points:pts.map(p=>p.join(",")).join(" "),fill:"none",stroke:color,"stroke-width":2}));
 h.points.forEach((p,i)=>{const [xx,yy]=pts[i];svg.append(svgNode("circle",{cx:xx,cy:yy,r:i===3?4:2.7,fill:color}));const t=svgNode("text",{x:xx,y:64,"text-anchor":"middle","font-size":10,fill:"currentColor"});t.textContent=p.date.slice(5);svg.append(t);});box.append(svg);
 add(box,"strong",(h.change>=0?"+":"")+h.change.toFixed(2)+"% · "+cash(q,h.points[0].close)+" → "+cash(q,q.price));
 add(box,"small","Closing range "+cash(q,h.low)+" – "+cash(q,h.high));
}

/* Freshness triage v1. Projected owner/local data only; never refresh a date by re-rendering. */
export function powerStackGapRows(p,mode,now=Date.now()){
 const out=[],day=86400000,stamp=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))&&Date.parse(x)<=now?Date.parse(x):null;
 const add=(area,priority,cause,state,evidence,action)=>out.push({area,priority,cause,state,evidence,action});
 const age=(area,value,days,priority,action)=>{const t=stamp(value);if(t===null)add(area,priority,"FRESHNESS","UNKNOWN","No valid source date",action);else if(now-t>=days*day)add(area,priority,"FRESHNESS","REVIEW DUE",value+" · "+Math.floor((now-t)/day)+" calendar days old",action);};
 if(!p){add("Latest investment research","P1","ACCESS","NOT LOADED","No owner or saved edition loaded","Open latest research; do not infer missing private data");age("Public macro archive","2026-11-23",3,"P1","Review against Pareto; archived overview is not current");return out;}
 if(mode!=="owner")add("Saved research edition","P1","PUBLICATION","OFFLINE","Saved copy is not automatically synced","Open latest owner research before relying on decisions");
 age("Investment research edition",p.asOf,3,"P1","Review and publish changed investment findings only");
 age("Macro evidence",p.macro?.sourceAsOf,3,"P1","Read latest Pareto macro evidence; refresh affected thesis");
 age("Latest research sweep",p.sourceResearch?.latestSweep?.asOf,3,"P1","Compare newer Pareto investigations and issuer events");
 const rows=list(p.watchlist),decisions=list(p.decisionWatch),map=new Map(rows.map(x=>[x.ticker,x]));
 const stale=[],missing=[],unvalued=[],review=[],unknownDecisionDates=[];
 for(const d of decisions){const x=map.get(d.ticker),q=x?.quote,t=stamp(q?.asOf),label=d.ticker+" ("+d.group+")";
  if(t===null)missing.push(label);
  else if(q.currency==="USD"&&p.paretoMarket?.session&&q.asOf.slice(0,10)<p.paretoMarket.session)stale.push(label+" "+q.asOf.slice(0,10));
  else if(now-t>=5*day)stale.push(label+" "+q.asOf.slice(0,10));
  if(!text(x?.valuation))unvalued.push(label);
  const rt=stamp(d.asOf);if(rt===null)unknownDecisionDates.push(label);else if(now-rt>=3*day)review.push(label+" "+d.asOf.slice(0,10));
 }
 if(missing.length)add("Decision price coverage","P0","ACQUISITION","UNKNOWN",missing.join(", "),"Refresh exact instruments through existing market reader");
 if(stale.length)add("Decision price freshness","P0","FRESHNESS","REVIEW DUE",stale.join(", "),"Check latest completed exchange session and source date; non-US age is advisory");
 if(review.length||unknownDecisionDates.length)add("Decision review dates","P1","FRESHNESS","REVIEW DUE",[...review,...unknownDecisionDates.map(x=>x+" date unknown")].join(", "),"Revisit only affected decisions and retain old history");
 if(unvalued.length)add("Decision valuation","P0","QUALIFICATION","MISSING",unvalued.join(", "),"Supply dated valuation and assumptions before a value-based allocation");
 if(decisions.length>unvalued.length)add("Valuation qualification","P1","QUALIFICATION","UNVERIFIED","Existing valuation text is not a structured dated fair-value receipt","Check valuation method, source vintage and scenario range for decision candidates");
 if(mode==="owner"&&!p.paretoMarket)add("Canonical market bridge","P1","ACCESS","UNKNOWN","No Pareto market receipt in this edition","Retry existing owner reader; preserve dated fallback");
 return out.sort((a,b)=>a.priority.localeCompare(b.priority));
}
function renderPowerStackGaps(host,p,mode){
 const rows=powerStackGapRows(p,mode),box=add(host,"section",undefined,"pp-panel");
 add(box,"h2","Freshness & decision gaps");
 add(box,"p",rows.filter(x=>x.priority==="P0").length+" decision blockers · "+rows.filter(x=>x.priority==="P1").length+" material review items","pp-muted");
 const detail=add(box,"details",undefined,"pp-detail");add(detail,"summary","What needs updating?");
 for(const x of rows){const item=add(detail,"article",undefined,"pp-research-card");add(item,"h3",x.priority+" · "+x.area+" · "+x.state);add(item,"small",x.cause);add(item,"p",x.evidence);add(item,"p","Next: "+x.action);}
 add(detail,"p","Detection only. Three-day research and five-day price thresholds are review prompts; actual completed-session and issuer calendars take precedence. No orders, valuations or research records are changed.","pp-muted");
 link(detail,"Open Pareto data health","https://clydigital.github.io/pareto/#data-health");
}

// Personal EODHD and OTC gold observations remain in memory, not offline copies.
export function projectPersonalDaily(bursa,gold,now=new Date()){
 const out=[],positive=x=>Number.isFinite(x)&&x>0,day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString().slice(0,10)===x;
 const dateOK=x=>day(x)&&Date.parse(x)<=+now&&+now-Date.parse(x)<=7*86400000;
 const alias={"MY:5141":"DAYANG","MY:6742":"YTLPOWR","MY:5347":"TENAGA"};
 const band=(b,n,count,asOf)=>b?.period===n&&b.multiplier===1&&Number.isSafeInteger(count)&&count>=n&&(b.sampleCount===count)&&["READY","SHORT_WARMUP"].includes(b.warmup??b.status)&&(b.warmup??b.status)===(count>=5*n?"READY":"SHORT_WARMUP")&&[b.lower,b.ema,b.upper].every(positive)&&b.lower<=b.ema&&b.ema<=b.upper?{period:n,frame:"D",asOf,anchorDay:asOf,ema:b.ema,lower:b.lower,upper:b.upper,warmup:b.warmup??b.status,sampleCount:count}:null;
 for(const x of list(bursa).slice(0,3)){
  const p=x?.payload,id=p?.instrumentId,ticker=alias[id];
  if(!ticker||out.some(r=>r.ticker===ticker)||p.version!==1||p.source!=="EODHD"||p.scope!=="PERSONAL_ONLY"||p.currency!=="MYR"||p.symbol!==id.slice(3)+".KLSE"||p.adjustment!=="PROVIDER_ADJUSTED_CLOSE"||p.calendar!=="UNVERIFIED"||!dateOK(p.asOf)||!Number.isFinite(Date.parse(p.retrievedAt))||Date.parse(p.retrievedAt)>+now||!positive(p.adjustedClose)||!positive(p.rawClose))continue;
  const d=list(p.frames).find(f=>f.frame==="D"),last=list(p.bars).at(-1);
  if(!d||d.asOf!==p.asOf||d.qualification!=="CALENDAR_UNVERIFIED"||d.adjustedClose!==p.adjustedClose||d.sampleCount!==list(p.bars).length||last?.date!==p.asOf||last.adjusted_close!==p.adjustedClose||last.close!==p.rawClose)continue;
  const dailyLevels=[20,50].map(n=>band(list(d.bands).find(b=>b.period===n),n,d.sampleCount,p.asOf)).filter(Boolean);
  if(dailyLevels.length)out.push({ticker,asOf:p.asOf,dailyCurrency:"MYR",dailyPrice:p.adjustedClose,dailyLevels,dailySource:"EODHD personal adjusted close · calendar unverified",rawClose:p.rawClose});
 }
 const q=gold?.result,d=list(q?.frames).find(f=>f.frame==="D"),date=q?.asOf?.slice(0,10);
 if(gold?.status==="READABLE"&&q?.symbol==="XAUUSD"&&q.status==="INDICATIVE"&&dateOK(date)&&positive(q.close)&&d){
  const dailyLevels=[20,50].map(n=>band(list(d.bands).find(b=>b.period===n),n,d.bars,date)).filter(Boolean);
  if(dailyLevels.length)out.push({ticker:"XAUUSD",asOf:date,dailyCurrency:"USD",dailyPrice:q.close,dailyLevels,dailySource:"Biquote OTC gold · broker indicative, not exchange settlement"});
 }
 return out;
}
async function loadPersonalDaily(db,id){
 const [bursa,gold]=await Promise.allSettled([db.from("pareto_bursa_personal").select("payload").eq("owner_id",id).limit(3),import("../pareto/biquote-public.js").then(m=>m.readBiquoteGold())]);
 return projectPersonalDaily(bursa.status==="fulfilled"&&!bursa.value.error?bursa.value.data:[],gold.status==="fulfilled"?gold.value:null);
}
export function renderDesk(host,p,mode){
 host.replaceChildren();window.onhashchange=null;
 if(!p){add(host,"h1","Your investment desk");add(host,"p","No saved research edition. Open the latest private research, or view public market data in Pareto.");renderPowerStackGaps(host,null,mode);return;}
 const header=add(host,"header",undefined,"pp-heading");add(header,"p","POWER STACK / DECISION DESK","pp-kicker");add(header,"h1","What to do next.");
 if(p.paretoMarket)add(header,"p","Pareto market revision "+p.paretoMarket.revision+" · US session "+p.paretoMarket.session+" · "+p.paretoMarket.coverage.prices+"/"+p.paretoMarket.coverage.total+" canonical closes. Uncovered instruments use separately dated fallback prices.","pp-muted");
 add(header,"p",(mode==="owner"?"Latest owner edition":"Saved browser copy · not automatically refreshed")+" · "+localDate(p.asOf),"pp-muted");
 renderPowerStackGaps(host,p,mode);
 const d=add(host,"section",undefined,"pp-panel");d.id="pp-decisions";add(d,"h2","Buy / Sell / Consider");
 const technical=new Map([...list(p.dailyTechnical),...(mode==="owner"?list(p.personalDaily):[])].map(x=>[x.ticker,x]));
 function dailyCard(parent,ticker,quote){
  const t=technical.get(ticker);
  const box=add(parent,"div",undefined,"pp-detail-field");
  add(box,"strong","Daily technical conditions");
  if(!t||quote?.currency&&quote.currency!==(t.dailyCurrency||"USD")||quote?.asOf&&quote.asOf>t.asOf){add(box,"small","Current matching 20D / 50D history unavailable","pp-muted");return;}
  add(box,"small",t.asOf+" · "+t.dailySource,"pp-muted");if(t.dailyCurrency)add(box,"small",t.dailyCurrency+" "+fmt(t.dailyPrice)+" technical reference"+(t.rawClose?" · raw close "+fmt(t.rawClose):""),"pp-muted");
  for(const n of [20,50]){
   const b=t.dailyLevels.find(x=>x.period===n);
   if(!b){add(box,"small",n+"D EMA unavailable","pp-muted");continue;}
   const relation=t.dailyPrice<b.ema?"Below":t.dailyPrice>b.ema?"Above":"At",band=t.dailyPrice<b.lower?"below lower band":t.dailyPrice>b.upper?"above upper band":"inside band";
   add(box,"p",n+"D EMA "+fmt(b.ema)+" · "+relation+" EMA · "+band);
   add(box,"small","±1 SD "+fmt(b.lower)+" – "+fmt(b.upper)+(b.warmup==="READY"?"":" · short warmup"),"pp-muted");
  }
 }
 const charts=new Map(p.manualChartWatch.map(x=>[x.ticker,x]));const quotes=new Map(p.watchlist.filter(x=>x.quote).map(x=>[x.ticker,x.quote]));const historyRows=new Map(p.watchlist.map(x=>[x.ticker,x]));const osc=new Map(list(p.oscillators).map(x=>[x.ticker,x]));
 const filters=add(d,"div",undefined,"pp-board-filters");
 const grid=add(d,"div",undefined,"pp-board pp-card-grid");
 const groups=[["ALL","All"],["BUY","Buy"],["SELL","Sell"],["CONSIDER","Consider"]];
 let active="ALL";
 const filterButtons=new Map();
 for(const [group,label] of groups){const count=group==="ALL"?p.decisionWatch.length:p.decisionWatch.filter(x=>x.group===group).length;
  const b=button(filters,label+" · "+count,()=>{active=group;paintBoard();});filterButtons.set(group,b);}
 function paintBoard(){
  for(const [g,b] of filterButtons)b.setAttribute("aria-pressed",String(g===active));
  grid.replaceChildren();
  const rows=p.decisionWatch.filter(x=>active==="ALL"||x.group===active).slice().sort((a,b)=>groups.findIndex(g=>g[0]===a.group)-groups.findIndex(g=>g[0]===b.group));
  if(!rows.length)add(grid,"p","None recorded.","pp-muted");
  for(const x of rows){
   const item=add(grid,"article",undefined,"pp-item pp-stock-card");item.dataset.group=x.group;
   const c=charts.get(x.ticker),q=quotes.get(x.ticker),head=add(item,"div",undefined,"pp-stock-head");
   add(head,"h4",x.ticker);add(head,"span",x.group==="BUY"?"Buy candidate":x.group==="SELL"?"Sell review":"Consider","pp-stock-state");
   if(q){add(item,"strong",cash(q,q.price),"pp-quote-value");add(item,"small","Last close · "+q.asOf+(q.source?" · "+q.source:""),"pp-muted");}else add(item,"small","Last close unavailable","pp-muted");
   closeStrip(item,historyRows.get(x.ticker));dailyCard(item,x.ticker,q);
   if(x.condition)add(item,"p",x.condition,"pp-condition");
   const plotted=closeAnchoredChart(c,q);
   if(plotted&&compactLevels(plotted).length)chartMap(item,plotted,osc.get(x.ticker));else stochGauge(item,osc.get(x.ticker));
   if(x.watch)add(item,"p",x.watch,"pp-quick-levels");
   const det=add(item,"details",undefined,"pp-detail pp-stock-details");add(det,"summary","Conditions & reasoning");
   if(x.summary)add(det,"p",x.summary);
   if(c)chartDetails(det,c);
  }
 }
 paintBoard();
 add(d,"small","Source-dated prices are distinct from historical technical levels and valuation assumptions. Buy and sell are conditional research views, not orders.");
 const sweep=p.sourceResearch?.latestSweep;
 if(sweep?.implications?.length){const box=add(d,"article",undefined,"pp-research-card");add(box,"h3","Latest research update");add(box,"small",[sweep.asOf,sweep.status].filter(Boolean).join(" · "));const rotation=p.sourceResearch?.rotation;if(rotation?.verdict)add(box,"p",rotation.verdict);for(const note of sweep.implications.slice(0,5))add(box,"p",note);}

 const tabs=add(host,"nav",undefined,"pp-area-nav");tabs.setAttribute("aria-label","Investment desk sections");host.insertBefore(tabs,d);
 const w=add(host,"section",undefined,"pp-panel");w.id="pp-watchlist";add(w,"h2","Watchlist");
 const cats=add(host,"section",undefined,"pp-panel");cats.id="pp-categories";add(cats,"h2","Categories");
 const pf=add(host,"section",undefined,"pp-panel");pf.id="pp-portfolio";add(pf,"h2","Recommended portfolio");
 const r=add(host,"section",undefined,"pp-panel");r.id="pp-research";add(r,"h2","Research");
 const areas=[["pp-decisions","Decisions",d],["pp-watchlist","Watchlist",w],["pp-categories","Categories",cats],["pp-portfolio","Portfolio",pf],["pp-research","Research",r]],tabButtons=new Map();
 function showArea(id){if(!areas.some(x=>x[0]===id))id="pp-decisions";for(const [key,,section] of areas){section.hidden=key!==id;tabButtons.get(key)?.setAttribute("aria-pressed",String(key===id));}}
 function go(id){history.replaceState(null,"","#"+id);showArea(id);}
 for(const [id,label] of areas)tabButtons.set(id,button(tabs,label,()=>go(id)));
 const category=x=>x.sector||x.theme||"Unclassified",counts=new Map(),decisions=new Map(p.decisionWatch.map(x=>[x.ticker,x]));
 for(const x of p.watchlist){const k=category(x);counts.set(k,(counts.get(k)||0)+1);}
 const tools=add(w,"div",undefined,"pp-tools pp-filter-tools"),search=add(tools,"input");search.type="search";search.placeholder="Search ticker or company";search.setAttribute("aria-label","Search watchlist");
 function select(label,opts){const box=add(tools,"label",undefined,"pp-select-label");add(box,"span",label);const control=add(box,"select");for(const [v,t] of opts){const o=add(control,"option",t);o.value=v;}return control;}
 const cf=select("Category",[["","All categories"],...[...counts.keys()].sort().map(x=>[x,x])]),af=select("Action",[["","All actions"],["BUY","Buy candidates"],["SELL","Sell review"],["CONSIDER","Consider"],["OTHER","Other research"]]),sf=select("Sort",[["priority","Priority"],["ticker","Ticker"],["up","Dated 1D gainers"],["down","Dated 1D decliners"]]);
 const count=add(w,"small");count.setAttribute("role","status");const rows=add(w,"div",undefined,"pp-card-grid pp-watch-grid");let limit=12;const more=button(w,"Show more",()=>{limit+=12;paint();});
 const pct=v=>finite(v)?(v>0?"+":"")+v.toFixed(2)+"%":"—";
 function field(parent,label,value){if(!value)return;const box=add(parent,"div",undefined,"pp-detail-field");add(box,"strong",label);add(box,"p",value);}
 function returnBars(parent,q){const vals=[["1D",q.changePct],["3D",q.change3dPct],["5D",q.change5dPct]];if(!vals.some(x=>finite(x[1])))return;const bar=add(parent,"div",undefined,"pp-return-bars"),scale=Math.max(1,...vals.map(x=>finite(x[1])?Math.abs(x[1]):0));
  for(const [label,v] of vals){const cell=add(bar,"div",undefined,"pp-return-cell");add(cell,"small",label);const svg=svgNode("svg",{viewBox:"0 0 42 42",role:"img","aria-label":label+" return "+pct(v),class:"pp-return-svg"});svg.append(svgNode("line",{x1:3,x2:39,y1:21,y2:21,stroke:"#aeb8ae"}));if(finite(v)){const h=Math.abs(v)/scale*18;svg.append(svgNode("rect",{x:12,y:v>=0?21-h:21,width:18,height:h,rx:2,fill:v>=0?"#36754f":"#a85750"}));}cell.append(svg);add(cell,"strong",pct(v));}}
 function paint(){const term=search.value.trim().toLowerCase();let found=p.watchlist.filter(x=>[x.ticker,x.name,x.theme,x.sector,x.industry,x.region].join(" ").toLowerCase().includes(term)&&(!cf.value||category(x)===cf.value)&&(!af.value||(decisions.get(x.ticker)?.group||"OTHER")===af.value));
  if(sf.value==="ticker")found=found.slice().sort((a,b)=>a.ticker.localeCompare(b.ticker));else if(["up","down"].includes(sf.value)){const sign=sf.value==="up"?-1:1;found=found.slice().sort((a,b)=>{const av=a.quote?.changePct,bv=b.quote?.changePct;return finite(av)&&finite(bv)?sign*(av-bv):finite(av)?-1:finite(bv)?1:0;});}
  const shown=found.slice(0,limit);rows.replaceChildren();
  for(const x of shown){const decision=decisions.get(x.ticker),c=charts.get(x.ticker),card=add(rows,"article",undefined,"pp-stock-card pp-watch-card");card.dataset.group=decision?.group||"OTHER";const head=add(card,"div",undefined,"pp-stock-head");add(head,"h4",x.ticker);add(head,"span",decision?.group||"Research","pp-stock-state");add(card,"p",x.name,"pp-stock-name");add(card,"small",[category(x),x.region].filter(Boolean).join(" · "));
   if(x.quote){add(card,"strong",x.quote.currency+" "+fmt(x.quote.price),"pp-quote-value");add(card,"small","Last close · "+x.quote.asOf+(x.quote.source?" · "+x.quote.source:""));returnBars(card,x.quote);closeStrip(card,x);}else add(card,"small","Last close unavailable");
   dailyCard(card,x.ticker,x.quote);if(decision?.watch||x.action)add(card,"p",decision?.watch||x.action,"pp-quick-levels");const detail=add(card,"details",undefined,"pp-detail pp-stock-details");add(detail,"summary","Research & levels");const plotted=closeAnchoredChart(c,x.quote);if(plotted&&compactLevels(plotted).length){chartMap(detail,plotted,osc.get(x.ticker));chartDetails(detail,c);}else stochGauge(detail,osc.get(x.ticker));field(detail,"Thesis",x.why);field(detail,"Entry",x.entry);field(detail,"Valuation",x.valuation);field(detail,"Risk",x.risk);if(x.researchDate)add(detail,"small","Research date: "+x.researchDate);}
  if(!shown.length)add(rows,"p","No matching securities.","pp-muted");count.textContent=shown.length+" / "+found.length+" matching";more.hidden=found.length<=limit;}
 for(const control of [search,cf,af,sf])control.addEventListener(control===search?"input":"change",()=>{limit=12;paint();});paint();
 function browse(t="",cat=""){search.value=t;cf.value=cat;af.value="";limit=12;paint();go("pp-watchlist");}
 add(cats,"p","Tracked names by recorded business category — counts, not portfolio weights.","pp-muted");const cg=add(cats,"div",undefined,"pp-category-grid"),maxCount=Math.max(1,...counts.values());
 for(const [name,n] of [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))){const card=add(cg,"article",undefined,"pp-category-card"),svg=svgNode("svg",{viewBox:"0 0 38 64",class:"pp-category-svg",role:"img","aria-label":name+": "+n+" tracked securities"});svg.append(svgNode("rect",{x:8,y:3,width:22,height:58,rx:4,fill:"#e5eae3"}),svgNode("rect",{x:8,y:61-58*n/maxCount,width:22,height:58*n/maxCount,rx:4,fill:"#527c60"}));card.append(svg);const label=add(card,"div");add(label,"strong",String(n),"pp-category-count");add(label,"span",name);button(label,"View stocks",()=>browse("",name));}
 const sd=add(cats,"details",undefined,"pp-detail");add(sd,"summary","Sector performance & drivers (dated)");for(const x of p.sectors||[]){const card=add(sd,"article",undefined,"pp-research-card");add(card,"h3",x.name||"Sector");field(card,"Performance",x.performance);field(card,"Drivers",x.drivers);field(card,"Risk",x.risks);}
 add(pf,"p","Recommended research lanes, not actual holdings or target allocation weights.","pp-muted");
 const proposal=p.recommendedPortfolio,alloc=proposal?.allocations||[],total=alloc.reduce((a,x)=>a+x.amount,0);
 if(total>0){const box=add(pf,"article",undefined,"pp-research-card");add(box,"h3","Proposed new-money allocation");add(box,"small",[proposal.asOf,proposal.note].filter(Boolean).join(" · "));const bars=add(box,"div",undefined,"pp-allocation-grid");for(const x of alloc){const cell=add(bars,"div",undefined,"pp-allocation-cell"),share=x.amount/total*100;add(cell,"strong",share.toFixed(1)+"%");const svg=svgNode("svg",{viewBox:"0 0 70 72",class:"pp-allocation-svg",role:"img","aria-label":x.name+" "+share.toFixed(1)+" percent of proposed amount"});svg.append(svgNode("rect",{x:22,y:4,width:26,height:64,rx:4,fill:"#e5eae3"}),svgNode("rect",{x:22,y:68-share*.64,width:26,height:share*.64,rx:4,fill:x.ticker?"#527c60":"#8b9790"}));cell.append(svg);add(cell,"strong",x.name);add(cell,"small",proposal.currency+" "+fmt(x.amount));add(cell,"small",x.condition);if(x.ticker&&validTicker(x.ticker))button(cell,"View stock",()=>browse(x.ticker));}}
 const pg=add(pf,"div",undefined,"pp-card-grid");
 for(const [title,group,note] of [["Conditional new money","BUY","Only when the stated entry conditions hold."],["Reduce / exit review","SELL","Verify holdings and rejection first."],["Hold, wait or investigate","CONSIDER","Read each case before deploying capital."],["Cash reserve","CASH","Keep unallocated cash until conditions and available balance are verified."]]){const card=add(pg,"article",undefined,"pp-stock-card");card.dataset.group=group;add(card,"h3",title);const chips=add(card,"div",undefined,"pp-ticker-chips");for(const x of p.decisionWatch.filter(x=>x.group===group))button(chips,x.ticker,()=>browse(x.ticker));add(card,"p",note);}
 const risk=add(pf,"details",undefined,"pp-detail");add(risk,"summary","Portfolio risk & capital recycling");field(risk,"Broker status",p.portfolio?.brokerStatus);field(risk,"Historical overlap",p.portfolio?.overlap);field(risk,"Prior capital recycling view",p.portfolio?.capitalRecycling);link(pf,"Open actual holdings & private ledger","portfolio.html");
 function sources(parent,items){if(!items?.length)return;const box=add(parent,"details",undefined,"pp-detail");add(box,"summary","Sources · "+items.length);for(const e of items){const row=add(box,"p",e.claim||"Source");add(row,"small",[e.asOf,e.side].filter(Boolean).join(" · "));try{const u=new URL(e.url);if(u.protocol==="https:"&&!u.username&&!u.password){const a=link(row,"Read source",u.href);a.target="_blank";a.rel="noopener noreferrer";}}catch{}}}
 const macro=add(r,"article",undefined,"pp-research-card");add(macro,"h3",p.macro.verdict||"No verified macro verdict");if(p.macro.why)add(macro,"p",p.macro.why);add(macro,"small","Underlying research date: "+(p.macro.sourceAsOf||"Not supplied")+". No live score inferred.");const md=add(macro,"details",undefined,"pp-detail");add(md,"summary","Credit, inflation & opportunity cost");field(md,"Credit",p.macro.credit);field(md,"Inflation",p.macro.inflation);field(md,"Opportunity cost",p.macro.opportunityCost);sources(md,p.macro.evidence);
 const update=p.sourceResearch?.latestSweep;if(update?.implications?.length){const box=add(r,"article",undefined,"pp-research-card");add(box,"h3","Latest sweep & market watch");add(box,"small",[update.asOf,update.status].filter(Boolean).join(" · "));if(p.sourceResearch?.rotation?.why)add(box,"p",p.sourceResearch.rotation.why);for(const note of update.implications)add(box,"p",note);for(const note of p.sourceResearch?.monitoringNotes||[])add(box,"p",note);try{const u=new URL(update.url);if(u.protocol==="https:"&&!u.username&&!u.password)link(box,"Read latest private report",u.href);}catch{}}
 const rg=add(r,"div",undefined,"pp-research-grid");for(const [title,items,fields] of [["Divergences",p.divergences,[["why","Why"],["countercase","Alternative"],["resolution","What resolves it"]]],["Scenarios",p.scenarios,[["mechanism","Mechanism"],["triggers","Trigger"],["response","Response"],["invalidation","Invalidation"]]]]){const box=add(rg,"section",undefined,"pp-research-card");add(box,"h3",title+" · "+(items?.length||0));for(const x of items||[]){const det=add(box,"details",undefined,"pp-detail");add(det,"summary",x.name||"Research case");for(const [key,label] of fields)field(det,label,x[key]);sources(det,x.evidence);}}
 const nav=add(r,"nav",undefined,"pp-links");link(nav,"Pareto market data","https://clydigital.github.io/pareto/");link(nav,"Full research archive","index.html?legacy=1&owner=1");link(nav,"Idea tracker","ideas.html");try{const u=new URL(p.sourceResearch?.url);if(u.protocol==="https:"&&!u.username&&!u.password)link(nav,"Source research",u.href);}catch{}
 showArea(location.hash.slice(1));window.onhashchange=()=>showArea(location.hash.slice(1));

}
export async function mountParetoHome({url,key,explicitUnlock=false}){
 if(location.protocol!=="https:"||location.hostname!=="clydigital.github.io"||!location.pathname.startsWith("/power-stack/"))return;
 if(!document.querySelector("[data-pp-style]")){const style=el("link");style.rel="stylesheet";style.href="./pareto-home.css?v=20261203-areas3";style.setAttribute("data-pp-style","");document.head.append(style);}
 document.getElementById("pp-loading")?.remove();
 document.body.classList.add("ps-pareto-home");document.body.classList.remove("ps-open-mode","ps-auth-pending","ps-fin-pulse");
 for(const id of ["ps-open-overview","gate-panel","site-header","private-main"]){const n=document.getElementById(id);if(n)n.hidden=true;}
 const root=el("main",undefined,"pp-home");root.id="pp-home";document.body.prepend(root);
 const nav=add(root,"nav",undefined,"pp-nav");link(nav,"POWER STACK","index.html");const navlinks=add(nav,"div",undefined,"pp-navlinks");link(navlinks,"Pareto","https://clydigital.github.io/pareto/");link(navlinks,"Actual holdings","portfolio.html");
 const controls=add(root,"div",undefined,"pp-controls");const actions=add(controls,"div");const status=add(controls,"p",undefined,"pp-muted");status.setAttribute("role","status");
 const host=add(root,"div");const footer=add(root,"footer",undefined,"pp-footer");link(footer,"Pareto market data","https://clydigital.github.io/pareto/");link(footer,"Research archive","index.html?legacy=1&owner=1");link(footer,"Portfolio","portfolio.html");
 let db=null,owner=null,current=null,epoch=0,busy=false;
 const clearCache=()=>{try{localStorage.removeItem(CACHE);localStorage.removeItem(OLD);}catch{}};
 function publicView(msg){owner=null;current=null;let p=null;try{p=readSnapshot(localStorage);}catch{}renderDesk(host,p,"local");actions.replaceChildren();button(actions,"Open latest research",()=>void connect(true));if(p)button(actions,"Remove saved copy",()=>{clearCache();publicView("Saved copy removed.");});status.textContent=msg||(p?"Saved copy is read-only. Open latest research to refresh.":"Public view. Protected research requires the owner session.");}
 function ownerView(p,trackerUnavailable,offline){current=p;renderDesk(host,p,"owner");actions.replaceChildren();button(actions,"Refresh",()=>void connect(false));button(actions,"Save offline copy",()=>{try{const {portfolio,...researchOnly}=offline??p;localStorage.setItem(CACHE,JSON.stringify(researchOnly));status.textContent="Saved in this browser. Anyone using this browser profile can read it.";}catch{status.textContent="Browser storage unavailable; no copy saved.";}});button(actions,"Sign out",async()=>{epoch++;clearCache();publicView("Signing out…");try{await db.auth.signOut();publicView("Signed out.");}catch{publicView("Sign-out request failed; reload to recheck session.");}});status.textContent=trackerUnavailable?"Latest research loaded. Separate idea tracker unavailable; edition watchlist retained.":"Latest private research loaded. Save offline only on a trusted device.";}
 async function connect(interactive){
  if(busy)return;busy=true;const attempt=++epoch;status.textContent="Checking owner session…";
  try{
   if(!db){if(!key.startsWith("sb_publishable_"))throw Error("Missing public key");const {createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.1/+esm");db=createClient(url,key,{auth:{flowType:"pkce",detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});db.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"||owner&&session?.user?.id&&session.user.id!==owner){epoch++;clearCache();publicView("Owner session ended.");}});}
   const {data:{session}={},error}=await db.auth.getSession();if(error)throw error;
   if(!session?.access_token||!session.user?.id){if(interactive){sessionStorage.setItem("power-stack-target","index");const {error}=await db.auth.signInWithOAuth({provider:"google",options:{redirectTo:"https://clydigital.github.io/power-stack/portfolio.html"}});if(error)throw error;status.textContent="Opening Google sign-in…";}else publicView();return;}
   const id=session.user.id;
   const [identity,access]=await Promise.all([db.auth.getUser(session.access_token),db.from("power_stack_owner_snapshots").select("owner_user_id,legacy_source_retired,snapshot").eq("owner_user_id",id).order("snapshot_as_of",{ascending:false}).limit(1).maybeSingle()]);
   if(attempt!==epoch)return;
   if(identity.error||identity.data?.user?.id!==id||identity.data?.user?.app_metadata?.provider!=="google"||access.error||access.data?.owner_user_id!==id||access.data?.legacy_source_retired!==true){publicView("Owner access could not be verified. Protected research remains locked.");return;}
   owner=id;
   const [edition,tracker,observations,pareto,personalDaily]=await Promise.all([db.from("power_stack_intelligence_editions").select("edition_as_of,payload").eq("owner_user_id",id).order("edition_as_of",{ascending:false}).limit(1).maybeSingle(),db.from("power_stack_idea_tracker").select("ticker,name").eq("owner_user_id",id),db.from("power_stack_quote_observations").select("ticker,price,currency,observed_on,source_name,timestamp_basis").eq("owner_user_id",id).order("observed_on",{ascending:false}).limit(1000),loadParetoMarket(db,id),loadPersonalDaily(db,id)]);
   if(attempt!==epoch||owner!==id)return;
   let tape=null;try{const response=await fetch("./market-prices.json",{cache:"no-store",signal:AbortSignal.timeout(4000)});if(response.ok)tape=await response.json();}catch{}
   if(attempt!==epoch||owner!==id)return;
   const p=edition.error?null:projectEdition(edition.data?.payload,tracker.error?[]:tracker.data,access.data.snapshot,tape,observations.error?[]:observations.data,pareto);
   if(!p){publicView("Latest private edition unavailable. Any displayed saved copy is dated and separate.");return;}
   p.personalDaily=personalDaily;ownerView(p,Boolean(tracker.error),edition.error?null:projectEdition(edition.data?.payload,tracker.error?[]:tracker.data,access.data.snapshot,tape,observations.error?[]:observations.data));if(/^#pp-(decisions|watchlist|categories|portfolio|research)$/.test(location.hash))requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
  }catch(e){if(attempt===epoch)publicView("Session or research unavailable. Retry Open latest research; saved copies remain dated.");}
  finally{busy=false;}
 }
 publicView();void connect(explicitUnlock);
}
