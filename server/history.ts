import {ensure} from "./audio";
import {originals,type Song} from "../lib/music";
import {isAllowedWrite} from "./request-policy";

export async function history(r:Request,db:D1Database,uid:string,track:string,songSQL:string,body:(r:Request)=>Promise<any>){
  ensure(uid,"Hãy đăng nhập.",401);
  const sql=(s:string,...a:(number|string)[])=>db.prepare(s).bind(...a);
  ensure(await sql("SELECT 1 FROM artists WHERE uid=? AND deleting IS NULL AND suspended IS NULL",uid).first(),"Hồ sơ chưa hoạt động.",403);
  const visible=songSQL+" AND NOT EXISTS(SELECT 1 FROM blocked_artists b WHERE b.listener=? AND b.artist=s.owner) ";
  if(r.method==="GET" && !track){
    const rows=(await sql("SELECT track,seconds,saved FROM aura_history WHERE uid=? ORDER BY saved DESC,track LIMIT 30",uid)
      .all<{track:string,seconds:number,saved:number}>()).results;
    if(!rows.length)return [];
    const live=(await sql(visible+" AND s.id IN (SELECT track FROM aura_history WHERE uid=?)",uid,uid).all<Song>()).results;
    const songs=new Map([...originals,...live].map(s=>[s.id,s]));
    return rows.flatMap(row=>songs.has(row.track)?[{...row,song:songs.get(row.track)}]:[]);
  }
  ensure(isAllowedWrite(r),"Yêu cầu bị từ chối.",403);
  if(r.method==="DELETE"&&!track){
    await sql("DELETE FROM aura_history WHERE uid=?",uid).run();
    return {ok:true};
  }
  ensure(r.method==="PUT" && /^[\w-]{1,64}$/.test(track),"Không tìm thấy bài.",404);
  const {seconds}=await body(r);
  const song=originals.find(s=>s.id===track)||await sql(visible+" AND s.id=?",uid,track).first<Song>();
  ensure(song,"Bài hát không còn khả dụng.",404);
  ensure(Number.isSafeInteger(seconds)&&seconds>=0&&seconds<=Math.ceil(song.duration),"Vị trí phát không hợp lệ.");
  const saved=Date.now();
  await db.batch([
    sql(`INSERT INTO aura_history(uid,track,seconds,saved) VALUES(?,?,?,?)
       ON CONFLICT(uid,track) DO UPDATE SET seconds=excluded.seconds,saved=excluded.saved WHERE excluded.saved>=saved`,
      uid,track,seconds>=song.duration-1?0:seconds,saved),
    sql(`DELETE FROM aura_history WHERE uid=? AND track IN
       (SELECT track FROM aura_history WHERE uid=? ORDER BY saved DESC,track LIMIT -1 OFFSET 30)`,uid,uid)
  ]);
  return {saved};
}
