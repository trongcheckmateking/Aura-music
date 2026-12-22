// Runs the built Worker against isolated D1/R2. No real credentials or accounts.
import assert from "node:assert/strict";
import {Miniflare} from "miniflare";
import {globSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {mockProvider,searchBindings} from "./source-api.mjs";
const origin="https://aura.example.org";
const hash=value=>createHash("sha256").update(value).digest("hex");
const modules=["dist/server/index.js",...globSync("dist/server/**/*.js").filter(p=>p!=="dist/server/index.js")];
async function verify(personal,ownerOnly=false){
const mf=new Miniflare({
  modules:modules.map(path=>({type:"ESModule",path})),compatibilityFlags:["nodejs_compat"],
  d1Databases:["DB"],r2Buckets:personal?[]:["BUCKET"],compatibilityDate:"2026-05-15",
  bindings:{...searchBindings,...(ownerOnly?{AURA_OWNER_EMAIL:" TRONG@GMAIL.COM "}:{}),AURA_ORIGIN:origin,GOOGLE_CLIENT_ID:"public",GOOGLE_CLIENT_SECRET:"mock",
    AURA_MODERATOR_EMAILS:"trong@gmail.com",AURA_ADMIN_IDS:"google:"+hash("owner")},
  outboundService:async r=>{
    if(r.url==="https://oauth2.googleapis.com/token"){
      const payload=new URLSearchParams(await r.text());
      assert.equal(payload.get("client_secret"),"mock");
      assert.equal(payload.get("redirect_uri"),origin+"/api/auth/callback");
      assert.match(payload.get("code_verifier"),/^[a-f0-9]{64}$/);
      return Response.json({access_token:payload.get("code")});
    }
    if(r.url==="https://openidconnect.googleapis.com/v1/userinfo"){
      const sub=r.headers.get("authorization").slice(7);
      return Response.json({sub,email_verified:sub!=="unverified",email:sub==="owner"?"trong@gmail.com":"someone@gmail.com"});
    }
    if(new URL(r.url).hostname==="youtube.googleapis.com")return mockProvider(r);
    throw Error("Unmocked host");
  }
});
try{
  const db=await mf.getD1Database("DB");
  for(const file of globSync("drizzle/*.sql").sort())
    for(const s of readFileSync(file,"utf8").split("--> statement-breakpoint"))if(s.trim())await db.prepare(s.trim()).run();
  const raw=(path,headers={},method="GET",body)=>mf.dispatchFetch(origin+"/api/"+path,{
    method,headers:{"X-Aura":"1",...headers},redirect:"manual",body:body?JSON.stringify(body):undefined});
  const req=async(path,headers={},method="GET",body,status=200)=>{
    const r=await raw(path,headers,method,body);
    if(r.status!==status)throw Error([method,path,r.status,await r.text()].join(" "));
    return r.json();
  };
  const fake={"oai-authenticated-user-id":"google:"+hash("owner"),"oai-authenticated-user-email":"trong@gmail.com"};
  assert.equal((await req("me",fake)).authenticated,false);
  await req("admin/usage",fake,"GET",null,404);
  assert.equal((await req("auth/status")).auth,"google");
  assert.deepEqual(await req("sources"),{youtube:true});
  assert.ok((await req("sources/youtube",{},"POST",{q:"nhạc"})).items.length);
  async function login(person){
    const r=await raw("auth/login?return_to=https://bad.example");
    assert.equal(r.status,303);
    const location=new URL(r.headers.get("Location"));
    assert.equal(location.host,"accounts.google.com");
    const cookie=r.headers.get("set-cookie").split(";")[0];
    const state=location.searchParams.get("state");
    assert.equal(location.searchParams.get("code_challenge"),createHash("sha256").update(cookie.split(".")[1]).digest("base64url"));
    await req("auth/callback?code=test&state=other",{cookie},"GET",null,401);
    const response=await raw("auth/callback?code="+person+"&state="+state,{cookie});
    if(person==="unverified"){assert.equal(response.status,401);return}
    if(ownerOnly && person==="second"){
      assert.equal(response.status,403);
      assert.equal(response.headers.get("set-cookie"),null);
      return;
    }
    assert.equal(response.status,303);
    assert.equal(new URL(response.headers.get("location"),origin).href,origin+"/?join=1");
    assert.match(response.headers.get("set-cookie"),/HttpOnly/);
    return {cookie:response.headers.get("set-cookie").split(";")[0]};
  }
  await login("unverified");
  const web=await login("owner"),other=await login("second");
  await req("profile",web,"POST",{name:"AURA One",handle:"listener1"});
  if(ownerOnly){
    const {code}=await req("auth/pair",web,"POST",{upload:true});
    const {token}=await req("auth/redeem",{},"POST",{code});
    const client={Authorization:"Bearer "+token};
    const info=await req("me",client);
    assert.equal(info.profile.handle,"listener1");
    assert.equal(info.canUpload,false);
    assert.ok(!JSON.stringify(info).includes("@gmail.com"));
    await db.prepare("UPDATE aura_session SET verified_email=NULL WHERE kind='device'").run();
    await req("me",client,"GET",null,401);
    const stale=await req("auth/pair",web,"POST",{});
    await db.prepare("UPDATE aura_session SET verified_email=NULL WHERE kind='pair'").run();
    await req("auth/redeem",{},"POST",stale,401);
    await db.prepare("UPDATE aura_session SET verified_email='other@gmail.com' WHERE kind='web'").run();
    assert.equal((await req("me",web)).authenticated,false);
    console.log("PASS personal owner sign-in, paired device, foreign account and expired access");
    return;
  }
  await req("profile",other,"POST",{name:"AURA Two",handle:"listener2"});
  assert.equal((await req("me",web)).moderator,!personal);
  assert.equal((await req("me",web)).mediaStorage,!personal);
  assert.equal((await req("me",other)).moderator,false);
  await req("auth/pair",{...web,Origin:"https://else.example"},"POST",{},403);
  const {code}=await req("auth/pair",web,"POST",{});
  const once=await Promise.all([raw("auth/redeem",{},"POST",{code}),raw("auth/redeem",{},"POST",{code})]);
  assert.deepEqual(once.map(r=>r.status).sort(),[200,401]);
  const {token}=await once.find(r=>r.status===200).json();
  const phone={Authorization:"Bearer "+token};
  const account=await req("me",phone);
  assert.equal(account.profile.handle,"listener1");
  assert.ok(!account.admin&&!account.moderator);
  assert.ok(!JSON.stringify((await db.prepare("SELECT * FROM aura_session").all()).results).includes(token));
  for(const [path,method] of [["account","DELETE"],["auth/pair","POST"],["admin/usage","GET"],["upload","POST"]])
    await req(path,phone,method,null,403);
  await req("favorite/aura-0",phone,"PUT");
  assert.deepEqual((await req("me",web)).likes,["aura-0"]);
  assert.deepEqual((await req("me",other)).likes,[]);
  await req("favorite/aura-0",web,"DELETE");
  assert.deepEqual((await req("me",phone)).likes,[]);
  if(personal){
    assert.equal((await req("catalog")).songs.length,9);
    assert.equal(account.mediaStorage,false);
    assert.equal(account.canUpload,false);
    assert.equal((await req("quota",web)).paused,true);
    await req("avatar",web,"PUT",{},403);
    await req("upload",web,"POST",{},403);
    await req("upload/"+crypto.randomUUID()+"/1",web,"PUT",{},403);
    await req("admin/inventory",web,"POST",{},404);
    await req("moderation/"+crypto.randomUUID()+"/opus",web,"PUT",{},404);
    await req("listen/"+crypto.randomUUID(),{},"GET",null,404);
    await req("art/"+crypto.randomUUID(),{},"GET",null,404);
    assert.equal(await db.prepare("SELECT COUNT(*) FROM storage_objects").first("COUNT(*)"),0);
    const scoped=await req("auth/pair",web,"POST",{upload:true});
    const paired=await req("auth/redeem",{},"POST",{code:scoped.code});
    const client={Authorization:"Bearer "+paired.token};
    assert.equal((await req("me",client)).canUpload,false);
    await req("upload",client,"POST",{},403);
    assert.equal(await db.prepare("SELECT MAX(can_upload) AS grants FROM aura_session").first("grants"),0);
    await req("history/aura-0",phone,"PUT",{seconds:17});
    assert.equal((await req("history",web))[0].seconds,17);
    assert.deepEqual(await req("history",other),[]);
    await req("history",web,"DELETE");
    assert.deepEqual(await req("history",phone),[]);
    const list=await req("playlists",phone,"POST",{name:"Đi học"});
    const path="playlists/"+list.id;
    await req(path+"/aura-2",web,"PUT");
    await req(path+"/aura-2",web,"PUT",null,409);
    await req(path+"/aura-8",client,"PUT");
    const data=await req(path,phone);
    assert.deepEqual(data.songs.map(s=>s.id),["aura-2","aura-8"]);
    assert.equal(data.songs[0].source,"/music/t2.flac");
    await req(path,other,"GET",null,404);
    await req(path+"/aura-2",other,"DELETE",null,404);
    await req(path,web,"PATCH",{order:["aura-8","aura-3"],revision:data.revision},400);
    const order={order:["aura-8","aura-2"],revision:data.revision};
    await req(path,web,"PATCH",order);
    await req(path,web,"PATCH",order,409);
    await req(path,web,"PATCH",{name:"Mới"});
    assert.equal((await req(path,phone)).name,"Mới");
    assert.deepEqual((await req(path,phone)).songs.map(s=>s.id),order.order);
    await req(path+"/aura-8",client,"DELETE");
    assert.deepEqual((await req(path,web)).songs.map(s=>s.id),["aura-2"]);
    await req("playlists",web,"POST",{name:"Lỗi",tracks:["aura-0","arbitrary"]},400);
    await req("playlists",web,"POST",{name:"Trùng",tracks:["aura-0","aura-0"]},400);
    const batch=await req("playlists",web,"POST",{name:"Nhập",tracks:["aura-5","aura-1"]});
    assert.equal((await req("playlists/"+batch.id,phone)).songs.length,2);
    await req(path,web,"DELETE");
    await req(path,web,"GET",null,404);
    await req("account",other,"DELETE",{confirm:"XÓA AURA"});
    assert.equal((await req("me",other)).profile,null);
  }else{
    const id=crypto.randomUUID();
    await db.prepare(`INSERT INTO songs(id,owner,title,keywords,genre,bytes,duration,format,created,published,rights_at,moderation)
      VALUES(?,?,'Album','album','Lo-fi',10,100,'MP3',1,1,1,'approved')`).bind(id,"google:"+hash("second")).run();
    const list=await req("playlists",phone,"POST",{name:"Đồng bộ"});
    await req("playlists/"+list.id+"/"+id,web,"PUT");
    assert.equal((await req("playlists/"+list.id,phone)).songs[0].id,id);
    await req("playlists/"+list.id,other,"GET",null,404);
    await req("playlists/"+list.id+"/"+id,phone,"DELETE");
    assert.equal((await req("playlists/"+list.id,web)).songs.length,0);
    await req("history/"+id,phone,"PUT",{seconds:17});
    assert.equal((await req("history",web))[0].seconds,17);
    await req("history/"+id,web,"PUT",{seconds:36});
    assert.equal((await req("history",phone))[0].seconds,36);
    await req("history/"+id,phone,"PUT",{seconds:101},400);
    await req("history/local:phone",phone,"PUT",{seconds:3},403);
    assert.deepEqual(await req("history",other),[]);
    await db.prepare("UPDATE songs SET moderation='hidden' WHERE id=?").bind(id).run();
    assert.deepEqual(await req("history",phone),[]);
    await req("history/aura-0",phone,"PUT",{seconds:17});
    await req("history",web,"DELETE");
    assert.deepEqual(await req("history",phone),[]);
    const scoped=await req("auth/pair",web,"POST",{upload:true});
    const linked=await req("auth/redeem",{},"POST",{code:scoped.code});
    const artist={Authorization:"Bearer "+linked.token};
    assert.equal((await req("me",artist)).canUpload,true);
    await req("upload/"+id,artist,"DELETE",null,403);
    await req("upload",artist,"POST",{},400);
    const audio=readFileSync("public/music/t0.flac");
    const draft=await req("upload",artist,"POST",{title:"Thử điện thoại",genre:"Khác",format:"FLAC",duration:38,
      rights:true,basis:"original",terms:"2026-12-20.1",bytes:audio.length});
    const chunk=await mf.dispatchFetch(origin+"/api/upload/"+draft.id+"/1",{method:"PUT",
      headers:{...artist,"X-Aura":"1","X-Aura-Size":String(audio.length)},body:audio});
    assert.equal(chunk.status,200);
    const pending=await req("upload/"+draft.id+"/publish",artist,"POST",{parts:[await chunk.json()]});
    assert.equal(pending.status,"pending");
    assert.equal((await req("catalog?song="+draft.id,phone)).songs.length,0);
    assert.ok((await req("submissions",web)).some(s=>s.id===draft.id));
  }
  await req("auth/revoke",web,"POST");
  await req("me",phone,"GET",null,401);
  const expired=await req("auth/pair",web,"POST",{});
  await db.prepare("UPDATE aura_session SET expires=1 WHERE kind='pair'").run();
  await req("auth/redeem",{},"POST",expired,401);
  await req("auth/logout",web,"POST");
  assert.equal((await req("me",web)).authenticated,false);
  console.log(personal?"PASS D1 only":"PASS D1 + R2","standalone Google, source adapters, session isolation, atomic pairing, playback history, favorites, playlists, device scope, expiry and revocation");
}finally{await mf.dispose()}
}
await verify(true);
await verify(true,true);
await verify(false);
