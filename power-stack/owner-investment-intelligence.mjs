import {loadCoverageSummary} from "./market-coverage-summary.mjs?v=20261130-coverage1";
import {mountTradeBrief,initOpenTradeBrief} from "./ema-trade-brief.mjs?v=20261130-conditions1";
// Generic, owner-only rendering. No private research or portfolio data in this asset.
export const CONTRACT="ps-investment-intelligence/1";
const list=x=>Array.isArray(x)?x:[];
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const str=x=>typeof x==="string"?x.trim():"";
const date=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
const validScore=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=10;
export const activePages=new Set(["index","ideas","sectors","research","portfolio","decisions","archive"]);
export function readEdition(raw){
 try{
 const p=typeof raw==="string"?JSON.parse(raw):raw;
 if(!obj(p)||p.contract!==CONTRACT||!date(p.asOf))return null;
 return p;
 }catch{return null}
}
export function opportunityRows(p){
 const map=new Map();
 for(const row of [...list(p?.universe),...list(p?.opportunities)]){
  if(!obj(row)||!str(row.id)||!str(row.name))continue;
  const id=str(row.id);map.set(id,{...map.get(id),...row,id});
 }
 return [...map.values()];
}
export function businessClassification(row){
 const sector=str(row?.researchSector)||str(row?.sector)||"Unclassified sector";
 const industry=str(row?.industry)||"Unclassified industry";
 const raw=str(row?.theme);
 const theme=raw?raw.replaceAll("_"," ").replace(/\b[A-Z]{3,}\b/g,w=>w[0]+w.slice(1).toLowerCase()):"Unclassified theme";
 return {sector,industry,theme};
}
export function classificationGroups(rows,key){
 const counts=new Map();
 for(const row of rows){const value=businessClassification(row)[key];counts.set(value,(counts.get(value)||0)+1);}
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
}
export function recommendationState(row){
 const action=str(row?.action).toUpperCase();
 const required=["why","business","valuation","downside","catalyst","invalidation","portfolioFit"];
 const complete=required.every(k=>str(row?.[k]))&&list(row?.evidence).some(x=>str(x?.claim)&&date(x?.asOf)&&safeUrl(x?.url))&&list(row?.scenarios).length>0&&list(row?.hedges).length>0;
 return complete&&row?.evidenceStatus==="VERIFIED"&&action?action:"RESEARCH / RECHECK";
}
export function safeUrl(v){try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null}catch{return null}}
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n};
function line(root,label,value){if(!str(value))return;const p=el("p",undefined,"ps-recap-fact");p.append(el("strong",label),document.createTextNode(value));root.append(p)}
function details(root,title,open=false){const d=el("details",undefined,"ps-recap-archive-drawer");d.open=open;d.append(el("summary",title));root.append(d);return d}
function evidence(root,rows){if(!list(rows).length){line(root,"Evidence","Not supplied; requires verification.");return}const d=details(root,"Evidence and counterevidence");for(const x of list(rows)){if(!obj(x))continue;const p=el("p");p.append(el("strong",str(x.side)||"Evidence"),document.createTextNode(" · "+(str(x.asOf)||"Undated")+" · "+(str(x.claim)||"Unspecified")));const url=safeUrl(x.url);if(url){const a=el("a"," Original source");a.href=url;a.rel="noopener noreferrer";a.target="_blank";p.append(a)}d.append(p)}}
function records(root,rows,fields,empty){if(!list(rows).length){root.append(el("p",empty||"No reviewed entries in this edition."));return}for(const x of list(rows)){if(!obj(x))continue;const d=details(root,str(x.name)||str(x.title)||str(x.ticker)||"Research record");for(const [key,label] of fields)line(d,label,x[key]);if(x.evidence)evidence(d,x.evidence)}}
function section(root,title,sub){const n=el("section",undefined,"card ps-recap-panel");const parts=title.match(/^(\d+) \/ (.*)$/);n.dataset.section=parts?parts[1]:"strategy";n.append(el("span",parts?parts[1]+" · INVESTMENT BRIEF":"STRATEGY","ps-recap-section-label"),el("h2",parts?parts[2]:title));if(sub)n.append(el("p",sub,"ps-recap-lead"));root.append(n);return n}
function macro(root,p){const n=section(root,"01 / Is it a good time to buy? (Macros)");const m=p.macro||{};const score=validScore(m.score)&&m.evidenceStatus==="VERIFIED"?m.score:null;
 const scene=el("div",undefined,"ps-recap-macro-scene"),take=el("div",undefined,"ps-recap-macro-takeaway");take.append(el("small","CURRENT VIEW"),el("h3",str(m.verdict)||"Assessment unavailable"));if(score===null)take.append(el("p","Not scored — evidence incomplete"));line(take,"Why",m.why);line(take,"Deployment pace",m.deployment);scene.append(take);n.append(scene);
 const shown=score!==null?score:validScore(m.previousScore)?m.previousScore:null;
 if(shown!==null){const gauge=el("div",undefined,"ps-recap-gauge");gauge.append(el("small",score===null?"HISTORICAL ASSESSMENT · NOT CURRENT":"CURRENT ASSESSMENT"),el("strong",shown.toFixed(1)+" / 10","ps-recap-big-number"));const meter=el("meter");meter.min=0;meter.max=10;meter.low=4;meter.high=6;meter.optimum=10;meter.value=shown;meter.setAttribute("aria-label",score===null?"Historical buying conditions, not current":"Macro buying conditions out of ten");gauge.append(meter,el("small","AVOID · WAIT · NEUTRAL · BUY"));if(score===null)gauge.append(el("p","Last historical reading only; refresh pending. This is not a current gauge."));scene.append(gauge);}
 if(validScore(m.previousScore))line(take,"Previous reading",String(m.previousScore)+" / 10 · "+(str(m.previousAsOf)||"date unavailable"));
 const facts=el("div",undefined,"ps-recap-fact-grid");for(const [k,l] of [["opportunityCost","Opportunity cost"],["recession","Jobs and recession"],["credit","Credit"],["inflation","Inflation and rates"],["seasonality","Seasonality"],["invalidation","What changes our view"]])line(facts,l,m[k]);n.append(facts);evidence(n,m.evidence)}
