// Run in an isolated local Workers runtime with disposable D1 and R2 bindings.
import {execFileSync} from "node:child_process";
import {upgradeFixture} from "./upgrade.mjs";
import {mockProvider,searchBindings,testSources} from "./source-api.mjs";
import {testStorage} from "./storage.mjs";
import { Miniflare } from "miniflare";
import { readFileSync, globSync } from "node:fs";
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
const { buildSync } = createRequire(import.meta.resolve("wrangler"))("esbuild");
const code = buildSync({
  entryPoints: ["server/api.ts"],
  bundle: true,
  format: "esm",
  write: false,
}).outputFiles[0].text;
const production = process.argv.includes("--built");
const alerts=[];
let analyticsDown=false;
const mf = new Miniflare({
  modules: true,
  ...(production
    ? {
        modules: [
          "dist/server/index.js",
          ...globSync("dist/server/**/*.js").filter(
            (x) => x !== "dist/server/index.js",
          ),
        ].map((path) => ({ type: "ESModule", path })),
        compatibilityFlags: ["nodejs_compat"],
      }
    : { script: code + "\nexport default {fetch(req,e){return api(req,e)}}" }),
  bindings: { AURA_AUTH_MODE:"sites",...searchBindings,AURA_ADMIN_IDS:"owner", AURA_CF_ACCOUNT_ID:"1".repeat(32), AURA_CF_ANALYTICS_TOKEN:"test-analytics-secret", AURA_MODERATOR_IDS: "reviewer", AURA_MODERATION_WEBHOOK:"https://mock.invalid/events" },
  outboundService:async request=>{
    if(["youtube.googleapis.com","api.jamendo.com"].includes(new URL(request.url).hostname))return mockProvider(request);
    if(request.url==="https://api.cloudflare.com/client/v4/graphql"){
      assert.equal(request.headers.get("authorization"),"Bearer test-analytics-secret");
      const {query}=await request.json();
      for(const dataset of ["d1AnalyticsAdaptiveGroups","workersInvocationsAdaptive","r2OperationsAdaptiveGroups"])assert.ok(query.includes(dataset));
      if(analyticsDown)return Response.json({errors:[{message:"test-analytics-secret"}]});
      return Response.json({data:{viewer:{accounts:[{
        w:[{sum:{requests:80500}}],d:[{sum:{rowsRead:148,rowsWritten:38}}],
        r:[["GetObject",230],["HeadObject",1],["PutObject",47],["DeleteObject",2],["New",7]].map(([actionType,requests])=>({dimensions:{actionType},sum:{requests}}))
      }]}}});
    }
    assert.equal(request.url,"https://mock.invalid/events");
    const data=await request.json();alerts.push(data);
    return new Response(null,{status:data.event==="report"?503:204});
  },
  d1Databases: ["DB"],
  r2Buckets: ["BUCKET"],
  compatibilityDate: "2026-03-01",
});
try {
  const db = await mf.getD1Database("DB");
  await upgradeFixture(db,mf,production);
  const req = async (
    user,
    path,
    method = "GET",
    stuff,
    expect = 200,
    headers = {},
  ) => {
    const res = await mf.dispatchFetch("https://test.local/api/" + path, {
      method,
      headers: {
        ...(user ? { "oai-authenticated-user-id": user } : {}),
        "x-aura": "1",
        ...(Buffer.isBuffer(stuff)?{"x-aura-size":String(stuff.length)}:{}),
        ...headers,
      },
      body: stuff
        ? Buffer.isBuffer(stuff)
          ? stuff
          : JSON.stringify(stuff)
        : undefined,
    });
    if (res.status !== expect)
      throw Error([path, expect, res.status, await res.text()].join(" "));
    if (res.headers.get("content-type")?.includes("json")) return res.json();
    return res;
  };
  assert.equal((await req(null,"catalog?song=legacy-track")).songs[0]?.title,"Legacy Song");
  assert.equal((await req(null, "me")).authenticated, false);
  const cache=async (path,user="")=>(await mf.dispatchFetch("https://test.local/api/"+path,{headers:user?{"oai-authenticated-user-id":user}:{}})).headers.get("cache-control");
  await testSources(req,db,cache);
  assert.match(await cache("catalog"),/public, max-age=30, s-maxage=60/);
  for(const path of ["catalog?liked=1","catalog?saved=legacy-track","catalog?personal=1"])assert.match(await cache(path),/private/);
  assert.match(await cache("catalog","one"),/no-store/);
  assert.equal((await req(null,"catalog?q=leg%20sin")).songs[0].id,"legacy-track");
  assert.equal((await req(null,"catalog?q=gacmay")).songs.length,0);
  await req(null,"catalog?after=oops","GET",null,400);
  await db.batch(Array.from({length:64},(_,i)=>db.prepare("INSERT INTO songs(id,owner,title,keywords,genre,bytes,duration,format,created,published,rights_at) SELECT ?,owner,'Cursor','cursor',genre,bytes,duration,format,created,10,rights_at FROM songs WHERE id='legacy-track'").bind("cursor-"+i)));
  const first=await req(null,"catalog?q=cursor");
  assert.equal(first.songs.length,60);
  await db.prepare("DELETE FROM songs WHERE id=?").bind(first.songs[0].id).run();
  const second=await req(null,"catalog?q=cursor&after="+first.after);
  assert.equal(second.songs.length,4);
  assert.equal(second.more,false);
  assert.equal(new Set([...first.songs,...second.songs].map(s=>s.id)).size,64);
  await db.prepare("DELETE FROM songs WHERE title='Cursor'").run();
  assert.equal((await req(null,"catalog?q=cursor")).songs.length,0);
  assert.deepEqual((await req(null, "catalog?saved=aura-0,missing,legacy-track,aura-0")).songs.map(x=>x.id), ["legacy-track"]);
  assert.deepEqual((await req(null, "catalog?saved=")).songs, []);
  await req(null, "favorite/aura-0", "PUT", null, 401);
  await req(null, "upload", "POST", {}, 401);
  assert.equal((await req("reviewer","moderation")).pending.length,0);
  const artist = { handle: "nghet", name: "Hải Đăng", bio: "Nghệ sĩ" },
    fan = { handle: "fan_toi", name: "Tâm" };
  await req(null, "profile", "POST", artist, 401);
  await req("one", "profile", "POST", artist);
  await req("two", "profile", "POST", artist, 409);
  await req("two", "profile", "POST", fan);
  await req("one", "profile", "PATCH", { ...artist, name: "Hải Đăng 2" });
  assert.equal(
    (await req("two", "catalog?artist=nghet")).person.name,
    "Hải Đăng 2",
  );
  await req("two", "profile", "PATCH", fan, 403, {
    "sec-fetch-site": "cross-site",
  });
  const pic = readFileSync("public/music/cover-1.webp");
  const { avatar } = await req("one", "avatar", "PUT", pic);
  assert.deepEqual(
    Buffer.from(await (await req(null, avatar.slice(5))).arrayBuffer()),
    pic,
  );
  console.log(
    "PASS Two distinct registrations, unique handles, profile editing, avatar, request origin checks",
  );
  const source = readFileSync("public/music/t0.flac");
  const form = {
    rights: true,
    terms: "2026-12-20.1",
    basis: "original",
    title: "Chiều Đà Nẵng", mood:"Thư giãn",
    format: "FLAC",
    duration: 38,
    genre: "Lo-fi",
    bytes: source.length,
  };
  await testStorage({db,mf,req,form,pic,analyticsDown:x=>{analyticsDown=x}});
  await req("one", "upload", "POST", { ...form, rights: false }, 400);
  await req(
    "one",
    "upload",
    "POST",
    { ...form, bytes: 400 * 1024 * 1024 },
    400,
  );
  await req("one", "upload", "POST", { ...form, terms: "old" }, 400);
  await req("one","upload","POST",{...form,album:"z".repeat(101)},400);
  const { id } = await req("one", "upload", "POST", {...form,album:"  Chạm mùa  "});
  await req(null,"album/"+id,"GET",null,404);
  await req("two", "upload/" + id + "/1", "PUT", Buffer.from("forbidden"), 404);
  assert.equal((await req("two", "catalog?q=chieu")).songs.length, 0);
  await req(
    "one",
    "upload/" + id + "/1",
    "PUT",
    Buffer.alloc(source.length),
    400,
  );
  const part = await req("one", "upload/" + id + "/1", "PUT", source);
  await req("two","upload/"+id,"GET",null,404);
  const resumed=await req("one","upload/"+id);
  assert.ok(resumed.uploadId);
  assert.deepEqual(resumed.parts,[part]);
  await req("one", "upload/" + id + "/cover", "PUT", pic);
  const song = await req("one", "upload/" + id + "/publish", "POST", {
    parts: [part],
  });
  assert.equal(song.status, "pending");
  assert.deepEqual(alerts[0],{event:"pending",queue:"/kiem-duyet"});
  assert.equal((await req("one","submissions"))[0].moderation, "pending");
  assert.equal((await req("two","submissions")).length, 0);
  assert.equal((await req(null,"catalog?q=chieu")).songs.length,0);
  await req(null,"listen/"+id,"GET",null,404);
  assert.deepEqual((await req(null, "catalog?saved=" + id)).songs, []);
  await req("two","review-audio/"+id,"GET",null,404);
  assert.equal((await req("reviewer","review-audio/"+id)).status,200);
  await req("two","moderation","GET",null,404);
  await req("two","moderation/"+id,"POST",{action:"approve",reason:"Approved in a local test"},404);
  assert.equal((await req("reviewer","moderation")).pending[0].id,id);
  const approve = issue => req("reviewer","moderation/"+issue,"POST",{action:"approve",reason:"Approved in a local test"});
  // Keep the valid fixture below a socket buffer. Early 404/409 responses can close an unread PUT.
  const opus=execFileSync("ffmpeg",["-v","error","-i","public/music/t0.flac","-t","1","-c:a","libopus","-b:a","96k","-f","ogg","-"]);
  await req("one","moderation/"+id+"/opus","PUT",opus,404);
  await req("reviewer","moderation/"+id+"/opus","PUT",Buffer.alloc(128),400);
  const preOpus=await req("owner","admin/usage");
  assert.equal(preOpus.storage.opus,0);
  await req("reviewer","moderation/"+id+"/opus","PUT",opus);
  const postOpus=await req("owner","admin/usage");
  assert.equal(postOpus.storage.opus,opus.length);
  assert.equal(postOpus.storage.art,2*pic.length);
  assert.equal((await req("one","quota")).used,source.length);
  await req("reviewer","moderation/"+id+"/opus","PUT",opus,409);
  await req(null,"listen/"+id+"/opus","GET",null,404);
  await req("reviewer","moderation/"+id,"POST",{action:"approve",reason:"Đã kiểm tra nguồn",lossless_verified:true});
  const approved = (await req(null,"catalog?song="+id)).songs[0];
  assert.equal(approved.album,"Chạm mùa");
  assert.deepEqual((await req(null,"album/legacy-track")).songs.map(s=>s.id),["legacy-track"]);
  // Matching titles on a different artist or an unapproved song do not belong in this album.
  for(const [other,owner,state] of [["disc-two","one","approved"],["disc-else","two","approved"],["disc-hidden","one","hidden"]]){
    await db.prepare("INSERT INTO songs(id,owner,title,album,keywords,genre,mood,bytes,duration,format,created,published,rights_at,moderation) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(other,owner,"Test",approved.album,"test","Lo-fi","Khác",4,10,"MP3",1,approved.published+1,1,state).run();
  }
  assert.deepEqual((await req(null,"album/disc-two")).songs.map(s=>s.id),[id,"disc-two"]);
  assert.deepEqual((await req(null,"album/disc-else")).songs.map(s=>s.id),["disc-else"]);
  await req(null,"album/disc-hidden","GET",null,404);
  await db.prepare("DELETE FROM songs WHERE id IN ('disc-two','disc-else','disc-hidden')").run();
  console.log("PASS albums preserve singles and isolate artists, approval, length and track order");
  assert.deepEqual((await req(null, "catalog?saved=" + id)).songs.map(x=>x.id), [id]);
  const page=async pathname=>{
    const r=await mf.dispatchFetch("https://test.local"+pathname,{headers:{accept:"text/html","user-agent":"Twitterbot"}});
    assert.equal(r.status,200,"Page "+pathname);
    return r.text()
  };
  if(production){
    const og=await page("/bai/"+id);
    assert.ok(og.includes('property="og:image"') && og.includes(approved.cover) && og.includes(form.title),"Published song OG missing");
    const profile=await page("/nghe-si/nghet");
    assert.ok(profile.includes('property="og:title"') && profile.includes(artist.name),"Artist OG missing");
    const titles=new Set();
    for(const path of ["/","/tim/nhac","/thu-vien","/ca-nhan","/cai-dat","/tat-ca","/dieu-khoan","/rieng-tu","/xoa-tai-khoan","/tai-khoan","/thong-ke","/kiem-duyet","/quan-tri","/ban-quyen"]){
      const doc=await page(path);
      const title=doc.match(/<title>([^<]+)<\/title>/)?.[1];
      assert.ok(title && !titles.has(title) && doc.includes('name="description"'),path+" needs distinct metadata, got "+title);
      titles.add(title);
    }
    const adminDoc=await page("/quan-tri");
    assert.ok(!adminDoc.includes("test-analytics-secret"));
    assert.match(await page("/robots.txt"),/Disallow: \/quan-tri/);
    const sitemap=await page("/sitemap.xml");
    assert.ok(sitemap.includes("/bai/"+id) && sitemap.includes("/nghe-si/nghet"));
    assert.ok((await page("/robots.txt")).includes("/sitemap.xml"));
    console.log("PASS canonical routes, dynamic title, Open Graph, robots and sitemap");
  }
  assert.equal(approved.lossless_verified,1);
  assert.equal(approved.opus_bytes,opus.length);
  const low=await req(null,"listen/"+id+"/opus","GET",null,206,{range:"bytes=0-99"});
  assert.deepEqual(Buffer.from(await low.arrayBuffer()),opus.subarray(0,100));
  assert.equal((await req(null,"catalog?genre=Lo-fi&mood="+encodeURIComponent("Thư giãn"))).songs[0].id,id);
  assert.equal((await req(null,"catalog?genre=Bolero")).songs.length,0);
  await req("one","upload","POST",{...form,mood:"bad"},400);
  await req(null,"playlists","GET",null,401);
  const imported={name:"Từ CSV",tracks:["legacy-track",id]};
  await req(null,"playlists","POST",imported,401);
  for (const tracks of [[],[id,id],null,"invalid",["a".repeat(65)],Array.from({length:101},(_,i)=>String(i))])
    await req("two","playlists","POST",{...imported,tracks},400);
  await req("two","playlists","POST",{...imported,tracks:[id,"missing"]},409);
  await req("two","block/nghet","PUT");
  await req("two","playlists","POST",imported,409);
  await req("two","block/nghet","DELETE");
  assert.deepEqual(await req("two","playlists"),[],"failed imports leave no playlist behind");
  const batch=await req("two","playlists","POST",imported);
  const savedPath="playlists/"+batch.id;
  await req("one",savedPath,"GET",null,404);
  assert.deepEqual((await req("two",savedPath)).songs.map(s=>s.id),imported.tracks);
  await req("two",savedPath,"DELETE");
  console.log("PASS playlist import, validation, rechecking blocked artists, ownership and order");
  const list=await req("two","playlists","POST",{name:"Đi học"});
  const lp="playlists/"+list.id;
  await req("one",lp,"GET",null,404);
  await req("one",lp+"/"+id,"PUT",null,404);
  await req("one",lp,"PATCH",{name:"Tấn công"},404);
  await req("two",lp,"PATCH",{name:"Trên xe"});
  await req("two",lp+"/missing","PUT",null,409);
  await req("two",lp+"/"+id,"PUT");
  await req("two",lp+"/"+id,"PUT",null,409);
  await req("two",lp+"/legacy-track","PUT");
  const d=await req("two",lp);
  assert.equal(d.name,"Trên xe");
  assert.deepEqual(d.songs.map(s=>s.id),[id,"legacy-track"]);
  await req("two",lp,"PATCH",{order:[id,id],revision:d.revision},400);
  await req("two",lp,"PATCH",{order:["legacy-track",id],revision:d.revision});
  await req("two",lp,"PATCH",{order:[id,"legacy-track"],revision:d.revision},409);
  assert.deepEqual((await req("two",lp)).songs.map(s=>s.id),["legacy-track",id]);
  await req("two",lp+"/legacy-track","DELETE");
  await req("two","follows/nghet","PUT");
  assert.equal((await req("two","follows"))[0].handle,"nghet");
  await req("one","follows/nghet","PUT",null,409);
  await req("two","follows/nghet","DELETE");
  assert.deepEqual(await req("two","follows"),[]);
  await db.batch(Array.from({length:29},(_,i)=>db.prepare("INSERT INTO playlists(id,owner,name,created) VALUES(?,'two','Quota',0)").bind("test-"+i)));
  await req("two","playlists","POST",{name:"Thừa"},409);
  await req("two","playlists","POST",imported,409);
  assert.equal((await req("two","playlists")).length,30);
  const claim={track:id,kind:"takedown",confirm:true,claimant:"Nghệ sĩ thử",contact:"creator@example.org",evidence:"Tôi sở hữu bản ghi thử nghiệm và có căn cứ."};
  await req(null,"copyright","POST",{...claim,confirm:false},400);
  await req(null,"copyright","POST",claim,403,{"sec-fetch-site":"cross-site"});
  const {reference}=await req(null,"copyright","POST",claim);
  const claimPath="moderation/"+reference+"/copyright";
  const decision={action:"resolve",reason:"Đã xem xét yêu cầu"};
  await req("two",claimPath,"POST",decision,404);
  const complaints=await req("reviewer","moderation");
  assert.equal(complaints.cases[0].contact,claim.contact);
  assert.equal(complaints.tracks.length,0);
  assert.ok(!JSON.stringify(await req("one","submissions")).includes(claim.contact));
  await req("reviewer",claimPath,"POST",decision);
  await req("reviewer",claimPath,"POST",decision,409);
  assert.deepEqual((await req("reviewer","moderation")).cases,[]);
  const log={session:crypto.randomUUID(),seconds:30};
  const playReq=(op,x=log,code=200)=>req(null,"plays/"+id+"/"+op,"POST",x,code,{"CF-Connecting-IP":"192.0.2.31"});
  await playReq("start");
  await playReq("count",{...log,seconds:29},400);
  assert.equal((await playReq("count")).counted,false);
  await db.prepare("UPDATE play_sessions SET started=started-31000").run();
  assert.equal((await playReq("count")).counted,true);
  assert.equal((await playReq("count")).counted,false);
  await playReq("start",{...log,session:crypto.randomUUID()});
  const sessions=(await db.prepare("SELECT * FROM play_sessions").all()).results;
  assert.equal(sessions.length,1);
  assert.ok(!JSON.stringify(sessions).includes("192.0.2.31"));
  assert.equal((await req("one","stats")).tracks[0].plays,1);
  assert.equal((await req("one","stats")).days[0].plays,1);
  assert.deepEqual((await req("two","stats")).days,[]);
  assert.equal((await req(null,"trending"))[0].id,id);
  console.log("PASS playlists, follows, quota, genres, moods, Opus, deduplicated 30-second plays and stats");
  assert.match(await cache("listen/"+id),/public, max-age=/);
  assert.match(await cache(approved.cover.slice(5)),/public, max-age=/);
  assert.match(await cache("listen/"+id,"one"),/private/);
  await req("one","profile","PATCH",{...artist,name:"Thắng Đỗ"});
  assert.equal((await req(null,"catalog?q=thang%20do")).songs[0].id,id);
  await req("one","profile","PATCH",artist);
  assert.equal((await req("one","submissions"))[0].reason,null);
  assert.equal((await req(null,"catalog?song=legacy-track")).songs[0].lossless_verified,0);
  assert.equal(approved.detail, "16 bit / 44,1 kHz");
  await req("reviewer","moderation/"+id,"POST",{action:"approve",reason:"Duplicate approval in test"},409);
  assert.equal(
    (await req("two", "catalog?q=chieu%20da%20nang")).songs[0].id,
    id,
  );
  assert.equal((await req(null, "catalog?q=hai%20dang")).songs[0].id, id);
  await req("two", "upload/" + id, "DELETE", null, 404);
  const stream = "listen/" + id;
  const preview = await req("two", stream, "GET", null, 206, {
    range: "bytes=100-499",
  });
  assert.equal(
    preview.headers.get("content-range"),
    "bytes 100-499/" + source.length,
  );
  assert.deepEqual(
    Buffer.from(await preview.arrayBuffer()),
    source.subarray(100, 500),
  );
  assert.deepEqual(
    Buffer.from(await (await req(null, stream)).arrayBuffer()),
    source,
  );
  await req(null, stream, "GET", null, 416, { range: "bytes=999999999-" });
  console.log(
    "PASS Published FLAC, title and artist lookup without accents, full byte match, seek, ownership, anonymous listener",
  );
  await req("two", "favorite/" + id, "PUT");
  await req("two", "report/" + id, "POST", { reason: "Kiểm tra bản quyền" });
  assert.equal((await req("two", "catalog?liked=1")).songs.length, 1);
  assert.equal((await req("one", "catalog?liked=1")).songs.length, 0);
  await req("two", "report-artist/nghet", "POST", {reason:"Synthetic artist complaint"});
  await req("two","block/nghet","PUT");
  assert.equal((await req("two","me")).blocked[0].handle,"nghet");
  assert.deepEqual((await req("two",lp)).songs,[]);
  assert.deepEqual(await req("two","trending"),[]);
  assert.equal((await req("two","catalog?artist=nghet")).person,null);
  await req("two","album/"+id,"GET",null,404);
  await req("two",stream,"GET",null,404);
  assert.equal((await req(null,stream)).status,200);
  await req("two","block/nghet","DELETE");
  assert.equal((await req("two",stream)).status,200);
  const review = await req("reviewer","moderation");
  assert.ok(["pending","copyright","report","report-artist"].every(key=>alerts.some(x=>x.event===key)));
  assert.ok(alerts.every(x=>Object.keys(x).length===2 && x.queue==="/kiem-duyet"));
  assert.equal(review.artists[0].handle,"nghet");
  assert.equal(review.tracks[0].track,id);
  await req("reviewer","moderation/nghet/artist","POST",{action:"suspend",reason:"Suspend synthetic profile"});
  await req(null,stream,"GET",null,404);
  assert.equal((await req(null,"catalog?artist=nghet")).person,null);
  await req("one","profile","PATCH",artist,403);
  assert.equal((await req("reviewer","moderation")).suspended[0].handle,"nghet");
  await req("reviewer","moderation/nghet/artist","POST",{action:"restore",reason:"Restore synthetic profile"});
  assert.equal((await req(null,stream)).status,200);
  await req("reviewer","moderation/"+id,"POST",{action:"hide",reason:"Hidden in local test"});
  await req(null,stream,"GET",null,404);
  assert.equal((await req("reviewer","moderation")).tracks.length,0);
  if(production){
    assert.ok(!(await page("/sitemap.xml")).includes("/bai/"+id));
    assert.ok(!(await page("/bai/"+id)).includes(form.title));
  }
  assert.equal((await req("one","submissions"))[0].reason,"Hidden in local test");
  await req("one", "upload/" + id, "DELETE");
  assert.equal(await (await mf.getR2Bucket("BUCKET")).head("opus/"+id),null);
  assert.deepEqual((await req("two",lp)).songs,[]);
  assert.deepEqual(await req(null,"trending"),[]);
  assert.equal(await db.prepare("SELECT count(*) n FROM copyright_cases WHERE track=?").bind(id).first("n"),0);
  const audit = (await db.prepare("SELECT * FROM audit_log WHERE track=? ORDER BY id").bind(id).all()).results;
  assert.deepEqual(audit.map(x=>x.action),["approve","resolve","hide","delete"]);
  assert.deepEqual(Object.keys(audit[0]).sort(),["action","created","id","rights_at","rights_basis","terms_version","track"]);
  assert.equal(audit[0].rights_basis,"original");
  assert.equal(audit[0].terms_version,form.terms);
  assert.ok(audit[0].rights_at>0);
  const retry = await req("one","upload","POST",form);
  const retryPart = await req("one","upload/"+retry.id+"/1","PUT",source);
  await req("one","upload/"+retry.id+"/publish","POST",{parts:[retryPart]});
  await req("reviewer","moderation/"+retry.id,"POST",{action:"reject",reason:"Thiếu căn cứ phát hành"});
  assert.equal((await req("one","submissions"))[0].reason,"Thiếu căn cứ phát hành");
  assert.deepEqual(await req("two","submissions"),[]);
  await req("one","upload/"+retry.id,"DELETE");
  assert.equal(await db.prepare("SELECT count(*) n FROM moderation_events WHERE track=?").bind(retry.id).first("n"),0);
  await req("two", stream, "GET", null, 404);
  assert.equal((await req("two", "me")).likes.length, 0);
  const bytes = 6 * 1024 * 1024,
    buf = Buffer.alloc(bytes);
  buf.write("RIFF");
  buf.writeUInt32LE(bytes - 8, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(48000, 24);
  buf.writeUInt32LE(192000, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(bytes - 44, 40);
  const wav = await req("one", "upload", "POST", {
    ...form,
    format: "WAV",
    bytes,
  });
  const parts = [
    await req(
      "one",
      "upload/" + wav.id + "/1",
      "PUT",
      buf.subarray(0, 5 * 1024 * 1024),
    ),
    await req(
      "one",
      "upload/" + wav.id + "/2",
      "PUT",
      buf.subarray(5 * 1024 * 1024),
    ),
  ];
  const wave = await req("one", "upload/" + wav.id + "/publish", "POST", {
    parts,
  });
  assert.equal(wave.status, "pending");
  await approve(wav.id);
  assert.equal((await req(null,"catalog?song="+wav.id)).songs[0].detail, "16 bit / 48 kHz");
  assert.deepEqual(
    Buffer.from(await (await req(null, "listen/" + wav.id)).arrayBuffer()),
    buf,
  );
  const mp3 = readFileSync("public/music/t1.mp3");
  const m = await req("one", "upload", "POST", {
    ...form,
    format: "MP3",
    bytes: mp3.length,
  });
  const p = await req("one", "upload/" + m.id + "/1", "PUT", mp3);
  await req("one", "upload/" + m.id + "/publish", "POST", { parts: [p] });
  const r2 = await mf.getR2Bucket("BUCKET");
  await req("reviewer","moderation/"+m.id,"POST",{action:"approve",reason:"Duyệt thử MP3",lossless_verified:true});
  assert.equal((await req(null,"catalog?song="+m.id)).songs[0].lossless_verified,0);
  assert.equal((await req(null,"catalog?song="+wav.id)).songs[0].lossless_verified,0);
  assert.ok(await r2.head("audio/"+wav.id));
  assert.ok(await r2.head("audio/"+m.id));
  await req("one","account","DELETE",{confirm:"wrong"},400);
  assert.ok((await req("one","me")).profile);
  // Miniflare treats a second abort as successful. Inject the rejection some R2 providers return.
  await req("expired","profile","POST",{name:"Kiểm thử",handle:"expired"});
  const old = await req("expired","upload","POST",form);
  const rightsCase=await req("two","copyright","POST",{...claim,track:m.id});
  await req("reviewer","moderation/"+rightsCase.reference+"/copyright","POST",{action:"hide",reason:"Chờ đối chiếu bản ghi"});
  await req(null,"listen/"+m.id,"GET",null,404);
  const appeal=await req("one","copyright","POST",{...claim,track:m.id,kind:"appeal"});
  await req("reviewer","moderation/"+appeal.reference+"/copyright","POST",{action:"reopen",reason:"Cần xem lại chứng cứ"});
  assert.ok((await req("reviewer","moderation")).pending.some(s=>s.id===m.id));
  const {api} = await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
  assert.equal((await api(new Request("https://test.local/api/catalog"),{DB:db,AURA_DEMO:"1"}).then(r=>r.json())).songs.filter(s=>s.id.startsWith("aura-")).length,9);
  const noKeys={DB:db,BUCKET:r2};
  assert.deepEqual(await (await api(new Request("https://test.local/api/sources"),noKeys)).json(),{youtube:false,jamendo:false});
  for(const name of ["youtube","jamendo"]){
    const res=await api(new Request("https://test.local/api/sources/"+name,{method:"POST",headers:{"x-aura":"1"},body:JSON.stringify({q:"tên bài"})}),noKeys);
    assert.equal(res.status,503);
  }
  const ownerRequest=path=>new Request("https://test.local/api/"+path,{headers:{"oai-authenticated-user-id":"owner"}});
  const localSettings={AURA_AUTH_MODE:"sites",DB:db,BUCKET:r2,AURA_ADMIN_IDS:"owner",AURA_RESERVED_BYTES:"9500000000"};
  const denied=await api(ownerRequest("admin/usage"),{DB:db,BUCKET:r2});
  assert.equal(denied.status,404);
  const localUsage=await api(ownerRequest("admin/usage"),localSettings);
  assert.match(localUsage.headers.get("cache-control"),/no-store/);
  const detail=await localUsage.json();
  assert.equal(detail.analytics,"off");assert.equal(detail.intake,false);
  assert.equal(detail.storage.reserved,9500000000);
  assert.equal((await api(ownerRequest("quota"),{...localSettings,AURA_MODERATOR_IDS:"reviewer"}).then(r=>r.json())).paused,true);
  assert.equal((await api(ownerRequest("quota"),{...localSettings,AURA_RESERVED_BYTES:"bad",AURA_MODERATOR_IDS:"reviewer"}).then(r=>r.json())).paused,true);
  const before=await db.prepare("SELECT used FROM storage_state").first("used");
  const failing=await api(new Request("https://test.local/api/upload",{method:"POST",headers:{"oai-authenticated-user-id":"quota2","x-aura":"1"},body:JSON.stringify(form)}),
    {AURA_AUTH_MODE:"sites",DB:db,BUCKET:{async createMultipartUpload(){throw Error("offline")}},AURA_MODERATOR_IDS:"reviewer"});
  assert.equal(failing.status,500);
  assert.equal(await db.prepare("SELECT used FROM storage_state").first("used"),before,"failed initiation frees reservation");
  const cookie="aura_sid="+crypto.randomUUID();
  const probe=(method,cookie)=>api(new Request("https://test.local/api/listen/"+wav.id,{method,headers:{Cookie:cookie,Range:"bytes=0-15"}}),
    {DB:db,BUCKET:r2,AURA_LISTEN_BYTES_HOUR:"16"});
  assert.equal((await probe("HEAD",cookie)).status,206);
  assert.equal((await probe("GET",cookie)).status,206);
  const over=await probe("GET",cookie);
  assert.equal(over.status,429);assert.ok(Number(over.headers.get("retry-after"))>0);
  assert.equal((await probe("GET","aura_sid="+crypto.randomUUID())).status,206);
  const {createHash}=await import("node:crypto");
  const salt=await db.prepare("SELECT salt FROM app_secret").first("salt");
  const hashed=createHash("sha256").update(salt+":usage:uid:limited").digest("hex");
  const windowEnd=(Math.floor(Date.now()/60000)+1)*60000;
  for(const [bucket,path,method] of [["profile","profile","POST"],["report","report/x","POST"],["favorite","favorite/x","PUT"],["create","upload","POST"],["upload","upload/x/1","PUT"]]){
    for(const expiry of [windowEnd,windowEnd+60000])await db.prepare("INSERT INTO usage_windows VALUES(?,?,?,999)").bind(bucket,hashed,expiry).run();
    await req("limited",path,method,{},429);
  }
  console.log("PASS independent copyright, appeals, webhook payloads and failures, write quotas and session bandwidth");
  let removed = [], aborted = false;
  const gone = await api(new Request("https://test.local/api/account", {
    method:"DELETE", headers:{"x-aura":"1","oai-authenticated-user-id":"expired"},body:JSON.stringify({confirm:"XÓA AURA"})
  }),{AURA_AUTH_MODE:"sites",DB:db,BUCKET:{
    resumeMultipartUpload:()=>({async abort(){aborted=true;throw Error("NoSuchUpload")}}),
    async delete(keys){removed=keys}
  }});
  assert.ok(aborted);
  assert.equal(gone.status,200,"NoSuchUpload must not block account deletion");
  assert.deepEqual(removed,["audio/"+old.id,"opus/"+old.id]);
  assert.equal((await req("expired","me")).profile,null);
  const unfinished = await req("one","upload","POST",form);
  const staleId = await db.prepare("SELECT upload FROM songs WHERE id=?").bind(unfinished.id).first("upload");
  await r2.resumeMultipartUpload("audio/"+unfinished.id,staleId).abort();
  await req("one","account","DELETE",{confirm:"XÓA AURA"});
  assert.equal((await req("one","me")).profile,null);
  assert.equal((await req("two","me")).profile.handle,"fan_toi");
  assert.equal((await req(null,"catalog?artist=nghet")).person,null);
  assert.equal((await req("reviewer","moderation")).pending.length,0);
  assert.equal((await req("reviewer","moderation")).artists.length,0);
  await req("one","account","DELETE",{confirm:"XÓA AURA"});
  assert.equal(await db.prepare("SELECT count(*) n FROM audit_log WHERE track=?").bind(wav.id).first("n"),2);
  assert.equal(await r2.head("audio/"+wav.id),null);
  assert.equal(await r2.head("audio/"+m.id),null);
  assert.equal(await r2.head("audio/"+unfinished.id),null);
  assert.equal(await r2.head("art/" + avatar.split("/").at(-1)),null);
  await req(null,"listen/"+wav.id,"GET",null,404);
  const finalUsage=await req("owner","admin/usage");
  assert.equal(finalUsage.storage.art+finalUsage.storage.drafts+finalUsage.storage.opus,0);
  assert.ok(finalUsage.month.listens>0 && finalUsage.month.classB>0);
  await db.prepare("DELETE FROM songs WHERE id='legacy-track'").run();
  assert.equal((await req(null,"catalog")).songs[0].id,"aura-0");
  assert.equal((await api(new Request("https://test.local/api/catalog"),{DB:db, AURA_DEMO:"1"}).then(x=>x.json())).songs.length,9);
  console.log("PASS Moderation transitions, artist reports, block/unblock, multipart WAV/MP3, isolated account deletion with R2 cleanup");
} finally {
  await mf.dispose();
}
