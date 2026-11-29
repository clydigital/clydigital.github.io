export const COVERAGE_URL="https://bluebelly-desk.vercel.app/api/markets/stocks?summary=1";
const count=v=>Number.isSafeInteger(v)&&v>=0;
const day=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function validateCoverageSummary(p,now=new Date()){
 const c=p?.coverage,q=p?.quality,s=p?.sessionDates,t=Date.parse(p?.generatedAt),m=Date.parse(p?.monitorUpdatedAt);
 if(p?.contractVersion!=="bluebelly-equity-coverage-summary/1"||p.source!=="Bluebelly public market monitor"||!c||!q||!s||Array.isArray(s)||typeof s!=="object"||!Number.isFinite(t)||!Number.isFinite(m)||t>+now+60000||m>t+60000||+now-t>30*60000)return null;
 if(!["tracked","sourceDated","unavailable","US","EU","ASIA"].every(k=>count(c[k]))||!c.tracked||c.tracked!==c.sourceDated+c.unavailable||c.tracked!==c.US+c.EU+c.ASIA)return null;
 if(Object.entries(s).some(([k,v])=>!(k==="unavailable"||day(k))||!count(v))||Object.values(s).reduce((a,b)=>a+b,0)!==c.tracked||(s.unavailable??0)!==c.unavailable)return null;
 if(!day(q.expectedUsSession)||!["latestUs","behindUs","unavailableUs","datedLocal"].every(k=>count(q[k]))||q.latestUs+q.behindUs+q.unavailableUs!==c.US||q.latestUs+q.behindUs+q.datedLocal!==c.sourceDated)return null;
 return p;
}
let pending;
export function loadCoverageSummary(){
 if(!pending)pending=(async()=>{try{const response=await fetch(COVERAGE_URL,{mode:"cors",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(20000)});return response.ok?validateCoverageSummary(await response.json()):null}catch{return null}})();
 return pending;
}