// The chart only parses the explicitly labelled secondary daily return receipt; no 3D/5D or breadth inference.
export function sectorDailyReturn(value){
 const m=str(value).match(/^(Nov25) secondary close ([+-]?\d+(?:\.\d+)?)%/);
 return m&&Number.isFinite(Number(m[2]))?Number(m[2]):null;
}
function sectors(root,p){const n=section(root,"02 / Risk-on or risk-off — which sectors?",str(p.rotation?.verdict));const scene=el("div",undefined,"ps-recap-sector-scene"),chart=el("div",undefined,"ps-recap-sector-chart"),note=el("aside",undefined,"ps-recap-sector-note");const rows=list(p.sectors).filter(obj);const measured=rows.map(x=>({name:str(x.name),value:sectorDailyReturn(x.performance)})).filter(x=>x.value!==null).sort((a,b)=>b.value-a.value);if(measured.length){chart.append(el("h3","Sector rotation · 25 Nov"),el("p","Dated secondary 1D returns · BB confirmation pending"));const scale=Math.max(.1,...measured.map(x=>Math.abs(x.value)));for(const x of measured){const item=el("div",undefined,"ps-recap-sector-bar"),track=el("div",undefined,"ps-recap-zero-track"),bar=el("span",undefined,"ps-recap-sector-fill");bar.dataset.sign=x.value<0?"negative":"positive";bar.style.width=(Math.abs(x.value)/scale*50).toFixed(2)+"%";track.append(bar);item.append(el("strong",x.name.match(/\((XL[A-Z]+)\)/)?.[1]||x.name),track,el("strong",(x.value>0?"+":"")+x.value.toFixed(2)+"%"));chart.append(item)}chart.append(el("small","Missing observations omitted; scale symmetric around zero."));}else chart.append(el("p","No comparable numeric sector returns in this edition."));note.append(el("small","WHAT IT MEANS"),el("h3",str(p.rotation?.verdict)||"Rotation unconfirmed"));line(note,"Interpretation",p.rotation?.why);scene.append(chart,note);n.append(scene);const more=details(n,"All sector drivers, evidence and scenarios · "+rows.length);const grid=el("div",undefined,"ps-recap-sector-detail-grid");for(const x of rows){const card=el("article",undefined,"ps-recap-visual-card");card.append(el("h3",str(x.name)||"Sector"));line(card,"Market observation",x.performance);line(card,"Economic driver",x.drivers);for(const [k,l] of [["valuation","Valuation"],["scenarios","Scenario exposure"],["opportunities","Companies to compare"],["risks","Risks and catalysts"]])line(card,l,x[k]);evidence(card,x.evidence);grid.append(card)}more.append(grid);}
function divergences(root,p){const n=section(root,"03 / Major divergences");const grid=el("div",undefined,"ps-recap-contrast-grid");for(const x of list(p.divergences)){if(!obj(x))continue;const card=el("article",undefined,"ps-recap-visual-card");card.append(el("h3",str(x.name)||"Divergence"));const split=el("div",undefined,"ps-recap-contrast-pair");line(split,"Why it matters",x.why);line(split,"Alternative explanation",x.countercase);card.append(split);line(card,"What resolves it",x.resolution);const more=details(card,"Countercase & affected assets");line(more,"Affected assets",x.assets);evidence(more,x.evidence);grid.append(card)}if(!list(p.divergences).length)grid.append(el("p","No reviewed divergences."));n.append(grid);}
function technical(root,p){const n=section(root,"04 / Technical Watch","Verified observations only; no technical gate for valuation-led real-estate cases.");const host=el("div");n.append(host);mountTradeBrief(host,opportunityRows(p));const grid=el("div",undefined,"ps-recap-technical-grid");const ranked=list(p.opportunities).filter(x=>str(x.technical)).sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity));for(const x of ranked.slice(0,3)){const card=el("article",undefined,"ps-recap-visual-card");card.append(el("span",str(x.ticker),"ps-recap-section-label"),el("h3",str(x.name)));line(card,"Level / technical observation",x.technical);line(card,"Entry",x.entry);line(card,"Invalidation",x.invalidation);grid.append(card)}const context=details(n,"Earlier manual technical commentary");context.append(grid);const all=details(n,"Browse all "+list(p.technicals).length+" technical candidates");records(all,p.technicals,[["direction","1D / 3D / 5D direction"],["zone","Daily / weekly / monthly EMA and SD zone"],["position","Above / below, distance and cross"],["why","Why interesting"],["confirmation","Confirmation / invalidation"],["asOf","Observation date"]]);}
function classificationLine(root,row){const c=businessClassification(row);root.append(el("p",c.sector+" · "+c.industry+" · "+c.theme,"ps-recap-classification"));}
function caseView(root,row){const q=row.marketObservation;const price=q?.status==="SOURCE_DATED"&&Number.isFinite(q.price)?q.currency+" "+q.price.toLocaleString("en-GB",{maximumFractionDigits:3})+" · "+q.asOf:"Quote unavailable";const d=details(root,row.name+" · "+(str(row.ticker)||row.id)+" · "+businessClassification(row).industry+" · "+price+" · "+recommendationState(row));
 classificationLine(d,row);
 if(q){line(d,"Price observation",price+" · not streaming");const pct=x=>Number.isFinite(x)?(x>0?"+":"")+x.toFixed(2)+"%":"—";line(d,"1D / 3D / 5D",pct(q.changePct)+" / "+pct(q.change3dPct)+" / "+pct(q.change5dPct));const url=safeUrl(q.sourceUrl);if(url){const a=el("a","Original market observation");a.href=url;a.rel="noopener noreferrer";a.target="_blank";d.append(a)}}for(const [k,l] of [["researchSector","Research sector"],["sector","Recorded sector"],["industry","Industry"],["theme","Investment theme"],["business","Business and economic exposure"],["why","Why now"],["relationships","Customers, suppliers and peers"],["valuation","Normalised earnings and valuation"],["downside","Bear case and downside"],["upside","Base / bull case"],["entry","Entry conditions"],["technical","Technical context"],["horizon","Investment horizon"],["catalyst","Catalysts"],["invalidation","Invalidation"],["portfolioFit","Portfolio fit and alternatives"],["countercase","Counterargument"],["asOf","Reviewed as of"]])line(d,l,row[k]);
 records(details(d,"Scenario sensitivity"),row.scenarios,[["impact","Conditional impact"],["why","Mechanism"],["trigger","Trigger"],["failure","Failure condition"]]);
 records(details(d,"Hedges and diversification"),row.hedges,[["risk","Risk targeted"],["mechanism","Mechanism"],["cost","Cost / carry"],["failure","When it fails"]]);evidence(d,row.evidence);
 if(recommendationState(row)==="RESEARCH / RECHECK")line(d,"Status","Not a current actionable recommendation; missing or unverified underwriting.");
}
function opportunities(root,p){const n=section(root,"05 / Fundamental Watch & opportunity universe","All available candidates, including incomplete research and discoveries outside the monitored universe.");
 const rows=opportunityRows(p).sort((a,b)=>(Number.isFinite(a.rank)?a.rank:Infinity)-(Number.isFinite(b.rank)?b.rank:Infinity)||a.name.localeCompare(b.name));
 const overview=details(n,"Browse research categories");overview.className+=" ps-pareto-top";
 const highlights=el("div",undefined,"ps-recap-opportunities");for(const x of rows.filter(x=>str(x.why)&&Number.isFinite(x.rank)).slice(0,3)){const card=el("article",undefined,"ps-recap-visual-card");card.append(el("span",str(x.ticker)||x.id,"ps-recap-section-label"),el("h3",x.name),el("p",recommendationState(x),"ps-recap-state"));classificationLine(card,x);const q=x.marketObservation;if(q?.status==="SOURCE_DATED"&&Number.isFinite(q.price))card.append(el("strong",q.currency+" "+q.price.toLocaleString("en-GB",{maximumFractionDigits:3}),"ps-recap-big-number"),el("small","Dated close · "+q.asOf));line(card,"Why now",x.why);if(Number.isFinite(x.entryCheck?.ceiling)&&x.entryCheck.currency===q?.currency)line(card,"Research ceiling",q.currency+" "+x.entryCheck.ceiling+" · "+(x.entryCheck.status==="PRICE_ONLY_PASS"?"Price screen only; underwriting pending":Number.isFinite(x.entryCheck.declineRequiredPct)?x.entryCheck.declineRequiredPct.toFixed(2)+"% further decline required":"Recheck price"));else line(card,"Entry",x.entry);line(card,"Valuation",x.valuation);line(card,"Invalidation",x.invalidation);caseView(card,x);highlights.append(card)}n.append(highlights);const browse=details(n,"Browse all "+rows.length+" candidates · search, filter and sort",false);
 const label=el("label","Search companies, industries, themes or sectors");const input=el("input");input.type="search";input.placeholder="Ticker, company, industry, theme…";label.append(input);browse.append(label);
 const region=el("select");const regions=["All regions",...new Set(rows.map(x=>str(x.region)).filter(Boolean))];for(const item of regions){const option=el("option",item);option.value=item;region.append(option)}const theme=el("select");for(const item of ["All themes",...new Set(rows.map(x=>str(x.theme)).filter(Boolean))]){const option=el("option",item);option.value=item;theme.append(option)}const makeFilter=(key,all)=>{const select=el("select");for(const item of [all,...classificationGroups(rows,key).map(([name])=>name).sort((a,b)=>a.localeCompare(b))]){const option=el("option",item);option.value=item;select.append(option)}select.value=all;return select;};const sector=makeFilter("sector","All sectors"),industry=makeFilter("industry","All industries");const group=el("select");for(const item of ["Ranked list","Group by sector","Group by industry"]){const option=el("option",item);option.value=item;group.append(option)}group.value="Ranked list";const order=el("select");for(const item of ["Research priority","Company A–Z","1D weakest","5D weakest","5D strongest"]){const option=el("option",item);option.value=item;order.append(option)}for(const [l,s] of [["Region",region],["Sector",sector],["Industry",industry],["Theme",theme],["Group",group],["Sort",order]]){const label=el("label",l+" ");label.append(s);browse.append(label)}const status=el("p");status.setAttribute("role","status");const host=el("div",undefined,"ps-recap-grid ps-recap-universe");browse.append(status,host);
 function render(){const q=input.value.toLowerCase().trim();const found=rows.filter(x=>{const c=businessClassification(x);return [x.id,x.ticker,x.name,x.sector,x.theme,c.sector,c.industry,c.theme].map(str).join(" ").toLowerCase().includes(q)&&(region.value==="All regions"||x.region===region.value)&&(theme.value==="All themes"||x.theme===theme.value)&&(sector.value==="All sectors"||c.sector===sector.value)&&(industry.value==="All industries"||c.industry===industry.value)});const num=(x,k)=>Number.isFinite(x.marketObservation?.[k])?x.marketObservation[k]:null;const numeric=(a,b,k,sign)=>{const av=num(a,k),bv=num(b,k);return av===null?bv===null?0:1:bv===null?-1:sign*(av-bv)};if(order.value==="Company A–Z")found.sort((a,b)=>a.name.localeCompare(b.name));if(order.value==="1D weakest")found.sort((a,b)=>numeric(a,b,"changePct",1));if(order.value==="5D weakest")found.sort((a,b)=>numeric(a,b,"change5dPct",1));if(order.value==="5D strongest")found.sort((a,b)=>numeric(a,b,"change5dPct",-1));status.textContent=found.length+" of "+rows.length+" candidates · no display cap";host.replaceChildren();const groupKey=group.value==="Group by sector"?"sector":group.value==="Group by industry"?"industry":null;if(groupKey){const buckets=new Map();for(const row of found){const k=businessClassification(row)[groupKey];if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(row);}for(const [name,members] of buckets){const heading=el("h3",name+" · "+members.length,"ps-recap-class-heading");host.append(heading);for(const row of members)caseView(host,row);}}else for(const r of found)caseView(host,r);if(!found.length)host.append(el("p","No matched candidates in the current edition."))}
 input.addEventListener("input",render);for(const select of [region,sector,industry,theme,group,order])select.addEventListener("change",render);browse.addEventListener("toggle",()=>{if(browse.open&&!host.childNodes.length)render()});status.textContent=rows.length+" candidates available · no display cap";
 overview.append(el("h3","Research categories","ps-recap-class-heading"));for(const [name,count] of classificationGroups(rows,"sector")){const b=el("button",name+" · "+count);b.type="button";b.addEventListener("click",()=>{sector.value=name;industry.value="All industries";region.value="All regions";theme.value="All themes";input.value="";browse.open=true;render();});overview.append(b);}overview.append(el("p","Candidate counts, not portfolio weights. Classification describes primary business exposure; it is not a buy signal or an official industry index.","ps-recap-lead"));
}
function scenarioRisk(root,p){const n=section(root,"Scenario playbook & portfolio risk");const grid=el("div",undefined,"ps-recap-scenario-grid");for(const x of list(p.scenarios)){if(!obj(x))continue;const card=el("article",undefined,"ps-recap-visual-card");card.append(el("h3",str(x.name)||"Scenario"));line(card,"Mechanism",x.mechanism);const flow=el("div",undefined,"ps-recap-flow");line(flow,"Beneficiaries",x.beneficiaries);line(flow,"Vulnerable",x.vulnerable);line(flow,"Response",x.response);card.append(flow);const more=details(card,"Confirmation, countercase and invalidation");line(more,"Supporting view",x.why);line(more,"Counterevidence",x.countercase);line(more,"Leading indicators",x.triggers);line(more,"Invalidation",x.invalidation);grid.append(card)}n.append(grid);const full=details(n,"Full scenario records");records(full,p.scenarios,[["mechanism","Causal chain"],["why","Supporting view"],["countercase","Counterevidence"],["triggers","Leading indicators"],["beneficiaries","Beneficiaries"],["vulnerable","Vulnerable sectors"],["response","Positioning"],["invalidation","Invalidation"]]);records(n,p.hedges,[["risk","Risk targeted"],["mechanism","Hedge mechanism"],["cost","Cost, carry and FX"],["failure","Failure condition"],["response","Portfolio response"]]);line(n,"Portfolio overlap",p.portfolio?.overlap);line(n,"Capital recycling",p.portfolio?.capitalRecycling);line(n,"Broker evidence",p.portfolio?.brokerStatus);}

