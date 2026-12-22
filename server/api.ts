import {identify,auth} from "./auth";
import {history} from "./history";
import {
  normalize,
  originals,
  MAX,
  PART,
  genres, moods,
  type Profile,
  type Song,
} from "../lib/music";
import {bandwidth,limitWrite,Limited,notify} from "./operations";
import { library } from "./library";
import { configured,searchOnline } from "./sources";
import { metadata, invalidateAssets, assetCache, vary } from "./metadata";
import { types, info, tag, byteRange, ensure, Failure } from "./audio";
import { isAllowedWrite } from "./request-policy";
import { UPLOAD_TERMS_VERSION } from "../lib/policy";

import {STOP_BYTES,type RequestCounts} from "../lib/capacity";
import {dashboard,inventory,ownerMessage,pauseMessage,quota,reclaim,removeFiles,reserveAsset,reservedBytes} from "./storage";
import {ensureAppData} from "./initialize";
import {countApi} from "./usage";

type Bindings = Cloudflare.Env;
type Entry = {
  id: string;
  owner: string;
  title: string;
  cover: string | null;
  upload: string | null;
  published: number | null;
  created: number;
  format: string;
  bytes: number;
  opus_bytes?:number;
  duration: number;
  moderation: string;
};
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const songSQL = `SELECT s.id,s.title,s.album,CASE WHEN s.terms_version='${UPLOAD_TERMS_VERSION}' AND s.moderation='approved' THEN 1 ELSE 0 END offline,s.genre,s.mood,s.bytes,s.opus_bytes,s.cover,s.format,s.lossless_verified,s.detail,s.duration,s.published,a.handle,a.name,a.avatar,s.credit,s.license_url licenseUrl,
 '/api/listen/'||s.id source FROM songs s JOIN artists a ON a.uid=s.owner WHERE s.published IS NOT NULL AND s.moderation IN ('legacy','approved') AND a.deleting IS NULL AND a.suspended IS NULL `;
