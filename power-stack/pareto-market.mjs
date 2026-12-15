// Pareto is the canonical owner-only market intelligence store.
// No writes, provider requests, legacy hosting or public raw-data export.
const finite=Number.isFinite;
const list=x=>Array.isArray(x)?x:[];
const day=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&finite(Date.parse(x+"T00:00:00Z"))&&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;
const symbol=x=>typeof x==="string"&&/^[A-Z][A-Z0-9.-]{0,14}$/.test(x);
const source="https://massive.com/docs/rest/stocks/aggregates/daily-market-summary";
const technicalSource="https://twelvedata.com/docs#time-series";
const validClock=(x,now)=>typeof x==="string"&&finite(Date.parse(x))&&Date.parse(x)<=+now;
const price=x=>finite(x)&&x>0;
const move=x=>finite(x)?x:null;
export function projectParetoMarket(row,now=new Date()){
 const s=row?.snapshot,session=s?.expectedSession;
 if(!Number.isSafeInteger(row?.revision)||row.revision<1||s?.version!==1||s.hostedScope!=="MARKET_AND_OFFICIAL"||!validClock(row.committed_at,now)||!validClock(s.generatedAt,now)||!day(session)||session>now.toISOString().slice(0,10)||+now-Date.parse(session+"T00:00:00Z")>8*86400000||!Array.isArray(s.rows)||s.rows.length>100)return null;
 const keys=new Set(),rows=[];
 for(const x of s.rows){if(!symbol(x?.symbol)||keys.has(x.symbol))return null;keys.add(x.symbol);}
 const b=s.bulkMarket,bulkSeen=new Set();
 if(b?.sourceUrl===source&&b.session===session&&Array.isArray(b.rows)&&b.rows.length<=250)for(const x of b.rows){
  if(!symbol(x?.symbol)||bulkSeen.has(x.symbol))return null;
  bulkSeen.add(x.symbol);keys.add(x.symbol);
  if(x.status==="COMPLETED_CLOSE"&&x.session===session&&price(x.close)){
   const sessions=list(b.sessions).slice(0,4).reverse(),points=list(x.closeHistory);
   const validPath=sessions.length===4&&sessions.every((d,i)=>day(d)&&(!i||d>sessions[i-1]))&&sessions[3]===session&&points.length===4&&points.every((p,i)=>p?.date===sessions[i]&&price(p.close))&&points[3].close===x.close&&finite(x.returns?.["3"])&&Math.abs(100*(x.close/points[0].close-1)-x.returns["3"])<1e-7;
   rows.push({ticker:x.symbol,currency:"USD",status:"CLOSED",close:x.close,sessionDate:session,changePct:move(x.returns?.["1"]),change3dPct:move(x.returns?.["3"]),change5dPct:move(x.returns?.["5"]),sourceUrl:source,sourceName:"Pareto · Massive completed close (unadjusted)",quoteAuthority:"PARETO",technicals:null,closeHistory:validPath?points.map(p=>({date:p.date,close:p.close})):[]});
  }
 }
 const technicalRows=[],technicalSeen=new Set();
 const priority=new Set(["MWA","PNR","AMZN","GOOGL","CI","MAA","PANW","FTNT","CRWD"]);
 // Compact priority rows are emitted by Pareto's existing analyzeHistory
 // pipeline. They have no retest/cross-event contract; expose measurements
 // only, never manufacture a complete scan or an execution signal.
 const compact=list(s.sharedHistoryRows);
 const candidates=[...s.rows.map(x=>({x,compact:false})),...(compact.length<=priority.size?compact.filter(x=>priority.has(x?.symbol)&&keys.has(x.symbol)).map(x=>({x,compact:true})):[])];
 for(const {x,compact} of candidates){
  if(technicalSeen.has(x.symbol))continue;
  const quality=x.scan?.recentSessionQuality,validHistory=(compact||x.status==="INDICATIVE")&&x.session===session&&price(x.price)&&x.sourceUrl===technicalSource&&x.scan?.asOf===session&&(compact?(x.scan.method===undefined||x.scan.method==="FIRST_CLOSE_EMA_ROLLING_CLOSE_POPULATION_SD"):x.scan.method==="FIRST_CLOSE_EMA_ROLLING_CLOSE_POPULATION_SD")&&quality?.status==="VERIFIED"&&quality.expectedSession===session&&Array.isArray(quality.missingSessions)&&!quality.missingSessions.length&&Array.isArray(quality.unexpectedSessions)&&!quality.unexpectedSessions.length;
  if(!validHistory)continue;
  const m=list(x.momentum).find(y=>y.frame==="D"&&y.status==="INDICATIVE"&&y.asOf===session&&finite(y.d)&&y.d>=0&&y.d<=100);
  const measurements=compact?list(x.scan.observations).filter(o=>["D","W","M"].includes(o?.frame)&&[20,50,100,200].includes(o.period)&&o.asOf===session&&["READY","SHORT_WARMUP"].includes(o.warmup)&&Number.isSafeInteger(o.sampleCount)&&o.sampleCount>=o.period&&(o.warmup!=="READY"||o.sampleCount>=5*o.period)&&price(o.ema)&&finite(o.lower)&&finite(o.upper)&&o.lower<=o.ema&&o.ema<=o.upper&&o.multiplier===(o.period<=50?1:o.period===100?.5:.25)).map(o=>({frame:o.frame,period:o.period,asOf:o.asOf,ema:o.ema,lower:o.lower,upper:o.upper,multiplier:o.multiplier,warmup:o.warmup,sampleCount:o.sampleCount})):null;
  if(compact&&!m&&!measurements.length)continue;
  technicalSeen.add(x.symbol);
  technicalRows.push({ticker:x.symbol,company:x.symbol,region:"US",currency:"USD",timeZone:"America/New_York",status:"SOURCE_DATED",asOf:session,price:x.price,changePct:move(x.returns?.["1"]),change3dPct:move(x.returns?.["3"]),change5dPct:move(x.returns?.["5"]),sourceUrl:technicalSource,sourceName:"Pareto · Twelve Data completed history (indicative)",emaScan:compact?null:x.scan,emaMeasurements:measurements,sessionFreshness:"SNAPSHOT_SESSION_ONLY",oscillator:m?{ticker:x.symbol,value:m.d,frame:"1D",asOf:session,source:"Pareto · Twelve Data"}:null});
 }
 // The newer owner-only universe contains provisional close-bridge measurements.
 // They are observations, not native scans or evidence of crosses/holds.
 const universe=s.universeDaily,universeRows=list(universe?.rows);
 const dailyCounts=new Map();for(const u of universeRows)dailyCounts.set(u?.symbol,(dailyCounts.get(u?.symbol)||0)+1);
 const closes=new Map(rows.map(r=>[r.ticker,r]));
 if(universe?.session===session&&universeRows.length<=250)for(const u of universeRows){
  const t=u?.symbol,q=closes.get(t);
  if(!keys.has(t)||dailyCounts.get(t)!==1||u.session!==session||!["NATIVE_HISTORY","PROVISIONAL_CLOSE_BRIDGE"].includes(u.basis)||!price(u.technicalClose)||(!q&&u.basis!=="NATIVE_HISTORY")||(q&&Math.abs(u.technicalClose-q.close)>Math.max(.011,q.close*1e-7)))continue;
  if(u.basis==="NATIVE_HISTORY"?u.historySession!==session:!day(u.historySession)||u.historySession>=session)continue;
  const bands=list(u.bands),measurements=[20,50].flatMap(period=>{
   const matches=bands.filter(b=>b?.frame==="D"&&b.period===period),b=matches.length===1?matches[0]:null;
   if(!b||b.anchorDay!==session||!["READY","SHORT_WARMUP"].includes(b.warmup)||!Number.isSafeInteger(b.sampleCount)||b.sampleCount<period||b.warmup==="READY"&&b.sampleCount<5*period||![b.lower,b.ema,b.upper].every(price)||b.lower>b.ema||b.ema>b.upper)return [];
   return [{frame:"D",period,asOf:session,anchorDay:session,ema:b.ema,lower:b.lower,upper:b.upper,multiplier:1,warmup:b.warmup,sampleCount:b.sampleCount,band:u.technicalClose<b.lower?"below_lower":u.technicalClose>b.upper?"above_upper":"inside",side:u.technicalClose<b.ema?"below":u.technicalClose>b.ema?"above":"at",distancePct:100*(u.technicalClose/b.ema-1)}];
  });
  if(!measurements.length)continue;
  const provisional=u.basis==="PROVISIONAL_CLOSE_BRIDGE",label=provisional?"Pareto · provisional close bridge; adjustment parity unverified":"Pareto · native daily history";
  const existing=technicalRows.find(r=>r.ticker===t);
  if(existing){existing.dailyLevels=measurements;existing.dailyBasis=u.basis;existing.dailySource=label;existing.dailyPrice=u.technicalClose;continue;}
  const m=u.dailyStochRsi,d=m?.asOf===session&&finite(m.d)&&m.d>=0&&m.d<=100?m.d:null;
  technicalSeen.add(t);
  technicalRows.push({ticker:t,company:t,region:"US",currency:"USD",status:"SOURCE_DATED",asOf:session,price:u.technicalClose,changePct:q?.changePct??null,change3dPct:q?.change3dPct??null,change5dPct:q?.change5dPct??null,sourceUrl:provisional?source:technicalSource,sourceName:label,emaScan:null,emaMeasurements:null,dailyLevels:measurements,dailyBasis:u.basis,dailySource:label,dailyPrice:u.technicalClose,sessionFreshness:provisional?"PROVISIONAL_CLOSE_BRIDGE":"SNAPSHOT_SESSION_ONLY",oscillator:d===null?null:{ticker:t,value:d,frame:"1D",asOf:session,source:label}});
 }
 return {revision:row.revision,session,generatedAt:s.generatedAt,rows,technicalRows,tracked:[...keys],coverage:{prices:rows.length,technicals:technicalRows.length,total:keys.size,provisionalDaily:technicalRows.filter(r=>r.dailyBasis==="PROVISIONAL_CLOSE_BRIDGE").length,nativeDaily:technicalRows.filter(r=>r.dailyBasis==="NATIVE_HISTORY").length}};
}
export async function loadParetoMarket(db,ownerId,now=new Date()){
 if(!db||typeof ownerId!=="string"||!ownerId)return null;
 try{const {data,error}=await db.from("pareto_dashboard_snapshot").select("revision,snapshot,committed_at").eq("singleton",true).eq("owner_id",ownerId).maybeSingle();return error?null:projectParetoMarket(data,now);}catch{return null;}
}
// A newer row is not a qualified fallback merely because it says CLOSED.
function qualifiedFallback(row){
 try{
  const u=new URL(row.sourceUrl);if(u.protocol!=="https:"||u.username||u.password)return false;
  if(row.quoteAuthority==="PARETO")return row.sourceUrl===source;
  if(row.quoteAuthority==="BLUEBELLY")return ["www.nasdaq.com","finance.yahoo.com","massive.com","www.massive.com","polygon.io","www.polygon.io"].includes(u.hostname);
  return (["query1.finance.yahoo.com","query2.finance.yahoo.com"].includes(u.hostname)&&u.pathname.startsWith("/v8/finance/chart/"))||(u.hostname==="stooq.com"&&u.pathname==="/q/d/l/");
 }catch{return false;}
}
export function mergeParetoPrices(feed,market){
 if(!market)return feed;
 const map=new Map(list(feed?.rows).map(r=>[r.ticker,r]));
 for(const r of market.rows){
  const old=map.get(r.ticker);
  // Exact ticker and currency only; preserve independently dated newer
  // fallback prices rather than presenting a stale canonical mark as current.
  if(old?.currency&&old.currency!==r.currency||old?.status==="CLOSED"&&price(old.close)&&day(old.sessionDate)&&old.sessionDate>r.sessionDate&&qualifiedFallback(old))continue;
  map.set(r.ticker,{...r,name:old?.name||r.ticker});
 }
 const rows=[...map.values()],generatedAt=Date.parse(feed?.generatedAt)>Date.parse(market.generatedAt)?feed.generatedAt:market.generatedAt;
 return {...feed,contractVersion:"power-stack-public-prices/1",generatedAt,rows,coverage:{tracked:rows.length,fresh:rows.filter(r=>r.status==="CLOSED").length},sourceMode:"PARETO_FIRST_OWNER",paretoRevision:market.revision,paretoSession:market.session};
}
export const isParetoCloseSource=value=>value===source;

export function paretoTechnicalCoverage(market){
 if(!market)return null;
 const known=new Map(market.technicalRows.map(r=>[r.ticker,r]));
 const rows=market.tracked.map(t=>known.get(t)??{ticker:t,company:t,region:"US",currency:"USD",status:"MONITORED_UNAVAILABLE",price:null,emaScan:null});
 return {source:"Pareto",generatedAt:market.generatedAt,rows,coverage:{tracked:rows.length,sourceDated:known.size,unavailable:rows.length-known.size}};
}
