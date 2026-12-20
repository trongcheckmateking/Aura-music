import type {ProviderCounts, RequestCounts} from "../lib/capacity";

// Store aggregates only. A cold isolate persists its first request, then flushes
// in batches and on dashboard reads, avoiding one D1 write per audio Range.
type Batch=RequestCounts & {day:string;last:number};
const pending=new WeakMap<D1Database,Batch>();
const empty=(day:string,last:number):Batch=>({day,last,api:0,listens:0,classA:0,classB:0});
const iso=(now:number)=>new Date(now).toISOString().slice(0,10);
export const period=(now:number)=>({day:iso(now),since:iso(now-30*86400000)});
async function write(db:D1Database,b:Batch){
  if(!b.api)return;
  await db.prepare(`INSERT INTO usage_daily(day,api,listens,class_a,class_b) VALUES(?,?,?,?,?)
    ON CONFLICT(day) DO UPDATE SET api=api+excluded.api,listens=listens+excluded.listens,
      class_a=class_a+excluded.class_a,class_b=class_b+excluded.class_b`)
    .bind(b.day,b.api,b.listens,b.classA,b.classB).run();
}

export async function countApi(db:D1Database,counts:RequestCounts,flushNow=false){
  const now=Date.now(),day=iso(now);
  let b=pending.get(db);
  const flush:Batch[]=[];
  if(!b||b.day!==day){
    if(b?.api)flush.push(b);
    b=empty(day,0);
  }
  b.api+=counts.api;
  b.listens+=counts.listens;
  b.classA+=counts.classA;
  b.classB+=counts.classB;
  if(b.api>=32||now-b.last>=60_000||flushNow){
    flush.push(b);b=empty(day,now);
  }
  pending.set(db,b);
  // Never interrupt playback or retry a mutation because telemetry failed.
  for(const row of flush)try{await write(db,row)}catch{console.warn("AURA usage batch unavailable")}
}
export async function localCounts(db:D1Database,now:number){
  const {day,since}=period(now);
  const rows=(await db.prepare(`SELECT day,api,listens,class_a AS classA,class_b AS classB
    FROM usage_daily WHERE day BETWEEN ? AND ? ORDER BY day DESC`).bind(since,day).all<Batch>()).results;
  const today=rows.find(d=>d.day===day)??{api:0,listens:0,classA:0,classB:0};
  const month=rows.reduce((total,row)=>({
    api:total.api+row.api,listens:total.listens+row.listens,
    classA:total.classA+row.classA,classB:total.classB+row.classB,
  }),{api:0,listens:0,classA:0,classB:0});
  return {today,month,day,since};
}

// Read-only account analytics. Always use the fixed HTTPS endpoint. Never
// forward the caller's headers or return credentials or provider error bodies.
const writes=new Set(["listbuckets","putbucket","listobjects","listobjectsv2","putobject","copyobject",
  "completemultipartupload","createmultipartupload","lifecyclestoragetiertransition",
  "listmultipartuploads","uploadpart","uploadpartcopy","listparts","putbucketencryption",
  "putbucketcors","putbucketlifecycleconfiguration"]);
const reads=new Set(["headbucket","headobject","getobject","usagesummary","getbucketencryption","getbucketcors","getbucketlifecycleconfiguration"]);
const free=new Set(["deleteobject","deleteobjects","deletebucket","abortmultipartupload"]);
type Group={sum:Record<string,number>;dimensions?:{actionType:string}};
type Reply={data?:{viewer?:{accounts?:{w:Group[];d:Group[];r:Group[]}[]}};errors?:unknown[]};
function total(rows:Group[],field:string){
  return rows.reduce((n,row)=>{
    const v=row.sum[field];
    if(!Number.isFinite(v)||v<0)throw Error("metrics");
    return n+v;
  },0);
}
export async function cloudCounts(env:Cloudflare.Env,now:number){
  const token=env.AURA_CF_ANALYTICS_TOKEN,account=env.AURA_CF_ACCOUNT_ID;
  if(!token&&!account)return {analytics:"off",provider:null} as const;
  try{
    if(!token||!account||!/^[a-f0-9]{32}$/i.test(account))throw Error();
    const {day,since}=period(now);
    const query=`query AuraUsage {
      viewer { accounts(filter:{accountTag:"${account}"}) {
        w:workersInvocationsAdaptive(limit:1,filter:{datetime_geq:"${day}T00:00:00Z",datetime_leq:"${new Date(now).toISOString()}"}){ sum { requests } }
        d:d1AnalyticsAdaptiveGroups(limit:1,filter:{date_geq:"${day}",date_leq:"${day}"}){ sum { rowsRead rowsWritten } }
        r:r2OperationsAdaptiveGroups(limit:200,filter:{datetime_geq:"${since}T00:00:00Z",datetime_leq:"${new Date(now).toISOString()}"}){ dimensions { actionType } sum { requests } }
      } }
    }`;
    const res=await fetch("https://api.cloudflare.com/client/v4/graphql",{method:"POST",redirect:"manual",
      signal:AbortSignal.timeout(4500),headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
      body:JSON.stringify({query})});
    if(!res.ok)throw Error();
    const data:Reply=await res.json();
    const entry=data.data?.viewer?.accounts?.[0];
    if(!entry||data.errors?.length||!Array.isArray(entry.r))throw Error();
    const provider:ProviderCounts={workers:total(entry.w,"requests"),reads:total(entry.d,"rowsRead"),
      writes:total(entry.d,"rowsWritten"),classA:0,classB:0,unknown:0};
    for(const op of entry.r){
      const name=op.dimensions!.actionType.toLowerCase().replace(/[_-]/g,"");
      if(free.has(name))continue;
      const key=writes.has(name)?"classA":reads.has(name)?"classB":"unknown";
      provider[key]+=total([op],"requests");
    }
    return {analytics:"ready",provider} as const;
  }catch{return {analytics:"error",provider:null} as const}
}
