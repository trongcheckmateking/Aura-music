import {ensure} from "./audio";
import {digest} from "./library";
import {limitWrite} from "./operations";
import {isAllowedWrite} from "./request-policy";

const minute=60000, lifetime=30*24*60*minute;
const webCookie="__Host-aura", stateCookie="__Host-aura-oauth";
const token=()=>crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");
const secure=(name:string,value:string,seconds:number)=>
  name+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+seconds;
function cookie(r:Request,name:string){
  return r.headers.get("cookie")?.split(/;\s*/).find(v=>v.startsWith(name+"="))?.slice(name.length+1)||"";
}
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown)=>Response.json(data,{headers});
function redirect(location:string, cookies:string[]=[]){
  const h=new Headers({...headers,Location:location});
  for(const c of cookies)h.append("Set-Cookie",c);
  return new Response(null,{status:303,headers:h});
}
type Session={uid:string,kind:string,verified_email:string|null,can_upload:number};
// Optional restriction for Google accounts and the devices they pair.
// A guest can still use the public player without signing in.
const ownerEmail=(e:Cloudflare.Env)=>e.AURA_AUTH_MODE==="sites"?"":e.AURA_OWNER_EMAIL?.trim().toLowerCase()||"";
const empty={uid:"",email:"",upload:false,device:false,hash:""};
export async function identify(r:Request,e:Cloudflare.Env){
  const bearer=r.headers.get("Authorization");
  // Only the explicitly selected gateway may supply identity headers. Never trust
  // these on a regular Worker, including on missing or invalid configuration.
  if(!bearer && e.AURA_AUTH_MODE==="sites"){
    return {...empty,uid:r.headers.get("oai-authenticated-user-id")||"",
      email:r.headers.get("oai-authenticated-user-email")||""};
  }
  const device=bearer!==null;
  const raw=device?bearer.match(/^Bearer ([a-f0-9]{64})$/)?.[1]:cookie(r,webCookie);
  if(!device && !raw)return empty;
  const hash=raw&&/^[a-f0-9]{64}$/.test(raw)?await digest(raw):"";
  const session=hash?await e.DB.prepare("SELECT uid,kind,verified_email,can_upload FROM aura_session WHERE hash=? AND kind=? AND expires>?")
    .bind(hash,device?"device":"web",Date.now()).first<Session>():null;
  const owner=ownerEmail(e);
  if(owner && session?.verified_email!==owner){
    ensure(!device,"Kết nối đã hết hạn. Hãy ghép lại thiết bị.",401);
    return empty;
  }
  if(!device && !session)return empty;
  ensure(session,"Kết nối đã hết hạn. Hãy ghép lại thiết bị.",401);
  if(device){
    const p=new URL(r.url).pathname;
    const upload=!!e.BUCKET && session.can_upload===1 && (
      (r.method==="POST" && (p==="/api/upload" || /^\/api\/upload\/[a-f0-9-]{36}\/publish$/.test(p)))
      || (r.method==="PUT" && /^\/api\/upload\/[a-f0-9-]{36}\/[1-9][0-9]?$/.test(p)));
    const allow=upload || (r.method==="GET"&&/^\/api\/(me|catalog|history|album\/[a-f0-9-]{36}|playlists(\/[\w-]+)?|sources)$/.test(p))
      || (["PUT","DELETE"].includes(r.method)&&/^\/api\/favorite\/[\w-]+$/.test(p))
      || (r.method==="PUT" && /^\/api\/(history|playlists\/[\w-]+)\/[\w-]+$/.test(p))
      || (r.method==="POST" && ["/api/auth/logout","/api/playlists"].includes(p))
      || (r.method==="DELETE" && /^\/api\/playlists\/[\w-]+\/[\w-]+$/.test(p));
    ensure(allow,"Thiết bị không có quyền thực hiện thao tác này.",403);
    ensure(await e.DB.prepare("SELECT 1 FROM artists WHERE uid=? AND suspended IS NULL AND deleting IS NULL").bind(session.uid).first(),"Tài khoản không còn hoạt động.",401);
  }
  return {uid:session.uid,email:session.verified_email||"",hash,device,upload:session.can_upload===1};
}
type Identity=Awaited<ReturnType<typeof identify>>;
async function pkce(s:string){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
}
async function google(url:string,init:RequestInit){
  const res=await fetch(url,{...init,redirect:"manual",signal:AbortSignal.timeout(10000)});
  ensure(res.ok,"Google chưa xác nhận đăng nhập. Hãy thử lại.",401);
  return await res.json() as Record<string,unknown>;
}
export async function auth(r:Request,e:Cloudflare.Env,user:Identity,body:(r:Request)=>Promise<any>){
  const url=new URL(r.url), path=url.pathname, db=e.DB, now=Date.now();
  const sql=(s:string,...a:(string|number|null)[])=>db.prepare(s).bind(...a);
  const sites=e.AURA_AUTH_MODE==="sites";
  const {uid,hash,device}=user;
  const owner=ownerEmail(e);
  const https=url.protocol==="https:" && e.AURA_ORIGIN===url.origin;
  const googleReady=!!(https && !sites && e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET);
  const callback=url.origin+"/api/auth/callback";
  const cleanup=()=>sql("DELETE FROM aura_session WHERE rowid IN (SELECT rowid FROM aura_session WHERE expires<=? LIMIT 100)",now);
  const add=async (value:string,id:string,kind:string,mail:string|null=null,upload=0)=>
    sql("INSERT INTO aura_session(hash,uid,kind,verified_email,expires,can_upload) VALUES(?,?,?,?,?,?)",
      await digest(value),id,kind,mail,now+(kind==="pair"?5*minute:lifetime),upload);
  if(path==="/api/auth/status" && r.method==="GET")
    return reply({auth:sites?"sites":googleReady?"google":"unconfigured",sync:1});
  if(path==="/api/auth/login" && r.method==="GET"){
    const dest=["/tai-khoan","/xoa-tai-khoan"].find(v=>v===url.searchParams.get("return_to"))||"/?join=1";
    if(sites)return redirect("/signin-with-chatgpt?return_to="+encodeURIComponent(dest));
    if(!googleReady)return new Response("Chưa bật đăng nhập Google trên máy chủ này. Bạn vẫn có thể quay lại nghe nhạc ở chế độ khách.",{status:503,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
    const state=token(),verifier=token();
    const q=new URLSearchParams({client_id:e.GOOGLE_CLIENT_ID!,redirect_uri:callback,scope:"openid email",
      response_type:"code",state,code_challenge:await pkce(verifier),code_challenge_method:"S256"});
    return redirect("https://accounts.google.com/o/oauth2/v2/auth?"+q,
      [secure(stateCookie,state+"."+verifier+"."+encodeURIComponent(dest),600)]);
  }
  if(path==="/api/auth/callback" && r.method==="GET"){
    const [state,verifier,back]=cookie(r,stateCookie).split(".");
    const code=url.searchParams.get("code");
    ensure(googleReady && state && verifier && back && /^[a-f0-9]{64}$/.test(verifier) && code && state===url.searchParams.get("state"),"Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",401);
    const dest=["/tai-khoan","/xoa-tai-khoan"].find(x=>encodeURIComponent(x)===back)||"/?join=1";
    const result=await google("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({
      client_id:e.GOOGLE_CLIENT_ID!,client_secret:e.GOOGLE_CLIENT_SECRET!,code,code_verifier:verifier,
      grant_type:"authorization_code",redirect_uri:callback})});
    ensure(typeof result.access_token==="string" && result.access_token,"Không thể xác thực Google.",401);
    const profile=await google("https://openidconnect.googleapis.com/v1/userinfo",
      {headers:{Authorization:"Bearer "+result.access_token}});
    ensure(typeof profile.sub==="string" && profile.sub && profile.email_verified===true &&
      typeof profile.email==="string","Cần tài khoản Google đã xác minh.",401);
    const id="google:"+await digest(profile.sub);
    const key=token();
    // Only Google-managed addresses qualify for an email-based moderator grant.
    const email=profile.email.toLowerCase();
    const trusted=email.endsWith("@gmail.com") || (typeof profile.hd==="string" && email.endsWith("@"+profile.hd.toLowerCase()));
    ensure(!owner || (trusted && email===owner),"Máy chủ cá nhân này chỉ cho phép tài khoản đã chọn đăng nhập.",403);
    await db.batch([cleanup(),await add(key,id,"web",trusted?email:null)]);
    return redirect(dest,[secure(webCookie,key,lifetime/1000),secure(stateCookie,"",0)]);
  }
  ensure(r.method==="POST" && isAllowedWrite(r),"Yêu cầu bị từ chối.",403);
  await limitWrite(r,db,uid,"auth","",now);
  if(path==="/api/auth/logout"){
    if(hash)await sql("DELETE FROM aura_session WHERE hash=?",hash).run();
    const res=reply({ok:true,redirect:sites&&!device?"/signout-with-chatgpt?return_to=%2F":"/"});
    if(!device)res.headers.append("Set-Cookie",secure(webCookie,"",0));
    return res;
  }
  if(path==="/api/auth/redeem"){
    const {code}=await body(r);
    ensure(typeof code==="string" && /^[a-f0-9]{32}$/.test(code),"Mã kết nối không hợp lệ.");
    const key=token();
    const exchanged=await sql(`UPDATE aura_session SET hash=?,kind='device',expires=?
      WHERE hash=? AND kind='pair' AND expires>? AND (?='' OR verified_email=?) AND EXISTS(
        SELECT 1 FROM artists WHERE uid=aura_session.uid AND suspended IS NULL AND deleting IS NULL)`,
      await digest(key),now+lifetime,await digest(code),now,owner,owner).run();
    ensure(exchanged.meta.changes===1,"Mã đã dùng hoặc hết hạn. Hãy tạo mã mới trên web.",401);
    return reply({token:key,expires:now+lifetime});
  }
  ensure(uid&&!device && await sql("SELECT 1 FROM artists WHERE uid=? AND deleting IS NULL AND suspended IS NULL",uid).first(),"Hãy tạo hồ sơ trước.",403);
  if(path==="/api/auth/revoke"){
    await sql("DELETE FROM aura_session WHERE uid=? AND kind IN ('pair','device')",uid).run();
    return reply({ok:true});
  }
  ensure(path==="/api/auth/pair" && url.protocol==="https:","Cần kết nối HTTPS.",400);
  const upload=e.BUCKET && r.body && (await body(r)).upload===true?1:0;
  const code=crypto.randomUUID().replaceAll("-","");
  await db.batch([cleanup(),sql("DELETE FROM aura_session WHERE uid=? AND kind='pair'",uid),await add(code,uid,"pair",owner?user.email:null,upload)]);
  return reply({code,expires:now+5*minute});
}