/** Owner edition only; generic presentation, never a decision filter. */
function observedConditions(root,p,options={}){
 const review=p.watchlistReview||{},m=review.monitoringInstructions||{},rows=m.rows;
 if(!obj(rows))return;
 const entries=Object.entries(rows).filter(([ticker,x])=>/^[A-Z0-9][A-Z0-9.\-]{0,17}$/.test(ticker)&&obj(x));
 if(!entries.length)return;
 const n=section(root,"Current conditions · dated research","Observations first; prior analyst views are optional. No mandatory EMA or framework pass. This edition is not a live quote; shared market feeds update independently.");
 n.id="ps-conditions-first";
 if(typeof window!=="undefined"&&!options.localCopy){const live=el("div");n.append(live);void initOpenTradeBrief(live).catch(()=>{live.textContent="Shared market conditions unavailable; dated research remains below."});}
 const number=(v,d=2)=>Number.isFinite(v)?v.toLocaleString("en-GB",{minimumFractionDigits:d,maximumFractionDigits:d}):"—";
 const pct=(v,suffix="%")=>Number.isFinite(v)?(v>0?"+":"")+number(v)+suffix:"—";
 const money=(v,c)=>Number.isFinite(v)?(str(c)||"")+" "+number(v,Math.abs(v)<10?3:2):"—";
 const table=(host,headers,data)=>{const wrap=el("div");wrap.style.overflowX="auto";const t=el("table");t.style.width="100%";const head=el("thead"),tr=el("tr");headers.forEach(x=>tr.append(el("th",x)));head.append(tr);t.append(head);const body=el("tbody");for(const r of data){const row=el("tr");r.forEach((x,i)=>row.append(el(i===0?"th":"td",x)));body.append(row)}t.append(body);wrap.append(t);host.append(wrap)};
 const frames=x=>list(x.observedLevels??x.levels).filter(obj);
 line(n,"Observation session",str(m.baselineSession)||str(review.asOf)||"Unknown");
 line(n,"Coverage",entries.length+" reviewed names · "+entries.filter(([,x])=>frames(x).some(b=>b.frame==="D")).length+" daily · "+entries.filter(([,x])=>frames(x).some(b=>b.frame==="W")).length+" weekly · "+entries.filter(([,x])=>frames(x).some(b=>b.frame==="M")).length+" monthly (at least one period; not full coverage)");
 const market=details(n,"Market reference levels",true);
 table(market,["Asset","Dated close","1D","3D","5D","Reference levels","Next levels"],Object.entries(m.benchmarks||{}).map(([t,x])=>[t,number(x.price),pct(x.returns?.d1),pct(x.returns?.d3),pct(x.returns?.d5),list(x.support).map(v=>number(v)).join(" / ")||"—",list(x.confirm).map(v=>number(v)).join(" / ")||"—"]));
 const div=details(n,"Matched relative returns (pp)",true);
 table(div,["Pair","1D","3D","5D"],list(m.divergences).map(x=>[str(x.pair),...[0,1,2].map(i=>pct(x.spreadPP?.[i]," pp"))]));
 const credit=details(n,"Dated credit conditions");
 line(credit,"As of",str(m.credit?.asOf)||"Unavailable");
 for(const k of ["HY","IG","BBB","BB"])if(Number.isFinite(m.credit?.[k]))line(credit,k,m.credit[k]+" bps");
 line(credit,"Analyst context",m.credit?.warning);
 const browse=details(n,"All "+entries.length+" stock observations · search",true);
 const search=el("input");search.type="search";search.placeholder="Ticker, company, sector…";search.setAttribute("aria-label","Search stock observations");const count=el("p");count.setAttribute("role","status");const host=el("div");browse.append(search,count,host);
 const universe=new Map(opportunityRows(p).map(x=>[x.ticker,x]));
 function render(){const term=str(search.value).toLowerCase();const found=entries.filter(([ticker])=>{const u=universe.get(ticker)||{};return [ticker,u.name,u.industry,u.sector].map(str).join(" ").toLowerCase().includes(term)});count.textContent=found.length+" of "+entries.length+" reviewed stocks";host.replaceChildren();
 for(const [ticker,x] of found){const r=review.rows?.[ticker]||{},raw=r.raw||{},model=r.model||{},ret=x.returns||{},bands=frames(x),u=universe.get(ticker)||{};const d=details(host,ticker+" · "+money(x.price,x.currency)+" · "+[ret.d1,ret.d3,ret.d5].map(v=>pct(v)).join(" / "));line(d,"Company / sector",[str(u.name),str(u.industry)].filter(Boolean).join(" · "));line(d,"Price session",str(x.asOf)||"Unknown");const source=safeUrl(raw.priceSource);if(source){const a=el("a","Dated price source");a.href=source;a.target="_blank";a.rel="noopener noreferrer";d.append(a)}
 if(bands.length){table(d,["Band","Date","Period close","Lower","EMA","Upper","Position","Prior","Last exit","Price vs lower","Price vs upper"],bands.map(b=>[str(b.frame)+b.period,str(b.asOf),number(b.close),number(b.lower),number(b.ema),number(b.upper),str(b.state)||"—",str(b.priorState)||"—",b.lastExit?[str(b.lastExit.direction),str(b.lastExit.asOf)].filter(Boolean).join(" · "):"—",pct(b.distanceToLowerPct),pct(b.distanceToUpperPct)]));line(d,"Unavailable EMA periods",["D","W","M"].flatMap(f=>[20,50,100,200].filter(k=>!bands.some(b=>b.frame===f&&b.period===k)).map(k=>f+k)).join(", ")||"None");}else line(d,"Technical coverage",raw.techStatus==="VALUATION_ONLY_REAL_ESTATE"?"Valuation only":"Unavailable — no inferred signal");
 const rel=Object.entries(x.relativeSpreadPP||{});if(rel.length)table(d,["Benchmark","1D","3D","5D"],rel.map(([k,v])=>[k,...[0,1,2].map(i=>pct(v?.[i]," pp"))]));
 line(d,"P/E (retained dated source)",number(raw.ttm)+" trailing / "+number(raw.fwd)+" forward"+(Number.isFinite(raw.pffo)?" · P/FFO "+number(raw.pffo):""));const ratio=safeUrl(raw.ratioSource);if(ratio){const a=el("a","Ratio source");a.href=ratio;a.target="_blank";a.rel="noopener noreferrer";d.append(a)}
 if(Number.isFinite(model.base)){table(d,["Subjective scenario","Future value","Implied return"],[["Bear",money(model.bear,x.currency),pct(model.bearReturn)],["Base",money(model.base,x.currency),pct(model.baseReturn)],["Bull",money(model.bull,x.currency),pct(model.bullReturn)]]);line(d,"Assumptions",model.basis);line(d,"Subjective valuation reference",money(x.valuationCeiling,x.currency));}else line(d,"Valuation","Scenario model unavailable");
 const opinion=details(d,"Analyst interpretation · optional");line(opinion,"View",x.analystInterpretation);line(opinion,"Prior stance",x.stance);line(opinion,"Status","Not an order, consensus valuation or mandatory eligibility test.");
 }}
 search.addEventListener("input",render);render();
 const analysts=details(n,"External analyst levels and counterviews · "+list(m.analysts).length,true);
 for(const a of list(m.analysts)){const card=el("article",undefined,"ps-recap-visual-card");card.append(el("h3",str(a.source)+" · "+str(a.asset)));line(card,"Source date",[str(a.date),str(a.timecode),str(a.status)].filter(Boolean).join(" · "));line(card,"Level",Array.isArray(a.level)?a.level.map(v=>number(v)).join(" / "):Number.isFinite(a.level)?number(a.level):"Numeric level not recovered");line(card,"Attributed view",a.view);const url=safeUrl(a.video);if(url){const l=el("a","Original source / timecode");l.href=url;l.target="_blank";l.rel="noopener noreferrer";card.append(l)}analysts.append(card)}
}