const clean = (x: unknown, n: number, min = 0) => {
  ensure(typeof x === "string", "Hãy kiểm tra lại thông tin đã nhập.");
  const val = x.normalize("NFC").trim();
  ensure(
    val.length >= min &&
      val.length <= n &&
      !/[\u0000-\u0008\u000b-\u001f]/.test(val),
    "Độ dài hoặc ký tự không hợp lệ.",
  );
  return val;
};
async function read(req: Request, max: number) {
  const reader = req.body?.getReader();
  ensure(reader, "Không có dữ liệu.");
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) {
      await reader.cancel();
      throw new Failure("Tệp quá lớn.", 413);
    }
    chunks.push(value);
  }
  const b = new Uint8Array(n);
  let offset = 0;
  for (const chunk of chunks) {
    b.set(chunk, offset);
    offset += chunk.length;
  }
  return b;
}
async function body(req: Request) {
  const raw = await read(req, 32000);
  try {
    const obj = JSON.parse(new TextDecoder().decode(raw));
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
  } catch {}
  throw new Failure("Nội dung yêu cầu không hợp lệ.");
}
const nf = "Không tìm thấy nội dung này.";
const noStorage = "Máy chủ cá nhân chưa bật lưu tệp.";
const key = (id: string) => "audio/" + id;
const artKey = (s: string) => "art/" + s.split("/").pop();
async function handle(req: Request, env:Bindings, metrics:RequestCounts) {
  const { DB: db, BUCKET: r2, AURA_LISTEN_BYTES_HOUR, AURA_DEMO, AURA_MODERATOR_IDS, AURA_MODERATOR_EMAILS }=env;
  const reserved=reservedBytes(env.AURA_RESERVED_BYTES);
  const url = new URL(req.url),
    [, , op, id = "", param = ""] = url.pathname.split("/");
  const user=await identify(req,env);
  if(op==="auth")return auth(req,env,user,body);
  const {uid,device}=user;
  const split = (list?: string) => (list || "").split(",").map((x) => x.trim()).filter(Boolean);
  const admin=!!r2 && !device && !!uid && split(env.AURA_ADMIN_IDS).includes(uid);
  const moderatorIds = split(AURA_MODERATOR_IDS);
  const moderatorEmails = split(AURA_MODERATOR_EMAILS).map((x) => x.toLowerCase());
  const email = user.email.trim().toLowerCase();
  const intake = !!r2 && Boolean(moderatorIds.length || moderatorEmails.length);
  const moderator = !!r2 && !device && !!uid && (moderatorIds.includes(uid) || (!!email && moderatorEmails.includes(email)));
  const method = req.method,
    get = method === "GET" || method === "HEAD",
    now = Date.now();
  const sql = (s: string, ...args: (string | number | null)[]) =>
    args.length ? db.prepare(s).bind(...args) : db.prepare(s);
  const profile = () =>
    sql(
      "SELECT handle,name,bio,avatar,deleting,suspended FROM artists WHERE uid=?",
      uid,
    ).first<Profile & { deleting: number | null; suspended: number | null }>();
  if(op==="sources"){
    if(method==="GET" && url.pathname==="/api/sources")return json(configured(env));
    ensure(method==="POST" && id==="youtube" && url.pathname==="/api/sources/"+id,nf,404);
    ensure(isAllowedWrite(req),"Yêu cầu bị từ chối.",403);
    return json(await searchOnline(req,env,uid,id,await body(req),now));
  }
  if(!get && op!=="admin" && (uid || op==="plays" || op==="copyright") && isAllowedWrite(req))
    await limitWrite(req,db,uid,op,id,now);
  if(op==="history")return json(await history(req,db,uid,id,songSQL,body));
  if(op==="admin"){
    ensure(admin && r2,nf,404);
    if(!get && isAllowedWrite(req))await limitWrite(req,db,uid,op,id,now);
    if(id==="usage" && method==="GET"){
      await countApi(db,metrics,true);
      metrics.api=0;
      return json(await dashboard(env,now,intake));
    }
    if(id==="inventory" && method==="POST"){
      ensure(isAllowedWrite(req),"Yêu cầu bị từ chối.",403);
      await inventory(db,r2,now,metrics);
      return json({ok:true});
    }
    if(id==="intake" && method==="PATCH"){
      ensure(isAllowedWrite(req),"Yêu cầu bị từ chối.",403);
      const {paused}=await body(req);
      ensure(typeof paused==="boolean");
      await sql("UPDATE storage_state SET paused=? WHERE id=1",Number(paused)).run();
      return json({paused});
    }
    throw new Failure(nf,404);
  }
  if(op==="quota" && method==="GET"){
    ensure(uid,"Vui lòng đăng nhập.",401);
    if(!r2)return json({used:0,remaining:0,drafts:0,paused:true});
    const q=await quota(db,uid,reserved);
    return json({...q,paused:q.paused||!intake});
  }
  if(op==="copyright" && method==="POST" && !id){
    ensure(isAllowedWrite(req),"Yêu cầu bị từ chối.",403);
    const data=await body(req);
    const contact=clean(data.contact,254,5),claimant=clean(data.claimant,120,2);
    const evidence=clean(data.evidence,2400,20),track=clean(data.track,64,1);
    ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && data.confirm===true,"Kiểm tra email và xác nhận thông tin.");
    ensure(["takedown","appeal"].includes(data.kind),"Loại yêu cầu không hợp lệ.");
    const ref=crypto.randomUUID();
    const inserted=await sql(`INSERT INTO copyright_cases(id,track,kind,contact,claimant,evidence,created)
      SELECT ?,id,?,?,?,?,? FROM songs WHERE id=? AND moderation IN ('approved','legacy','hidden','rejected')`,
      ref,data.kind,contact,claimant,evidence,now,track).run();
    ensure(inserted.meta.changes,nf,404);
    return json({reference:ref});
  }
  if(["trending","playlists","follows","stats","plays"].includes(op))
    return json(await library(req,db,uid,songSQL,body,clean,!r2));
  if (get && op==="upload" && id){
    ensure(uid,"Cần đăng nhập.",401);
    ensure(r2,noStorage,403);
    const draft=await sql("SELECT id,upload AS uploadId,moderation,created,cover FROM songs WHERE id=? AND owner=?",id,uid).first();
    ensure(draft,nf,404);
    const parts=(await sql("SELECT partNumber,etag FROM upload_parts WHERE track=? ORDER BY partNumber",id).all()).results;
    return json({...draft,parts});
  }
  if (get && op === "me") {
    const person = uid ? await profile() : null;
    const likes = person
      ? (
          await sql(
            "SELECT track FROM favorites WHERE uid=? ORDER BY saved DESC",
            uid,
          ).all<{ track: string }>()
        ).results.map((r) => r.track)
      : [];
    const blocked = person && !person.deleting ? (await sql(
      "SELECT a.handle,a.name FROM blocked_artists b JOIN artists a ON a.uid=b.artist WHERE b.listener=? AND a.deleting IS NULL ORDER BY a.handle",
      uid,
    ).all<{handle: string; name: string}>()).results : [];
    return json({ mediaStorage:!!r2, canUpload:device&&user.upload&&intake, authenticated: !!uid, profile: person?.deleting ? null : person,
      deleting: !!person?.deleting, moderator, admin, suspended: !!person?.suspended, likes: person?.deleting ? [] : likes, blocked });
  }
  if (get && op === "album" && id && !param) {
    // Resolve from a visible track, not an artist name supplied by the browser.
    // NULL albums are independent singles. Each artist can publish at most 100 tracks.
    const visible = songSQL+
      " AND NOT EXISTS (SELECT 1 FROM blocked_artists b WHERE b.artist=s.owner AND b.listener=?)";
    const songs=(await sql(
      "WITH anchor AS ("+visible+" AND s.id=?) "+visible+
      " AND s.owner=(SELECT uid FROM artists WHERE handle=(SELECT handle FROM anchor))"+
      " AND (s.album=(SELECT album FROM anchor) OR s.id=(SELECT id FROM anchor))"+
      " ORDER BY s.published,s.id",uid,id,uid).all<Song>()).results;
    ensure(songs.length,nf,404);
    return json({songs});
  }
  if (get && op === "catalog") {
    const q = normalize((url.searchParams.get("q") || "").slice(0, 128));
    const artist = url.searchParams.get("artist") || "",
      item = url.searchParams.get("song") || "";
    const liked = url.searchParams.get("liked") === "1";
    const savedParam = url.searchParams.get("saved");
    // Guests submit IDs, not copies of track records. Always apply normal publication filters.
    const saved = savedParam === null ? null : [...new Set(savedParam.slice(0, 2610)
      .split(",").filter((id) => /^[a-z0-9-]{1,64}$/.test(id)))].slice(0, 40);
    if (saved && !saved.length) return json({ songs: [], person: null, more: false });
    const cursor=url.searchParams.get("after");
    const publicFeed=!uid && [...url.searchParams.keys()].every(k=>["artist","q","song","after","genre","mood"].includes(k));
    const result=(value:unknown)=>{
      const response=json(value);
      if(publicFeed){
        response.headers.set("Cache-Control","public, max-age=30, s-maxage=60, must-revalidate");
        response.headers.set("Vary",vary);
      }
      return response;
    };
    const filters: string[] = [],
      args: (string | number)[] = [];
    if (uid) {
      filters.push("NOT EXISTS(SELECT 1 FROM blocked_artists b WHERE b.listener=? AND b.artist=s.owner)");
      args.push(uid);
    }
    if (q) {
      filters.push("s.rowid IN (SELECT rowid FROM song_search WHERE song_search MATCH ?)");
      args.push(q.split(" ").map(token=>'"'+token+'"*').join(" AND "));
    }
    const genre=url.searchParams.get("genre"),mood=url.searchParams.get("mood");
    if(genre){filters.push("s.genre=?");args.push(genre)}
    if(mood){filters.push("s.mood=?");args.push(mood)}
    if(cursor!==null){
      const match=/^([0-9]{1,15}):([a-zA-Z0-9_-]{1,64})$/.exec(cursor);
      ensure(match,"Mốc phân trang không hợp lệ.");
      filters.push("(s.published<? OR (s.published=? AND s.id>?))");
      args.push(Number(match[1]),Number(match[1]),match[2]);
    }
    if (artist) {
      filters.push("a.handle=?");
      args.push(artist);
    }
    if (item) {
      filters.push("s.id=?");
      args.push(item);
    }
    if (saved) {
      filters.push("s.id IN (" + saved.map(() => "?").join(",") + ")");
      args.push(...saved);
    }
    if (liked) {
      filters.push(
        "EXISTS(SELECT 1 FROM favorites f WHERE f.uid=? AND f.track=s.id)",
      );
      args.push(uid);
    }
    const constraint = filters.length ? "AND " + filters.join(" AND ") : "";
    const songs = (
      await sql(
        songSQL +
          constraint +
          " ORDER BY s.published DESC,s.id LIMIT 61",
        ...args,
      ).all<Song>()
    ).results;
    const likes = liked
      ? (
          await sql("SELECT track FROM favorites WHERE uid=?", uid).all<{
            track: string;
          }>()
        ).results.map((l) => l.track)
      : [];
    const showDemo = !cursor && (AURA_DEMO==="1" || (!songs.length && !(await sql(songSQL+" LIMIT 1").first())));
    const demo = !showDemo
      ? []
      : originals.filter(
          (s) =>
            (!genre || s.genre===genre) && (!mood || s.mood===mood) &&
            (!item || s.id === item) &&
            (!artist || s.handle === artist) &&
            (!liked || likes.includes(s.id)) &&
            (!saved || saved.includes(s.id)) &&
            normalize([s.title, s.name, s.handle].join(" ")).includes(q),
        );
    const person = artist
      ? (await sql(
          "SELECT name,handle,avatar,bio FROM artists a WHERE handle=? AND deleting IS NULL AND suspended IS NULL AND NOT EXISTS(SELECT 1 FROM blocked_artists b WHERE b.listener=? AND b.artist=a.uid)",
          artist, uid,
        ).first<Profile>()) ||
        (demo[0]
          ? {
              name: demo[0].name,
              handle: artist,
              bio: "Nghệ sĩ minh họa của AURA Studio. Các bản thu trong bộ sưu tập được sáng tác cho AURA Music.",
              avatar: null,
            }
          : null)
      : null;
    const available = songs.slice(0, 60).concat(demo);
    if (saved) {
      const byId = new Map(available.map((track) => [track.id, track]));
      return json({ songs: saved.flatMap((id) => byId.has(id) ? [byId.get(id)!] : []), person: null, more: false });
    }
    return result({
      after:songs.length>60 ? songs[59].published+":"+songs[59].id : null,
      songs: available,
      person,
      more: songs.length > 60,
    });
  }
  if (get && op === "art") {
    ensure(r2,nf,404);
    ensure(/^[a-f0-9-]{36}$/.test(id), nf, 404);
    const k = "/api/art/" + id;
    const art=await metadata("art/"+id,()=>sql(
        "SELECT 1 FROM artists WHERE avatar=? AND deleting IS NULL AND suspended IS NULL UNION ALL SELECT 1 FROM songs s JOIN artists a ON a.uid=s.owner WHERE s.cover=? AND s.published IS NOT NULL AND s.moderation IN ('legacy','approved') AND a.deleting IS NULL AND a.suspended IS NULL LIMIT 1",
        k,
        k,
      ).first());
    ensure(art.value,nf,404);
    metrics.classB++;
    const asset = await r2.get("art/" + id);
    ensure(asset, nf, 404);
    return new Response(method === "HEAD" ? null : asset.body, {
      headers: {
        "Content-Type": "image/webp", "Content-Length":String(asset.size),
        "X-Content-Type-Options": "nosniff",
        "cache-control": assetCache(art.until,!!uid), "Vary":vary,
      },
    });
  }
  if (get && (op === "listen" || op === "review-audio")) {
    ensure(r2,nf,404);
    if (op === "review-audio") ensure(moderator, nf, 404);
    const select = () => (op === "review-audio"
      ? sql("SELECT s.bytes,s.opus_bytes,s.format FROM songs s JOIN artists a ON a.uid=s.owner WHERE s.id=? AND s.upload IS NULL AND s.moderation IN ('pending','approved','legacy','hidden') AND a.deleting IS NULL", id)
      : sql("SELECT s.bytes,s.opus_bytes,s.format FROM songs s JOIN artists a ON a.uid=s.owner WHERE s.id=? AND s.published IS NOT NULL AND s.moderation IN ('legacy','approved') AND a.deleting IS NULL AND a.suspended IS NULL AND NOT EXISTS(SELECT 1 FROM blocked_artists b WHERE b.listener=? AND b.artist=s.owner)", id, uid)
    ).first<Entry>();
    const {value:t,until}=op==="review-audio"?{value:await select(),until:0}:
      await metadata(JSON.stringify([id,uid]),select);
    ensure(t, nf, 404);
    const opus=param==="opus";
    ensure(!param || (opus && t.opus_bytes),nf,404);
    const size=opus?t.opus_bytes!:t.bytes;
    const h = req.headers.get("range"),
      range = byteRange(h, size);
    if (!range)
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": "bytes */" + size },
      });
    const { start, end } = range,
      length = end - start + 1;
    const headers = new Headers({
      "Content-Type": opus?"audio/ogg":types[t.format],
      "Cache-Control": assetCache(until,!!uid || op!=="listen"),"Vary":vary,
      "Accept-Ranges": "bytes",
      "Content-Length": String(length),
      "X-Content-Type-Options": "nosniff",
    });
    if (h) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    if(method==="GET" && op==="listen")await bandwidth(req,db,uid,length,now,AURA_LISTEN_BYTES_HOUR);
    if(method!=="HEAD")metrics.classB++;
    const obj =
      method === "HEAD"
        ? null
        : await r2.get(opus?"opus/"+id:key(id), { range: { offset: start, length } });
    ensure(obj || method === "HEAD", nf, 404);
    return new Response(obj?.body ?? null, { status: h ? 206 : 200, headers });
  }
  if (get && op === "moderation") {
    ensure(moderator, nf, 404);
    const pending = (await sql(`SELECT s.id,s.title,s.genre,s.duration,s.format,s.submitted,a.handle,s.rights_basis,s.license_url,s.credit
      FROM songs s JOIN artists a ON a.uid=s.owner
      WHERE s.moderation='pending' AND a.deleting IS NULL AND a.suspended IS NULL ORDER BY s.submitted ASC LIMIT 100`).all()).results;
    const tracks = (await sql(`SELECT r.track,r.reason,r.created,s.title,s.moderation,a.handle
      FROM reports r JOIN songs s ON s.id=r.track JOIN artists a ON a.uid=s.owner
      WHERE r.resolved IS NULL AND a.deleting IS NULL ORDER BY r.created ASC LIMIT 100`).all()).results;
    const artists = (await sql(`SELECT a.handle,a.name,r.reason,r.created FROM artist_reports r JOIN artists a ON a.uid=r.subject
      WHERE r.resolved IS NULL AND a.deleting IS NULL ORDER BY r.created ASC LIMIT 100`).all()).results;
    const events = (await sql(`SELECT e.track,s.title,e.action,e.reason,e.created
      FROM moderation_events e JOIN songs s ON s.id=e.track ORDER BY e.id DESC LIMIT 100`).all()).results;
    const artistEvents = (await sql(`SELECT a.handle,a.name,e.action,e.reason,e.created
      FROM artist_moderation_events e JOIN artists a ON a.uid=e.subject ORDER BY e.id DESC LIMIT 100`).all()).results;
    const suspended = (await sql("SELECT handle,name,suspended FROM artists WHERE suspended IS NOT NULL AND deleting IS NULL ORDER BY suspended DESC LIMIT 100").all()).results;
    const cases=(await sql("SELECT c.*,s.title,s.moderation FROM copyright_cases c JOIN songs s ON c.track=s.id WHERE c.resolved IS NULL ORDER BY c.created LIMIT 100").all()).results;
    return json({pending,tracks,artists,events,artistEvents,suspended,cases});
  }
  if (get && op === "submissions") {
    ensure(uid, "Vui lòng đăng nhập.", 401);
    const owner = await profile();
    ensure(owner && !owner.deleting, nf, 404);
    return json((await sql(`SELECT id,title,moderation,submitted,published,
      CASE WHEN moderation IN ('hidden','rejected') THEN
      (SELECT e.reason FROM moderation_events e WHERE e.track=s.id AND e.action IN ('hide','reject') ORDER BY e.id DESC LIMIT 1) END AS reason
      FROM songs s WHERE owner=? AND moderation<>'draft' ORDER BY created DESC LIMIT 100`, uid).all()).results);
  }
  ensure(!get, nf, 404);
  ensure(uid, "Vui lòng đăng nhập để tiếp tục.", 401);
  ensure(
    isAllowedWrite(req),
    "Yêu cầu bị từ chối.",
    403,
  );
  if(op==="moderation" && id && method==="PUT" && param==="opus"){
    ensure(moderator && r2,nf,404);
    const s=await sql("SELECT bytes FROM songs WHERE id=? AND moderation='pending'",id).first<Entry>();
    ensure(s,nf,404);
    const size=Number(req.headers.get("content-length")||req.headers.get("x-aura-size"));
    ensure(Number.isSafeInteger(size) && size>=64 && size<=96*1024*1024 && req.body,"Chọn tệp Opus Ogg dưới 96 MiB.");
    const k="opus/"+id;
    await reserveAsset(db,k,size,reserved);
    try {
      const stream=new FixedLengthStream(size);
      metrics.classA++;
      const [obj]=await Promise.all([
        r2.put(k,stream.readable,{httpMetadata:{contentType:"audio/ogg"},onlyIf:{etagDoesNotMatch:"*"}}),
        req.body.pipeTo(stream.writable)
      ]);
      ensure(obj,"Đã có bản nén.",409);
      try {
        metrics.classB++;
        const head=await r2.get(k,{range:{offset:0,length:64}});
        const b=new Uint8Array(await head!.arrayBuffer());
        ensure(tag(b)==="OggS" && tag(b,28)==="Opus" && tag(b,32)==="Head" && obj.size===size,"Tệp Opus Ogg không hợp lệ.");
        const linked=await sql("UPDATE songs SET opus_bytes=? WHERE id=? AND moderation='pending' AND opus_bytes IS NULL",size,id).run();
        ensure(linked.meta.changes,"Bài đã được xử lý.",409);
      }catch(e){await r2.delete(k);throw e}
    } catch(e) {
      // Never discard a previously stored object following a conditional write failure.
      metrics.classB++;
      if(!await r2.head(k))await reclaim(db,[k]);
      throw e;
    }
    return json({ok:true});
  }
  if (op === "moderation" && id && method === "POST") {
    ensure(moderator, nf, 404);
    const data = await body(req);
    const action = data.action;
    const reason = clean(data.reason, 300, 5);
    if(param==="copyright"){
      ensure(["resolve","hide","reopen"].includes(action),"Thao tác không hợp lệ.");
      const available=action==="hide"?" AND moderation IN ('legacy','approved')":action==="reopen"?" AND moderation IN ('hidden','rejected')":"";
      const current="SELECT track FROM copyright_cases WHERE id=? AND resolved IS NULL";
      const ops=[sql(`INSERT INTO moderation_events(track,action,reason,created)
        SELECT id,?,?,? FROM songs WHERE id=(`+current+")"+available,action,reason,now,id)];
      if(action==="hide")ops.push(sql("UPDATE songs SET moderation='hidden',lossless_verified=0 WHERE id=("+current+") AND moderation IN ('legacy','approved')",id));
      if(action==="reopen")ops.push(sql("UPDATE songs SET moderation='pending',submitted=?,published=NULL WHERE id=("+current+") AND moderation IN ('hidden','rejected')",now,id));
      ops.push(sql(`UPDATE copyright_cases SET resolved=?,outcome=? WHERE id=? AND resolved IS NULL AND EXISTS
        (SELECT 1 FROM moderation_events e WHERE e.track=copyright_cases.track AND e.created=? AND e.action=?)`,now,action,id,now,action));
      const [logged]=await db.batch(ops);
      ensure(logged.meta.changes,"Yêu cầu đã xử lý hoặc trạng thái bài đã đổi.",409);
      return json({ok:true});
    }
    if (param === "artist") {
      ensure(["resolve","suspend","restore"].includes(action), "Thao tác không hợp lệ.");
      const filter = action === "suspend" ? "suspended IS NULL" : action === "restore" ? "suspended IS NOT NULL" :
        "EXISTS(SELECT 1 FROM artist_reports r WHERE r.subject=artists.uid AND r.resolved IS NULL)";
      const operations = [sql(`INSERT INTO artist_moderation_events(subject,action,reason,created)
          SELECT uid,?,?,? FROM artists WHERE handle=? AND deleting IS NULL AND ${filter}`, action, reason, now, id)];
      if (action !== "resolve") operations.push(sql(`UPDATE artists SET suspended=? WHERE handle=? AND deleting IS NULL AND ${filter}`, action === "suspend" ? now : null, id));
      if (action !== "restore") operations.push(sql(`UPDATE artist_reports SET resolved=? WHERE subject=(SELECT uid FROM artists WHERE handle=?) AND resolved IS NULL`, now, id));
      const [logged] = await db.batch(operations);
      ensure(logged.meta.changes, "Không có báo cáo cần xử lý.", 409);
      return json({ ok: true });
    }
    let condition: string, value: string | null;
    if (action === "approve") { condition = "moderation='pending'"; value = "approved"; }
    else if (action === "hide") { condition = "moderation IN ('legacy','approved')"; value = "hidden"; }
    else if (action === "reject") { condition = "moderation='pending'"; value = "rejected"; }
    else if (action === "resolve") { condition = "EXISTS(SELECT 1 FROM reports WHERE track=songs.id AND resolved IS NULL)"; value = null; }
    else throw new Failure("Thao tác không hợp lệ.");
    const stmts = [sql(`INSERT INTO moderation_events(track,action,reason,created)
      SELECT id,?,?,? FROM songs WHERE id=? AND ${condition}`, action, reason, now, id)];
    if (value) stmts.push(sql(`UPDATE songs SET moderation=?,lossless_verified=CASE WHEN ?='approved' AND format IN ('FLAC','WAV') THEN ? ELSE 0 END,published=CASE WHEN ?='approved' THEN ? ELSE published END
      WHERE id=? AND ${condition}`, value, value, Number(data.lossless_verified === true), value, now, id));
    if (action === "resolve" || action === "hide") stmts.push(sql("UPDATE reports SET resolved=? WHERE track=? AND resolved IS NULL", now, id));
    const results = await db.batch(stmts);
    ensure(results[0].meta.changes, "Trạng thái đã đổi hoặc không có báo cáo cần xử lý.", 409);
    return json({ok: true});
  }
  const me = await profile();
  if (op === "account" && method === "DELETE") {
    const data = await body(req);
    ensure(data.confirm === "XÓA AURA", "Cần xác nhận xóa tài khoản AURA.");
    if (!me) return json({ok: true});
    // Do not tombstone a pre-existing media account if its bucket is disconnected.
    if(!r2)ensure(!me.avatar && !await sql("SELECT 1 FROM songs WHERE owner=? LIMIT 1",uid).first(),noStorage,409);
    await sql("UPDATE artists SET deleting=COALESCE(deleting,?) WHERE uid=?", now, uid).run();
    const owned = (await sql("SELECT id,cover,upload FROM songs WHERE owner=?", uid).all<Entry>()).results;
    const avatar = (await sql("SELECT avatar FROM artists WHERE uid=?", uid).first<{ avatar: string | null }>())?.avatar;
    const keys: string[] = avatar ? [artKey(avatar)] : [];
    for (const track of owned) {
      if (track.upload && r2) {
        try { await r2.resumeMultipartUpload(key(track.id), track.upload).abort(); }
        catch { /* Expired multipart sessions must not prevent object and DB cleanup. */ }
      }
      keys.push(key(track.id),"opus/"+track.id);
      if (track.cover) keys.push(artKey(track.cover));
    }
    if(r2)await removeFiles(db,r2,keys);
    await db.batch([
      sql("DELETE FROM favorites WHERE track IN (SELECT id FROM songs WHERE owner=?)", uid),
      sql("DELETE FROM artists WHERE uid=? AND deleting IS NOT NULL", uid),
    ]);
    return json({ok: true});
  }
  ensure(!me?.deleting, "Tài khoản đang được xóa. Hãy mở lại trang xóa để thử tiếp.", 409);
  ensure(!me?.suspended, "Hồ sơ đang bị ẩn và không thể thay đổi nội dung.", 403);
  if (op === "profile" && (method === "POST" || method === "PATCH")) {
    ensure(
      method === "POST" ? !me : me,
      me ? "Bạn đã đăng ký AURA." : "Bạn chưa tạo hồ sơ.",
      409,
    );
    const data = await body(req),
      name = clean(data.name, 48, 1),
      bio = clean(data.bio || "", 400);
    const handle = me?.handle ?? clean(data.handle, 26, 3).toLowerCase();
    ensure(
      /^[a-z0-9_]{3,26}$/.test(handle),
      "Tên người dùng cần 3–26 ký tự gồm chữ thường không dấu, số hoặc dấu gạch dưới.",
    );
    ensure(
      !originals.some((t) => t.handle === handle) &&
        !["aura", "admin", "studio", "support"].includes(handle),
      "Tên người dùng này đã có người sử dụng.",
      409,
    );
    const words = normalize(name + " " + handle);
    if (me)
      await sql(
        "UPDATE artists SET name=?,bio=?,keywords=? WHERE uid=?",
        name,
        bio,
        words,
        uid,
      ).run();
    else {
      const insert = await sql(
        "INSERT OR IGNORE INTO artists(uid,handle,name,bio,keywords,created) VALUES(?,?,?,?,?,?)",
        uid,
        handle,
        name,
        bio,
        words,
        now,
      ).run();
      ensure(insert.meta.changes, "Tên người dùng này đã được đăng ký.", 409);
    }
    return json(await profile());
  }
  ensure(me, "Hãy tạo hồ sơ AURA trước.", 403);
  const putArt = async () => {
    ensure(r2,noStorage,403);
    const pic = await read(req, 1024 * 1024);
    ensure(
      pic.length >= 32 &&
        tag(pic) === "RIFF" &&
        tag(pic, 8) === "WEBP" &&
        ["VP8 ", "VP8L", "VP8X"].includes(tag(pic, 12)),
      "Ảnh không hợp lệ.",
    );
    const name = crypto.randomUUID();
    const k="art/"+name;
    await reserveAsset(db,k,pic.length,reserved);
    metrics.classA++;
    try {
      await r2.put(k,pic,{httpMetadata:{contentType:"image/webp"}});
    } catch (e) {
      await removeFiles(db,r2,[k]);
      throw e;
    }
    return "/api/art/" + name;
  };
  if (op === "avatar" && method === "PUT") {
    ensure(r2,noStorage,403);
    const path = await putArt();
    const changed = await sql("UPDATE artists SET avatar=? WHERE uid=? AND deleting IS NULL AND avatar IS ?", path, uid, me.avatar).run();
    if (!changed.meta.changes) {
      await removeFiles(db,r2,[artKey(path)]);
      throw new Failure("Hồ sơ vừa thay đổi. Hãy tải lại trang.", 409);
    }
    if (me.avatar) await removeFiles(db,r2,[artKey(me.avatar)]);
    return json({ avatar: path });
  }
  if ((op === "block" || op === "report-artist") && id) {
    const target = await sql("SELECT uid FROM artists WHERE handle=? AND uid<>? AND deleting IS NULL", id, uid).first<{uid: string}>();
    ensure(target, nf, 404);
    if (op === "block" && method === "PUT") {
      await sql("INSERT OR IGNORE INTO blocked_artists(listener,artist,created) VALUES(?,?,?)", uid, target.uid, now).run();
    } else if (op === "block" && method === "DELETE") {
      await sql("DELETE FROM blocked_artists WHERE listener=? AND artist=?", uid, target.uid).run();
    } else if (op === "report-artist" && method === "POST") {
      const reason = clean((await body(req)).reason, 500, 5);
      await sql(`INSERT INTO artist_reports(reporter,subject,reason,created) VALUES(?,?,?,?)
        ON CONFLICT(reporter,subject) DO UPDATE SET reason=excluded.reason,created=excluded.created,resolved=NULL`, uid,target.uid,reason,now).run();
    } else throw new Failure(nf, 404);
    return json({ok: true});
  }
  if (op === "favorite" && id) {
    if (method === "PUT") {
      ensure(
        originals.some((s) => s.id === id) ||
          (await sql(
            "SELECT s.id FROM songs s JOIN artists a ON a.uid=s.owner WHERE s.id=? AND s.published IS NOT NULL AND s.moderation IN ('legacy','approved') AND a.deleting IS NULL AND a.suspended IS NULL AND NOT EXISTS(SELECT 1 FROM blocked_artists b WHERE b.listener=? AND b.artist=s.owner)",
            id, uid,
          ).first()),
        nf,
        404,
      );
      await sql(
        "INSERT OR IGNORE INTO favorites (uid,track,saved) VALUES(?,?,?)",
        uid,
        id,
        now,
      ).run();
    } else if (method === "DELETE")
      await sql("DELETE FROM favorites WHERE uid=? AND track=?", uid, id).run();
    else throw new Failure(nf, 404);
    return json({ ok: true });
  }
  if (op === "report" && id && method === "POST") {
    const reason = clean((await body(req)).reason, 500, 5);
    ensure(
      await sql(
        "SELECT 1 FROM songs s JOIN artists a ON a.uid=s.owner WHERE s.id=? AND s.published IS NOT NULL AND s.moderation IN ('legacy','approved') AND a.deleting IS NULL AND a.suspended IS NULL",
        id,
      ).first(),
      nf,
      404,
    );
    await sql(
      "INSERT OR REPLACE INTO reports(uid,track,reason,created) VALUES(?,?,?,?)",
      uid,
      id,
      reason,
      now,
    ).run();
    return json({ ok: true });
  }
  const discard = async (s: Entry) => {
    ensure(r2,noStorage,403);
    const res = await sql(
      "DELETE FROM songs WHERE owner=? AND id=? AND published IS ? AND moderation=?",
      s.owner,
      s.id,
      s.published,s.moderation,
    ).run();
    if (!res.meta.changes) return;
    if (s.upload)
      await r2
        .resumeMultipartUpload(key(s.id), s.upload)
        .abort()
        .catch(() => {});
    await removeFiles(db,r2,[key(s.id),"opus/"+s.id,...(s.cover ? [artKey(s.cover)] : [])]);
    await sql("DELETE FROM favorites WHERE track=?", s.id).run();
  };
  if (op === "upload" && !id && method === "POST") {
    ensure(r2,noStorage,403);
    ensure(intake, "AURA chưa mở nhận nhạc mới. Hãy thử lại khi có người duyệt.", 503);
    const data = await body(req),
      title = clean(data.title, 120, 1),
      album = clean(data.album ?? "", 100).replace(/\s+/gu," ") || null,
      genre = clean(data.genre, 32),
      mood = clean(data.mood||"Khác",32),
      bytes = Number(data.bytes),
      format = clean(data.format, 8),
      duration = Number(data.duration);
    ensure(data.rights === true, "Cần xác nhận quyền phát hành.");
    ensure(data.terms === UPLOAD_TERMS_VERSION, "Hãy đọc và chấp thuận điều khoản đăng nhạc hiện hành.");
    const basis = clean(data.basis, 20, 1);
    ensure(["original","permission","open"].includes(basis), "Chọn căn cứ quyền phát.");
    const credit = clean(data.credit || "", 240, basis === "open" ? 1 : 0);
    let licenseUrl: string | null = null;
    if (basis === "open") {
      const candidate = clean(data.licenseUrl, 500, 1);
      try {
        const u = new URL(candidate);
        if (u.protocol === "https:" && !u.username && !u.password) licenseUrl = u.href;
      } catch {}
      ensure(licenseUrl, "Cần link HTTPS đến giấy phép hoặc trang nguồn có ghi giấy phép.");
    }
    ensure(
      genres.includes(genre) && moods.includes(mood) && Object.hasOwn(types, format),
      "Thể loại hoặc định dạng không được hỗ trợ.",
    );
    ensure(
      Number.isSafeInteger(bytes) && bytes >= 44 && bytes <= MAX,
      "Dung lượng tối đa 300 MB.",
    );
    ensure(
      Number.isFinite(duration) && duration >= 1 && duration <= 7200,
      "Hãy chọn bài dài từ 1 giây đến 2 giờ.",
    );
    const stale = (
      await sql(
        "SELECT * FROM songs WHERE moderation='draft' AND created<? ORDER BY (owner=?) DESC, created LIMIT 4",
        now - 86400000,uid,
      ).all<Entry>()
    ).results;
    for (const s of stale) await discard(s);
    const next = crypto.randomUUID();
    const res = await sql(
      `INSERT INTO songs(id,owner,title,album,keywords,genre,mood,bytes,duration,format,created,rights_at,terms_version,moderation,rights_basis,license_url,credit)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,?,? WHERE EXISTS(SELECT 1 FROM artists WHERE uid=? AND deleting IS NULL) AND (SELECT coalesce(sum(bytes),0) FROM songs WHERE owner=?)+?<=?
    AND EXISTS (SELECT 1 FROM storage_state WHERE id=1 AND paused=0 AND used+external_bytes+?<=?)
    AND (SELECT count(*) FROM songs WHERE owner=? AND moderation='draft')<4 AND (SELECT count(*) FROM songs WHERE owner=?)<100`,
      next,
      uid,
      title,
      album,
      normalize(title),
      genre,
      mood,
      bytes,
      duration,
      format,
      now,
      now,
      UPLOAD_TERMS_VERSION,
      basis, licenseUrl, credit || null,
      uid,
      uid,
      bytes,MAX,
      bytes,STOP_BYTES-reserved,
      uid,
      uid,
    ).run();
    if(!res.meta.changes){
      const available=await quota(db,uid,reserved);
      if(available.remaining<bytes)throw new Failure(ownerMessage,409);
      const state=await sql("SELECT used+external_bytes AS used FROM storage_state WHERE id=1").first<number>("used");
      if(available.paused || state===null || state+reserved+bytes>STOP_BYTES)throw new Failure(pauseMessage,409);
      throw new Failure("Bạn đã đạt giới hạn 100 bài hoặc 4 bản nháp.",409);
    }
    try {
      metrics.classA++;
      const up = await r2.createMultipartUpload(key(next), {
        httpMetadata: { contentType: types[format] },
      });
      const changed = await sql(
        "UPDATE songs SET upload=? WHERE id=? AND owner=? AND EXISTS(SELECT 1 FROM artists WHERE uid=? AND deleting IS NULL)",
        up.uploadId, next, uid, uid,
      ).run();
      if (!changed.meta.changes) {
        await up.abort();
        throw new Failure("Tài khoản đang thay đổi. Không thể tải lên.", 409);
      }
    } catch (e) {
      await sql("DELETE FROM songs WHERE id=?", next).run();
      await reclaim(db,[key(next)]);
      throw e;
    }
    return json({ id: next, uploadId: (await sql("SELECT upload FROM songs WHERE id=?",next).first("upload")) });
  }
  if (op === "upload" && id) {
    ensure(r2,noStorage,403);
    const s = await sql(
      "SELECT * FROM songs WHERE id=? AND owner=?",
      id,
      uid,
    ).first<Entry>();
    ensure(s, nf, 404);
    if (method === "DELETE" && !param) {
      await discard(s);
      return json({ ok: true });
    }
    ensure(
      s.moderation === "draft" && s.upload,
      "Bài đã phát hành hoặc chưa sẵn sàng.",
      409,
    );
    // New drafts were fully reserved. An old oversized draft cannot bypass
    // the reduced allowance. Owners can always remove files to regain space.
    if(s.bytes>MAX || s.created<now-86400000)throw new Failure(
      s.bytes>MAX?ownerMessage:"Bản nháp đã hết hạn. Hãy gửi lại tệp.",409);
    if(method==="POST" && param==="publish" && (await quota(db,uid,reserved)).used>MAX)
      throw new Failure(ownerMessage,409);
    if (param === "cover" && method === "PUT") {
      const cover = await putArt();
      const changed = await sql(
        "UPDATE songs SET cover=? WHERE id=? AND owner=? AND moderation='draft' AND cover IS ? AND EXISTS(SELECT 1 FROM artists WHERE uid=? AND deleting IS NULL)",
        cover, id, uid, s.cover, uid,
      ).run();
      if (!changed.meta.changes) {
        await removeFiles(db,r2,[artKey(cover)]);
        throw new Failure("Bài đang thay đổi. Hãy thử lại.", 409);
      }
      if (s.cover) await removeFiles(db,r2,[artKey(s.cover)]);
      return json({ ok: true });
    }
    const upload = r2.resumeMultipartUpload(key(id), s.upload);
    const count = Math.ceil(s.bytes / PART);
    if (method === "PUT") {
      const n = Number(param);
      ensure(Number.isInteger(n) && n > 0 && n <= count);
      const need = n === count ? s.bytes - (n - 1) * PART : PART;
      const data = await read(req, need);
      ensure(data.length === need, "Dữ liệu tải lên chưa đủ.");
      if (n === 1) info(data, s.format, s.bytes, s.duration);
      metrics.classA++;
      const part=await upload.uploadPart(n,data);
      await sql("INSERT OR REPLACE INTO upload_parts(track,partNumber,etag) VALUES(?,?,?)",id,n,part.etag).run();
      return json(part);
    }
    if (method === "POST" && param === "publish") {
      const { parts } = await body(req);
      ensure(
        Array.isArray(parts) &&
          parts.length === count &&
          parts.every(
            (p, i) => p?.partNumber === i + 1 && typeof p.etag === "string",
          ),
        "Hãy tải đủ file trước khi đăng.",
      );
      // A disconnect after R2 completion must not require a second completion.
      metrics.classB++;
      let obj=await r2.head(key(id));
      if(!obj){metrics.classA++;obj=await upload.complete(parts);}
      ensure(obj.size === s.bytes, "File không đủ dữ liệu.");
      metrics.classB++;
      const header = await r2.get(key(id), {
        range: { offset: 0, length: Math.min(s.bytes, PART) },
      });
      ensure(header, nf, 404);
      const { duration, detail } = info(
        new Uint8Array(await header.arrayBuffer()),
        s.format,
        s.bytes,
        s.duration,
      );
      const r = await sql(
        "UPDATE songs SET detail=?,duration=?,submitted=?,moderation='pending',upload=NULL WHERE id=? AND owner=? AND moderation='draft' AND EXISTS(SELECT 1 FROM artists WHERE uid=? AND deleting IS NULL)",
        detail,
        duration,
        Date.now(),
        id,
        uid,
        uid,
      ).run();
      if (!r.meta.changes) {
        await r2.delete(key(id));
        throw new Failure("Không thể gửi bài để duyệt.", 409);
      }
      await sql("DELETE FROM upload_parts WHERE track=?",id).run();
      return json({ id, status: "pending" });
    }
  }
  throw new Failure(nf, 404);
}
export async function api(req: Request, bindings: Bindings) {
  const metrics={api:1,listens:Number(new URL(req.url).pathname.startsWith("/api/listen/")),classA:0,classB:0};
  try {
    await ensureAppData(bindings.DB);
    const response=await handle(req,bindings,metrics);
    if(response.ok && /^\/api\/(moderation|account|avatar|block|upload)(\/|$)/.test(new URL(req.url).pathname)
        && !["GET","HEAD"].includes(req.method)) invalidateAssets();
    if(response.ok && req.method==="POST"){
      const [, ,op,,step]=new URL(req.url).pathname.split("/");
      const event=op==="upload" && step==="publish"?"pending":
        ["report","report-artist","copyright"].includes(op)?op:null;
      if(event) await notify(bindings.AURA_MODERATION_WEBHOOK,event);
    }
    return response;
  } catch (err) {
    if(err instanceof Limited){
      const res=json({error:err.message},429);
      res.headers.set("Retry-After",String(err.seconds));
      return res;
    }
    if (err instanceof Failure) return json({ error: err.message }, err.status);
    console.error(
      "API error",
      req.method,
      new URL(req.url).pathname,
      err instanceof Error ? err.name : "Unknown",
    );
    return json(
      { error: "Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại." },
      500,
    );
  } finally {
    if(metrics.api)await countApi(bindings.DB,metrics);
  }
}
