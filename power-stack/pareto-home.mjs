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
export function projectEdition(p,tracker=[]){
 if(!p||p.contract!=="ps-investment-intelligence/1"||!validDate(p.asOf))return null;
 const decisions=list(p.decisionWatch).filter(x=>x&&validTicker(x.ticker)&&["BUY","SELL","CONSIDER"].includes(x.group)).map(x=>({ticker:x.ticker,group:x.group,condition:clean(x.condition,220),summary:clean(x.summary,600),watch:clean(x.watch,200),asOf:clean(x.asOf,50)}));
 const charts=list(p.manualChartWatch).filter(x=>x&&validTicker(x.ticker)&&x.status==="RESEARCH_ONLY").map(x=>({ticker:x.ticker,name:clean(x.name,160),stance:clean(x.stance,180),reference:finite(x.reference)?x.reference:null,referenceLabel:clean(x.referenceLabel,120),currency:clean(x.currency,8)||"USD",momentum:finite(x.momentum)&&x.momentum>=0&&x.momentum<=100?x.momentum:null,momentumFrame:clean(x.momentumFrame,12),support:levels(x.support),confirm:levels(x.confirm),upside:levels(x.upside),why:clean(x.why),trigger:clean(x.trigger),risk:clean(x.risk),asOf:clean(x.asOf,50),source:clean(x.source,180),status:"RESEARCH_ONLY"}));
 const byTicker=new Map();
 // Stored minimal snapshots use the same shape as projected current editions.
 for(const x of [...list(p.universe),...list(p.opportunities),...list(p.watchlist),...list(tracker)]){
  if(!x||!validTicker(x.ticker))continue;
  const prev=byTicker.get(x.ticker)||{ticker:x.ticker};
  const q=x.marketObservation||x.quote||{};
  const quote=q.status==="SOURCE_DATED"&&finite(q.price)&&q.price>0&&validDate(q.asOf)?{status:"SOURCE_DATED",price:q.price,currency:clean(q.currency,8),asOf:q.asOf}:prev.quote;
  byTicker.set(x.ticker,{ticker:x.ticker,name:clean(x.name,150)||prev.name||x.ticker,theme:clean(x.theme,100)||prev.theme||"",quote});
 }
 for(const x of charts){const prev=byTicker.get(x.ticker)||{ticker:x.ticker};byTicker.set(x.ticker,{...prev,name:x.name||prev.name||x.ticker});}
 for(const d of decisions)if(!byTicker.has(d.ticker))byTicker.set(d.ticker,{ticker:d.ticker,name:d.ticker});
 const priority=new Map(decisions.map((d,i)=>[d.ticker,i]));
 const watchlist=[...byTicker.values()].sort((a,b)=>(priority.get(a.ticker)??999)-(priority.get(b.ticker)??999)||a.ticker.localeCompare(b.ticker));
 return {contract:p.contract,asOf:p.asOf,decisionWatch:decisions,manualChartWatch:charts,watchlist,macro:{verdict:clean(p.macro?.verdict,180),why:clean(p.macro?.why,600),sourceAsOf:clean(p.macro?.sourceAsOf||p.watchlistReview?.asOf,60)}};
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
export function chartMap(parent,c){
 const domain=levelScale(c);if(!domain)return;
 const panel=add(parent,"div",undefined,"pp-level-map");
 const head=add(panel,"div",undefined,"pp-map-head");
 add(head,"small","PRICE MAP · "+(c.asOf||"undated"));if(finite(c.reference))add(head,"strong",cash(c,c.reference));
 const x=v=>12+276*(v-domain.low)/(domain.high-domain.low);
 const svg=svgNode("svg",{viewBox:"0 0 300 56",role:"img","aria-label":"Price map: chart reference, support, confirmation and further levels",class:"pp-level-svg"});
 const title=svgNode("title");title.textContent="Dated chart reference; lower and upper levels shown on a linear price scale, not a live quote.";svg.append(title);
 svg.append(svgNode("rect",{x:12,y:24,width:276,height:8,rx:4,fill:"#e4e7e0"}));
 for(const [key,color,y] of [["support","#367b51",32],["confirm","#b17a2a",18],["upside","#4e71b5",10]]){
   const marks=levels(c[key]).sort((a,b)=>a-b);
   for(const v of marks)svg.append(svgNode("line",{x1:x(v),x2:x(v),y1:y,y2:45,stroke:color,"stroke-width":2.6,"stroke-linecap":"round"}));
 }
 if(finite(c.reference)){svg.append(svgNode("line",{x1:x(c.reference),x2:x(c.reference),y1:4,y2:49,stroke:"#232821","stroke-width":2,"stroke-dasharray":"3 2"}),svgNode("circle",{cx:x(c.reference),cy:28,r:5.5,fill:"#232821",stroke:"#fff","stroke-width":1.5}));}
 panel.append(svg);
 const legend=add(panel,"div",undefined,"pp-level-key");
 for(const [key,label] of [["support","Support"],["confirm","Confirm / EMA"],["upside","Further levels"]]){
  const v=levels(c[key]).sort((a,b)=>a-b);if(!v.length)continue;
  const row=add(legend,"div");add(row,"b",label,"pp-level-"+key);add(row,"span",v.map(n=>cash(c,n)).join(" / "));
 }
 const nearest=levels(c.support).filter(v=>finite(c.reference)&&v<c.reference).sort((a,b)=>b-a)[0];
 const above=[...levels(c.confirm),...levels(c.upside)].filter(v=>finite(c.reference)&&v>c.reference).sort((a,b)=>a-b)[0];
 if(nearest||above)add(panel,"small",[nearest?"To nearby support "+delta(c.reference,nearest):"",above?"To next upper level "+delta(c.reference,above):""].filter(Boolean).join(" · "),"pp-map-note");
 if(finite(c.momentum)){
   const m=add(panel,"div",undefined,"pp-momentum"),label=add(m,"div",undefined,"pp-momentum-label");
   add(label,"span",(c.momentumFrame||"")+" Stoch RSI D");add(label,"strong",fmt(c.momentum)+(c.momentum>=80?" · Overbought":c.momentum<=20?" · Oversold":" · Neutral"));
   const meter=add(m,"meter");meter.min=0;meter.max=100;meter.low=20;meter.high=80;meter.optimum=50;meter.value=c.momentum;meter.setAttribute("aria-label","Stochastic RSI D "+fmt(c.momentum)+" out of 100; momentum, not probability");
 }
 add(panel,"small","Dated chart mark, not a live quote or probability.","pp-map-note");
}
function chartDetails(parent,c){
 const d=add(parent,"details",undefined,"pp-detail");add(d,"summary","Levels & reasoning");
 if(finite(c.reference))add(d,"p",(c.referenceLabel||"Chart reference")+": "+cash(c,c.reference)+" · not a verified close");
 for(const [label,k] of [["Support","support"],["Confirmation / EMA","confirm"],["Further levels","upside"]])if(c[k]?.length)add(d,"p",label+": "+c[k].map(v=>cash(c,v)).join(" / "));
 for(const [label,k] of [["Why","why"],["Confirm","trigger"],["Risk","risk"]])if(c[k]){const p=add(d,"p");add(p,"strong",label+" · ");p.append(document.createTextNode(c[k]));}
 add(d,"small",[c.asOf,c.source].filter(Boolean).join(" · "));
}
export function renderDesk(host,p,mode){
 host.replaceChildren();
 if(!p){add(host,"h1","Your investment desk");add(host,"p","No saved research edition. Open the latest private research, or view public market data in Bluebelly.");return;}
 const header=add(host,"header",undefined,"pp-heading");add(header,"p","POWER STACK / DECISION DESK","pp-kicker");add(header,"h1","What to do next.");
 add(header,"p",(mode==="owner"?"Latest owner edition":"Saved browser copy · not automatically refreshed")+" · "+localDate(p.asOf),"pp-muted");
 const d=add(host,"section",undefined,"pp-panel");d.id="pp-decisions";add(d,"h2","Buy / Sell / Consider");
 const charts=new Map(p.manualChartWatch.map(x=>[x.ticker,x]));
 const grid=add(d,"div",undefined,"pp-board");
 for(const [group,title,sub] of [["BUY","Buy","Conditional candidates"],["SELL","Sell","If held; conditional"],["CONSIDER","Consider","Wait or investigate"]]){
  const col=add(grid,"section",undefined,"pp-col");col.dataset.group=group;
  add(col,"h3",title);add(col,"small",sub);
  const rows=p.decisionWatch.filter(x=>x.group===group);
  if(!rows.length)add(col,"p","None recorded.","pp-muted");
  for(const x of rows){const item=add(col,"article",undefined,"pp-item");add(item,"h4",x.ticker);if(x.condition)add(item,"p",x.condition,"pp-condition");if(x.summary)add(item,"p",x.summary);const c=charts.get(x.ticker);if(c){chartMap(item,c);if(c.trigger){const gate=add(item,"div",undefined,"pp-gate");add(gate,"strong","ENTRY / REVIEW CONDITION");add(gate,"span",c.trigger);}chartDetails(item,c);}}
 }
 add(d,"small","Research views, not orders. Dated chart marks are not live prices.");
 const w=add(host,"section",undefined,"pp-panel");w.id="pp-watchlist";add(w,"h2","Watchlist");const tools=add(w,"div",undefined,"pp-tools");const search=add(tools,"input");search.type="search";search.placeholder="Search ticker or company";search.setAttribute("aria-label","Search watchlist");const count=add(tools,"small");count.setAttribute("role","status");const rows=add(w,"div",undefined,"pp-watch-rows");let expanded=false;
 const more=button(w,"Show all tracked names",()=>{expanded=!expanded;paint();});
 const decisionMap=new Map(p.decisionWatch.map(x=>[x.ticker,x]));
 function paint(){const term=search.value.trim().toLowerCase();const found=p.watchlist.filter(x=>[x.ticker,x.name,x.theme].join(" ").toLowerCase().includes(term));const shown=expanded||term?found:found.slice(0,12);rows.replaceChildren();
  for(const x of shown){const row=add(rows,"article",undefined,"pp-watch-row");const name=add(row,"div");add(name,"strong",x.ticker);add(name,"small",x.name||x.ticker);const decision=decisionMap.get(x.ticker);const c=charts.get(x.ticker);const right=add(row,"div");add(right,"span",decision?decision.group+" · "+(decision.watch||decision.condition):"Monitor","pp-watch-state");if(x.quote)add(right,"small",x.quote.currency+" "+fmt(x.quote.price)+" · "+x.quote.asOf);else add(right,"small","Dated quote unavailable");if(c){if(!decision||term||expanded)chartMap(right,c);chartDetails(right,c);}}
  count.textContent=shown.length+" / "+found.length+" matching";more.hidden=Boolean(term)||found.length<=12;more.textContent=expanded?"Show priority names":"Show all tracked names";
 }
 search.addEventListener("input",paint);paint();
 const r=add(host,"section",undefined,"pp-panel");r.id="pp-research";add(r,"h2","Market context");add(r,"strong",p.macro.verdict||"No verified macro verdict");if(p.macro.why)add(r,"p",p.macro.why);add(r,"small","Underlying research date: "+(p.macro.sourceAsOf||"Not supplied")+". No live macro score inferred.");
 const nav=add(r,"nav",undefined,"pp-links");link(nav,"Bluebelly market data","https://bluebelly-desk.vercel.app/");link(nav,"Research archive","index.html?legacy=1&owner=1");link(nav,"Portfolio / holdings","portfolio.html");link(nav,"Idea tracker","ideas.html");
}
export async function mountParetoHome({url,key,explicitUnlock=false}){
 if(location.protocol!=="https:"||location.hostname!=="clydigital.github.io"||!location.pathname.startsWith("/power-stack/"))return;
 if(!document.querySelector("[data-pp-style]")){const style=el("link");style.rel="stylesheet";style.href="./pareto-home.css?v=20261203-levels1";style.setAttribute("data-pp-style","");document.head.append(style);}
 document.getElementById("pp-loading")?.remove();
 document.body.classList.add("ps-pareto-home");document.body.classList.remove("ps-open-mode","ps-auth-pending","ps-fin-pulse");
 for(const id of ["ps-open-overview","gate-panel","site-header","private-main"]){const n=document.getElementById(id);if(n)n.hidden=true;}
 const root=el("main",undefined,"pp-home");root.id="pp-home";document.body.prepend(root);
 const nav=add(root,"nav",undefined,"pp-nav");link(nav,"POWER STACK","index.html");const navlinks=add(nav,"div",undefined,"pp-navlinks");link(nav,"Decisions","#pp-decisions");link(nav,"Watchlist","#pp-watchlist");link(nav,"Research","#pp-research");
 const controls=add(root,"div",undefined,"pp-controls");const actions=add(controls,"div");const status=add(controls,"p",undefined,"pp-muted");status.setAttribute("role","status");
 const host=add(root,"div");const footer=add(root,"footer",undefined,"pp-footer");link(footer,"Bluebelly market data","https://bluebelly-desk.vercel.app/");link(footer,"Research archive","index.html?legacy=1&owner=1");link(footer,"Portfolio","portfolio.html");
 let db=null,owner=null,current=null,epoch=0,busy=false;
 const clearCache=()=>{try{localStorage.removeItem(CACHE);localStorage.removeItem(OLD);}catch{}};
 function publicView(msg){owner=null;current=null;let p=null;try{p=readSnapshot(localStorage);}catch{}renderDesk(host,p,"local");actions.replaceChildren();button(actions,"Open latest research",()=>void connect(true));if(p)button(actions,"Remove saved copy",()=>{clearCache();publicView("Saved copy removed.");});status.textContent=msg||(p?"Saved copy is read-only. Open latest research to refresh.":"Public view. Protected research requires the owner session.");}
 function ownerView(p,trackerUnavailable){current=p;renderDesk(host,p,"owner");actions.replaceChildren();button(actions,"Refresh",()=>void connect(false));button(actions,"Save offline copy",()=>{try{localStorage.setItem(CACHE,JSON.stringify(p));status.textContent="Saved in this browser. Anyone using this browser profile can read it.";}catch{status.textContent="Browser storage unavailable; no copy saved.";}});button(actions,"Sign out",async()=>{epoch++;clearCache();publicView("Signing out…");try{await db.auth.signOut();publicView("Signed out.");}catch{publicView("Sign-out request failed; reload to recheck session.");}});status.textContent=trackerUnavailable?"Latest research loaded. Separate idea tracker unavailable; edition watchlist retained.":"Latest private research loaded. Save offline only on a trusted device.";}
 async function connect(interactive){
  if(busy)return;busy=true;const attempt=++epoch;status.textContent="Checking owner session…";
  try{
   if(!db){if(!key.startsWith("sb_publishable_"))throw Error("Missing public key");const {createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.1/+esm");db=createClient(url,key,{auth:{flowType:"pkce",detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}});db.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"||owner&&session?.user?.id&&session.user.id!==owner){epoch++;clearCache();publicView("Owner session ended.");}});}
   const {data:{session}={},error}=await db.auth.getSession();if(error)throw error;
   if(!session?.access_token||!session.user?.id){if(interactive){sessionStorage.setItem("power-stack-target","index");const {error}=await db.auth.signInWithOAuth({provider:"google",options:{redirectTo:"https://clydigital.github.io/power-stack/portfolio.html"}});if(error)throw error;status.textContent="Opening Google sign-in…";}else publicView();return;}
   const id=session.user.id;
   const [identity,access]=await Promise.all([db.auth.getUser(session.access_token),db.from("power_stack_owner_snapshots").select("owner_user_id,legacy_source_retired").eq("owner_user_id",id).limit(1).maybeSingle()]);
   if(attempt!==epoch)return;
   if(identity.error||identity.data?.user?.id!==id||identity.data?.user?.app_metadata?.provider!=="google"||access.error||access.data?.owner_user_id!==id||access.data?.legacy_source_retired!==true){publicView("Owner access could not be verified. Protected research remains locked.");return;}
   owner=id;
   const [edition,tracker]=await Promise.all([db.from("power_stack_intelligence_editions").select("edition_as_of,payload").eq("owner_user_id",id).order("edition_as_of",{ascending:false}).limit(1).maybeSingle(),db.from("power_stack_idea_tracker").select("ticker,name").eq("owner_user_id",id)]);
   if(attempt!==epoch||owner!==id)return;
   const p=edition.error?null:projectEdition(edition.data?.payload,tracker.error?[]:tracker.data);
   if(!p){publicView("Latest private edition unavailable. Any displayed saved copy is dated and separate.");return;}
   ownerView(p,Boolean(tracker.error));if(/^#pp-(decisions|watchlist|research)$/.test(location.hash))requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
  }catch(e){if(attempt===epoch)publicView("Session or research unavailable. Retry Open latest research; saved copies remain dated.");}
  finally{busy=false;}
 }
 publicView();void connect(explicitUnlock);
}
