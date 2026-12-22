import {Failure} from "./audio";
import {digest} from "./library";

const quotas:Record<string,number>={
  auth:10,history:30,profile:12,avatar:12,favorite:60,report:8,"report-artist":8,copyright:4,
  admin:12,upload:120,create:12,plays:60,playlists:90,follows:60,block:60,moderation:90
};
const leases=new Map<string,number>();
const salts=new WeakMap<D1Database,string>();
async function subject(req:Request,db:D1Database,uid:string,stream=false){
  let salt=salts.get(db);
  if(!salt){
    salt=(await db.prepare("SELECT salt FROM app_secret WHERE id=1").first<string>("salt"))!;
    salts.set(db,salt);
  }
  const sid=stream?req.headers.get("Cookie")?.match(/(?:^|;\s*)aura_sid=([a-f0-9-]{36})(?:;|$)/i)?.[1]:null;
  const who=uid?"uid:"+uid:sid?"session:"+sid:"ip:"+(req.headers.get("CF-Connecting-IP")||"guest");
  return digest(salt+":usage:"+who);
}
class Limited extends Failure{
  constructor(public seconds:number){super("Đã đạt giới hạn. Hãy thử lại sau "+seconds+" giây.",429)}
}
export {Limited};

// D1 serializes the upsert across isolates. Reserve small byte blocks to amortize probes.
async function charge(db:D1Database,key:string,bucket:string,limit:number,amount:number,window:number,now:number){
  const expires=(Math.floor(now/window)+1)*window;
  const cacheKey=key+":"+expires+":"+limit;
  const buffered=bucket==="listen";
  const left=buffered?leases.get(cacheKey)||0:0;
  if(left>=amount){leases.set(cacheKey,left-amount);return}
  if(left)leases.delete(cacheKey);
  const needed=amount-left;
  const reserve=async (n:number)=>{
    if(n>limit)return false;
    const q=db.prepare(`INSERT INTO usage_windows(bucket,subject,expires,used) VALUES(?,?,?,?)
      ON CONFLICT(bucket,subject,expires) DO UPDATE SET used=used+excluded.used
      WHERE used+excluded.used<=?`).bind(bucket,key,expires,n,limit);
    const [r]=await db.batch([q,db.prepare("DELETE FROM usage_windows WHERE rowid IN (SELECT rowid FROM usage_windows WHERE expires<=? LIMIT 50)").bind(now)]);
    return !!r.meta.changes;
  };
  let n=buffered?Math.max(needed,Math.min(4*1024*1024,Math.floor(limit/32))):needed;
  if(!await reserve(n)){
    if(n===needed || !(await reserve(needed))){
      if(left)leases.set(cacheKey,(leases.get(cacheKey)||0)+left);
      throw new Limited(Math.ceil((expires-now)/1000));
    }
    n=needed;
  }
  if(buffered && n>needed){
    if(leases.size>=1024)leases.delete(leases.keys().next().value!);
    leases.set(cacheKey,(leases.get(cacheKey)||0)+n-needed);
  }
}
export async function limitWrite(req:Request,db:D1Database,uid:string,op:string,id:string,now:number){
  if(!Object.hasOwn(quotas,op))return;
  const bucket=op==="upload"&&!id?"create":op;
  await charge(db,await subject(req,db,uid),bucket,quotas[bucket],1,60000,now);
}
// Charge only explicit third-party searches, never local filtering, links, or playback.
export async function limitExternal(req:Request,db:D1Database,uid:string,provider:string,limit:number,now:number){
  await charge(db,await subject(req,db,uid),"source:"+provider,6,1,60000,now);
  await charge(db,"global","source-day:"+provider,limit,1,86400000,now);
}
export async function bandwidth(req:Request,db:D1Database,uid:string,bytes:number,now:number,configured?:string){
  const n=Number(configured);
  const limit=Number.isSafeInteger(n)&&n>0?n:1073741824;
  await charge(db,await subject(req,db,uid,true),"listen",limit,bytes,3600000,now);
}
export async function notify(endpoint:string|undefined,kind:string){
  if(!endpoint)return;
  try {
    const url=new URL(endpoint);
    if(url.protocol!=="https:"||url.username||url.password)throw Error();
    const res=await fetch(url,{method:"POST",redirect:"manual",signal:AbortSignal.timeout(2000),
      headers:{"Content-Type":"application/json"},body:JSON.stringify({event:kind,queue:"/kiem-duyet"})});
    await res.body?.cancel();
    if(!res.ok)throw Error();
  }catch{console.warn("AURA moderator webhook unavailable",kind)}
}
