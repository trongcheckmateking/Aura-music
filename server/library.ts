import {ensure,Failure} from "./audio";
import {isAllowedWrite} from "./request-policy";
import {originals} from "../lib/music";

const bundled=new Map(originals.map(song=>[song.id,song]));

export async function digest(value:string) {
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,"0")).join("");
}
export async function sessionKeys(req:Request,db:D1Database,session:string){
  ensure(/^[a-f0-9-]{36}$/i.test(session),"Mã phiên không hợp lệ.");
  const salt=await db.prepare("SELECT salt FROM app_secret WHERE id=1").first<string>("salt");
  const ip=req.headers.get("CF-Connecting-IP");
  return Promise.all([digest(salt+":session:"+session),digest(salt+":ip:"+(ip||session))]);
}

export async function library(req:Request,db:D1Database,uid:string,songSQL:string,
  body:(r:Request)=>Promise<any>,clean:(v:unknown,n:number,min:number)=>string,personal=false) {
  const [, ,op,id="",param=""]=new URL(req.url).pathname.split("/");
  const method=req.method,get=method==="GET",now=Date.now();
  const sql=(q:string,...a:(number|string)[])=>a.length?db.prepare(q).bind(...a):db.prepare(q);
  const visible=" AND NOT EXISTS(SELECT 1 FROM blocked_artists b WHERE b.listener=? AND b.artist=s.owner) ";
  const missing="Không tìm thấy nội dung này.";
  const ok={ok:true};
  if(op==="trending" && get){
    return (await sql(songSQL+visible+` AND s.id IN (SELECT track FROM daily_plays WHERE day>=date('now','+7 hours','-6 days'))
      ORDER BY (SELECT SUM(plays) FROM daily_plays WHERE track=s.id AND day>=date('now','+7 hours','-6 days')) DESC,s.id LIMIT 10`,uid).all()).results;
  }
  if(!get) ensure(isAllowedWrite(req),"Yêu cầu bị từ chối.",403);
  if(op==="plays" && method==="POST" && id){
    const data=await body(req);
    ensure(await sql(songSQL+visible+" AND s.id=? AND s.duration>=30",uid,id).first(),missing,404);
    const [session,network]=await sessionKeys(req,db,data.session);
    if(param==="start"){
      await db.batch([
        sql("DELETE FROM play_sessions WHERE started<?",now-1800000),
        sql("INSERT OR IGNORE INTO play_sessions(track,session_hash,network_hash,started) VALUES(?,?,?,?)",id,session,network,now)
      ]);
      return ok;
    }
    ensure(param==="count" && Number.isFinite(data.seconds) && data.seconds>=30,"Chưa đủ 30 giây.");
    const counted=await sql(`UPDATE play_sessions SET counted=? WHERE track=? AND session_hash=? AND network_hash=?
      AND counted IS NULL AND started<=? AND started>=?`,now,id,session,network,now-30000,now-1800000).run();
    return {counted:!!counted.meta.changes};
  }
  ensure(uid,"Hãy đăng nhập.",401);
  ensure(await sql("SELECT 1 FROM artists WHERE uid=? AND deleting IS NULL AND suspended IS NULL",uid).first(),"Cần hồ sơ đang hoạt động.",403);
  if(op==="stats" && get){
    const tracks=(await sql(`SELECT s.id,s.title,coalesce(sum(d.plays),0) plays FROM songs s LEFT JOIN daily_plays d ON s.id=d.track
      WHERE s.owner=? GROUP BY s.id ORDER BY plays DESC`,uid).all()).results;
    const days=(await sql(`SELECT d.day,sum(d.plays) plays FROM daily_plays d JOIN songs s ON s.id=d.track
      WHERE s.owner=? GROUP BY d.day ORDER BY d.day DESC LIMIT 90`,uid).all()).results;
    return {tracks,days};
  }
  if(op==="follows"){
    if(get)return (await sql(`SELECT a.handle,a.name FROM follows f JOIN artists a ON a.uid=f.artist
      WHERE f.fan=? AND a.suspended IS NULL AND a.deleting IS NULL AND NOT EXISTS
      (SELECT 1 FROM blocked_artists b WHERE b.listener=f.fan AND b.artist=f.artist) ORDER BY a.name`,uid).all()).results;
    if(method==="DELETE"){
      await sql("DELETE FROM follows WHERE fan=? AND artist=(SELECT uid FROM artists WHERE handle=?)",uid,id).run();
      return ok;
    }
    ensure(method==="PUT",missing,404);
    const followed=await sql(`INSERT OR IGNORE INTO follows(fan,artist)
      SELECT ?,a.uid FROM artists a WHERE a.handle=? AND a.uid<>? AND a.deleting IS NULL AND a.suspended IS NULL
      AND NOT EXISTS(SELECT 1 FROM blocked_artists b WHERE b.listener=? AND b.artist=a.uid)
      AND (SELECT count(*) FROM follows WHERE fan=?)<500`,uid,id,uid,uid,uid).run();
    ensure(followed.meta.changes,"Không thể theo dõi hoặc đã đạt 500 nghệ sĩ.",409);
    return ok;
  }
  ensure(op==="playlists",missing,404);
  if(!id){
    if(get)return (await sql("SELECT id,name,revision FROM playlists WHERE owner=? ORDER BY created DESC",uid).all()).results;
    ensure(method==="POST",missing,404);
    const data=await body(req);
    const name=clean(data.name,60,1);
    const next=crypto.randomUUID();
    const tracks:unknown=personal && data.tracks===undefined?[]:data.tracks;
    if(personal){
      ensure(Array.isArray(tracks) && tracks.length<=bundled.size &&
        tracks.every(track=>bundled.has(track)) && new Set(tracks).size===tracks.length,
        "Chỉ thêm các bài có sẵn trong AURA, mỗi bài một lần.");
      const added=await sql(`INSERT INTO playlists(id,owner,name,created,bundled_tracks)
        SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM playlists WHERE owner=?)<30`,
        next,uid,name,now,JSON.stringify(tracks),uid).run();
      ensure(added.meta.changes,"Tối đa 30 danh sách.",409);
      return {id:next,name};
    }
    if(tracks!==undefined){
      ensure(Array.isArray(tracks) && tracks.length>=1 && tracks.length<=100 &&
        tracks.every(id=>typeof id==="string" && /^[a-zA-Z0-9_-]{1,64}$/.test(id)) &&
        new Set(tracks).size===tracks.length,"Cần từ 1 đến 100 bài khác nhau.");
      const ids=JSON.stringify(tracks);
      // Check visibility again at commit time. Neither insert may survive a failed import.
      const [added]=await db.batch([
        sql(`INSERT INTO playlists(id,owner,name,created) SELECT ?,?,?,?
          WHERE (SELECT count(*) FROM playlists WHERE owner=?)<30
          AND (SELECT count(*) FROM (`+songSQL+visible+` AND s.id IN (SELECT value FROM json_each(?))))=?`,
          next,uid,name,now,uid,uid,ids,tracks.length),
        sql(`INSERT INTO playlist_items(playlist,track,position)
          SELECT ?,value,key FROM json_each(?) WHERE EXISTS(SELECT 1 FROM playlists WHERE id=? AND owner=?)`,next,ids,next,uid)
      ]);
      ensure(added.meta.changes,"Có bài không còn khả dụng hoặc đã đủ 30 danh sách.",409);
    }else{
      const added=await sql(`INSERT INTO playlists(id,owner,name,created) SELECT ?,?,?,?
        WHERE (SELECT count(*) FROM playlists WHERE owner=?)<30`,next,uid,name,now,uid).run();
      ensure(added.meta.changes,"Tối đa 30 danh sách.",409);
    }
    return {id:next,name};
  }
  const row=await sql("SELECT id,name,revision,bundled_tracks FROM playlists WHERE id=? AND owner=?",id,uid)
    .first<{id:string,name:string,revision:number,bundled_tracks:string|null}>();
  ensure(row,missing,404);
  const {bundled_tracks,...list}=row;
  if(bundled_tracks!==null){
    const ids:string[]=JSON.parse(bundled_tracks);
    if(get)return {...list,songs:ids.map(track=>bundled.get(track)).filter(Boolean)};
    const update=async(order:string[])=>{
      const changed=await sql("UPDATE playlists SET bundled_tracks=?,revision=revision+1 WHERE id=? AND owner=? AND revision=?",
        JSON.stringify(order),id,uid,list.revision).run();
      ensure(changed.meta.changes,"Danh sách đã thay đổi. Hãy tải lại.",409);
      return ok;
    };
    if(method==="PUT" && param){
      ensure(bundled.has(param) && !ids.includes(param),"Bài không khả dụng hoặc đã thêm.",409);
      return update([...ids,param]);
    }
    if(method==="DELETE" && param)return update(ids.filter(track=>track!==param));
    if(method==="PATCH"){
      const data=await body(req);
      if(data.order!==undefined){
        const order=data.order;
        ensure(Array.isArray(order) && order.length===ids.length &&
          new Set(order).size===ids.length && order.every(track=>ids.includes(track)),"Thứ tự không hợp lệ.");
        ensure(data.revision===list.revision,"Danh sách đã thay đổi. Hãy tải lại.",409);
        return update(order);
      }
      await sql("UPDATE playlists SET name=? WHERE id=? AND owner=?",clean(data.name,60,1),id,uid).run();
      return ok;
    }
  }
  if(get){
    const songs=(await sql(songSQL+visible+` AND s.id IN (SELECT track FROM playlist_items WHERE playlist=?)
      ORDER BY (SELECT position FROM playlist_items WHERE playlist=? AND track=s.id),s.id`,uid,id,id).all()).results;
    return {...list,songs};
  }
  if(method==="DELETE"){
    if(param) await sql("DELETE FROM playlist_items WHERE playlist=? AND track=?",id,param).run();
    else await sql("DELETE FROM playlists WHERE id=? AND owner=?",id,uid).run();
    return ok;
  }
  if(method==="PUT" && param){
    const add=await sql(`INSERT OR IGNORE INTO playlist_items(playlist,track,position)
      SELECT ?,?,coalesce((SELECT max(position)+1 FROM playlist_items WHERE playlist=?),0)
      WHERE EXISTS(`+songSQL+visible+` AND s.id=?) AND (SELECT count(*) FROM playlist_items WHERE playlist=?)<100`,id,param,id,uid,param,id).run();
    ensure(add.meta.changes,"Bài không khả dụng, đã thêm hoặc đã đủ 100 bài.",409);
    return ok;
  }
  if(method==="PATCH"){
    const data=await body(req);
    if(!data.order){
      await sql("UPDATE playlists SET name=? WHERE id=? AND owner=?",clean(data.name,60,1),id,uid).run();
      return ok;
    }
    const order=data.order;
    ensure(Array.isArray(order) && order.length<=100 && order.every(x=>typeof x==="string") &&
      new Set(order).size===order.length && Number.isSafeInteger(data.revision),"Thứ tự không hợp lệ.");
    const items=JSON.stringify(order);
    // Assign only the visible tracks. Hidden tracks stay last until reinstated.
    const [updated]=await db.batch([
      sql(`UPDATE playlists SET revision=revision+1 WHERE id=? AND owner=? AND revision=? AND
          (SELECT count(*) FROM playlist_items WHERE playlist=? AND track IN (SELECT value FROM json_each(?)))=?`,
          id,uid,data.revision,id,items,order.length),
      sql(`UPDATE playlist_items SET position=coalesce((SELECT key FROM json_each(?) WHERE value=track),100)
        WHERE playlist=? AND changes()=1`,items,id)
    ]);
    ensure(updated.meta.changes,"Danh sách đã thay đổi. Hãy tải lại.",409);
    return ok;
  }
  throw new Failure(missing,404);
}
