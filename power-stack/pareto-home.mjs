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
// A compact vertical price ladder; all source levels remain in the expandable detail.
export function compactLevels(c){
 const r=c.reference, supports=levels(c.support).sort((a,b)=>a-b), confirms=levels(c.confirm).sort((a,b)=>a-b), targets=levels(c.upside).sort((a,b)=>a-b);
 const below=supports.filter(v=>!finite(r)||v<r), upper=[...new Set([...confirms,...targets])].filter(v=>!finite(r)||v>r).sort((a,b)=>a-b);
 const picked=[];
 if(below.length) picked.push({value:below.at(-1),type:"support",label:"Support"});
 if(below.length>1&&below[0]!==below.at(-1))picked.push({value:below[0],type:"support",label:"Deeper support"});
 if(finite(r)&&r>0)picked.push({value:r,type:"reference",label:"Chart mark"});
 if(upper.length)picked.push({value:upper[0],type:targets.includes(upper[0])?"upside":"confirm",label:targets.includes(upper[0])?"Further level":"Next upper level"});
 const further=upper.at(-1);
 if(upper.length>1&&further!==upper[0])picked.push({value:further,type:targets.includes(further)?"upside":"confirm",label:"Further level"});
 return picked.sort((a,b)=>b.value-a.value);
}
export function chartMap(parent,c){
 const marks=compactLevels(c);if(!marks.length)return;
 const domain=levelScale({reference:c.reference,support:marks.filter(x=>x.type==="support").map(x=>x.value),confirm:marks.filter(x=>x.type==="confirm").map(x=>x.value),upside:marks.filter(x=>x.type==="upside").map(x=>x.value)});if(!domain)return;
 const panel=add(parent,"div",undefined,"pp-level-map pp-vertical-map");
 const body=add(panel,"div",undefined,"pp-visual-pair");
 const svg=svgNode("svg",{viewBox:"0 0 220 132",role:"img","aria-label":"Vertical price ladder, higher prices at top. Dated chart mark, not live.",class:"pp-vertical-svg"});
 const title=svgNode("title");title.textContent="Higher prices are above lower prices. Labels are spaced for legibility; ticks use a linear price scale.";svg.append(title);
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
 if(finite(c.momentum)){
   const m=add(body,"div",undefined,"pp-vertical-momentum");
   add(m,"small",(c.momentumFrame||"")+" Stoch RSI D");
   const gauge=svgNode("svg",{viewBox:"0 0 46 110",class:"pp-momentum-svg",role:"img","aria-label":"Stochastic RSI D "+fmt(c.momentum)+" out of 100"});
   gauge.append(svgNode("rect",{x:18,y:5,width:10,height:100,rx:4,fill:"#e2e6e1"}),svgNode("rect",{x:18,y:5,width:10,height:20,rx:3,fill:"#e4bd8b"}),svgNode("rect",{x:18,y:85,width:10,height:20,rx:3,fill:"#a6c6d9"}));
   const yy=105-c.momentum;
   gauge.append(svgNode("line",{x1:11,x2:35,y1:yy,y2:yy,stroke:"#202b38","stroke-width":2.5}),svgNode("circle",{cx:23,cy:yy,r:4,fill:"#202b38"}));
   for(const [v,yy] of [[80,25],[20,85]]){const t=svgNode("text",{x:0,y:yy+3,"font-size":9,fill:"#657067"});t.textContent=String(v);gauge.append(t);}
   m.append(gauge);add(m,"strong",fmt(c.momentum));add(m,"small",c.momentum>=80?"Overbought":c.momentum<=20?"Oversold":"Neutral");
 }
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
   const c=charts.get(x.ticker),head=add(item,"div",undefined,"pp-stock-head");
   add(head,"h4",x.ticker);add(head,"span",x.group==="BUY"?"Buy candidate":x.group==="SELL"?"Sell review":"Consider","pp-stock-state");
   if(x.condition)add(item,"p",x.condition,"pp-condition");
   if(c)chartMap(item,c);
   if(x.watch)add(item,"p",x.watch,"pp-quick-levels");
   const det=add(item,"details",undefined,"pp-detail pp-stock-details");add(det,"summary","Conditions & reasoning");
   if(x.summary)add(det,"p",x.summary);
   if(c)chartDetails(det,c);
  }
 }
 paintBoard();
 add(d,"small","Chart marks are dated, not live. Buy and sell are conditional research views, not orders.");
 const w=add(host,"section",undefined,"pp-panel");w.id="pp-watchlist";add(w,"h2","Watchlist");const tools=add(w,"div",undefined,"pp-tools");const search=add(tools,"input");search.type="search";search.placeholder="Search ticker or company";search.setAttribute("aria-label","Search watchlist");const count=add(tools,"small");count.setAttribute("role","status");const rows=add(w,"div",undefined,"pp-watch-rows");let expanded=false;
 const more=button(w,"Show all tracked names",()=>{expanded=!expanded;paint();});
 const decisionMap=new Map(p.decisionWatch.map(x=>[x.ticker,x]));
 function paint(){const term=search.value.trim().toLowerCase();const found=p.watchlist.filter(x=>[x.ticker,x.name,x.theme].join(" ").toLowerCase().includes(term));const shown=expanded||term?found:found.slice(0,12);rows.replaceChildren();
  for(const x of shown){const row=add(rows,"article",undefined,"pp-watch-row");const name=add(row,"div");add(name,"strong",x.ticker);add(name,"small",x.name||x.ticker);const decision=decisionMap.get(x.ticker);const c=charts.get(x.ticker);const right=add(row,"div");add(right,"span",decision?decision.group+" · "+(decision.watch||decision.condition):"Monitor","pp-watch-state");if(x.quote)add(right,"small",x.quote.currency+" "+fmt(x.quote.price)+" · "+x.quote.asOf);else add(right,"small","Dated quote unavailable");if(c){const more=add(right,"details",undefined,"pp-detail");add(more,"summary","Chart & conditions");chartMap(more,c);chartDetails(more,c);}}
  count.textContent=shown.length+" / "+found.length+" matching";more.hidden=Boolean(term)||found.length<=12;more.textContent=expanded?"Show priority names":"Show all tracked names";
 }
 search.addEventListener("input",paint);paint();
 const r=add(host,"section",undefined,"pp-panel");r.id="pp-research";add(r,"h2","Market context");add(r,"strong",p.macro.verdict||"No verified macro verdict");if(p.macro.why)add(r,"p",p.macro.why);add(r,"small","Underlying research date: "+(p.macro.sourceAsOf||"Not supplied")+". No live macro score inferred.");
 const nav=add(r,"nav",undefined,"pp-links");link(nav,"Bluebelly market data","https://bluebelly-desk.vercel.app/");link(nav,"Research archive","index.html?legacy=1&owner=1");link(nav,"Portfolio / holdings","portfolio.html");link(nav,"Idea tracker","ideas.html");
}
export async function mountParetoHome({url,key,explicitUnlock=false}){
 if(location.protocol!=="https:"||location.hostname!=="clydigital.github.io"||!location.pathname.startsWith("/power-stack/"))return;
 if(!document.querySelector("[data-pp-style]")){const style=el("link");style.rel="stylesheet";style.href="./pareto-home.css?v=20261203-vertical2";style.setAttribute("data-pp-style","");document.head.append(style);}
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