export function mountInvestmentIntelligence(page,main,raw,options={}){
 if(!activePages.has(page)||!main||main.querySelector("#ps-investment-intelligence"))return;
 const source=main.querySelector("#ps-investment-intelligence-data");if(source)source.hidden=true;
 const p=readEdition(raw);const root=el("section",undefined,"ps-investment-intelligence");root.id="ps-investment-intelligence";
 const header=el("header",undefined,"ps-recap-intro");header.append(el("p","POWER STACK / INVESTMENT INTELLIGENCE","ps-recap-kicker"),el("h1",({index:"Is this a good time to invest?",ideas:"Investment opportunities",sectors:"Sector rotation & exposure",research:"Market evidence & scenarios",portfolio:"Portfolio risk & allocation",decisions:"Investment decision records",archive:"Research editions & history"})[page]||"Investment intelligence"));root.append(header);
 if(!p){root.append(el("p","No approved manual investment-intelligence edition available. Existing research and decision history remain accessible."));}
 else{header.append(el("p","Manual research edition · "+p.asOf+" · not streaming market data"));if(p.classification?.kind==="CLASSIFICATION_ONLY"){line(header,"Classification-only update","Underlying research as of "+(str(p.classification.researchAsOf)||"unknown")+"; prices, decisions and evidence are unchanged.");line(header,"Taxonomy basis",p.classification.basis);}if(p.marketCoverage){const m=p.marketCoverage;line(header,"Archived edition coverage",m.sourceDated+" / "+m.tracked+" source-dated; "+m.unavailable+" unavailable");line(header,"Archived observation sessions",Object.entries(m.sessionDates||{}).map(([d,n])=>d+": "+n).join(" · "));}
 if(page==="index"){
 const current=el("div",undefined,"ps-recap-fact");current.setAttribute("role","status");current.append(el("p","Checking current Bluebelly coverage…"));header.append(current);
 loadCoverageSummary().then(m=>{if(!current.isConnected)return;current.replaceChildren();if(!m){line(current,"Current Bluebelly coverage","Unavailable or not verified. Archived counts above are not current.");return;}
 const c=m.coverage,q=m.quality;line(current,"Bluebelly coverage",c.sourceDated+" / "+c.tracked+" source-dated; "+c.unavailable+" unavailable");
 line(current,"Observation sessions",Object.entries(m.sessionDates).sort(([a],[b])=>a.localeCompare(b)).map(([d,n])=>d+": "+n).join(" · "));
 line(current,"US completed-session freshness",q.latestUs+" / "+c.US+" on "+q.expectedUsSession+" · "+q.behindUs+" behind · "+q.unavailableUs+" unavailable");
 line(current,"Local markets",q.datedLocal+" dated; exchange-calendar freshness not verified");
 line(current,"Coverage checked",m.generatedAt+" · market monitor "+m.monitorUpdatedAt+" · delayed observations, not streaming");
 });
 }
 if(["index","ideas","research"].includes(page))observedConditions(root,p,options);
 if(page==="index"){macro(root,p);sectors(root,p);divergences(root,p);technical(root,p);opportunities(root,p);}
 if(page==="sectors"){sectors(root,p);opportunities(root,p);scenarioRisk(root,p)}
 if(page==="ideas"){opportunities(root,p);technical(root,p)}
 if(page==="portfolio"){scenarioRisk(root,p)}
 if(page==="research"){divergences(root,p);scenarioRisk(root,p);opportunities(root,p)}
 if(page==="decisions"){opportunities(root,p);scenarioRisk(root,p)}
 if(page==="archive"){macro(root,p);records(root,p.history,[["asOf","Edition"],["verdict","Verdict"],["why","What changed"]]);}
 }
 const target=page==="index"?main.querySelector("#action-log")||main:main;
 if(page==="index"&&target!==main){target.prepend(root);const war=main.querySelector("#war-room");if(war&&p){const w=el("section",undefined,"ps-investment-intelligence");w.id="ps-war-intelligence";scenarioRisk(w,p);war.append(w);}}else if(page==="portfolio"){target.append(root);}else target.prepend(root);
}
