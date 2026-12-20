import {ACCOUNT_BYTES, STOP_BYTES, type Dashboard, type Quota} from "../lib/capacity";
import {ensure,Failure} from "./audio";
import {cloudCounts,localCounts} from "./usage";

export const pauseMessage="Kho nhạc đang tạm ngưng nhận thêm tệp. Bạn vẫn có thể nghe nhạc.";
export const ownerMessage="Mỗi tài khoản có tối đa 300 MB nhạc gốc, bao gồm cả bản nháp. Hãy xóa bớt trước khi đăng thêm.";
export function reservedBytes(value?:string){
  if(!value?.trim())return 0;
  const bytes=Number(value);
  return Number.isSafeInteger(bytes)&&bytes>=0?bytes:STOP_BYTES;
}
type State={used:number;paused:number};
export async function quota(db:D1Database,owner:string,reserved:number):Promise<Quota>{
  const row=await db.prepare(`SELECT used+external_bytes AS total,paused,
    (SELECT COALESCE(sum(bytes),0) FROM songs WHERE owner=?1) AS own,
    (SELECT count(*) FROM songs WHERE owner=?1 AND moderation='draft') AS drafts
    FROM storage_state WHERE id=1`).bind(owner).first<{total:number;paused:number;own:number;drafts:number}>();
  ensure(row,"Chưa xác định được dung lượng.",503);
  return {used:row.own,remaining:Math.max(0,ACCOUNT_BYTES-row.own),drafts:row.drafts,
    paused:!!row.paused||row.total+reserved>=STOP_BYTES};
}
// The SELECT and the reservation's AFTER INSERT trigger run in the same D1
// statement. Two isolates cannot both claim the same free space.
export async function reserveAsset(db:D1Database,key:string,size:number,reserved:number){
  const result=await db.prepare(`INSERT OR IGNORE INTO storage_objects(object_key,bytes)
    SELECT ?,? FROM storage_state WHERE id=1 AND used+external_bytes+?<=?`)
    .bind(key,size,size,STOP_BYTES-reserved).run();
  if(!result.meta.changes){
    const exists=await db.prepare("SELECT 1 FROM storage_objects WHERE object_key=?").bind(key).first();
    throw new Failure(exists?"Tệp đã tồn tại hoặc đang tải lên.":pauseMessage,409);
  }
}

export async function reclaim(db:D1Database,keys:string[]){
  // D1 limits the number of parameters in a statement.
  const queries=[];
  for(let i=0;i<keys.length;i+=80){
    const group=keys.slice(i,i+80);
    queries.push(db.prepare("DELETE FROM storage_objects WHERE object_key IN ("+group.map(()=>"?").join(",")+")").bind(...group));
  }
  if(queries.length)await db.batch(queries);
}
export async function removeFiles(db:D1Database,r2:R2Bucket,keys:string[]){
  if(!keys.length)return;
  await r2.delete(keys);
  await reclaim(db,keys);
}
export async function dashboard(env:Cloudflare.Env,now:number,intake:boolean):Promise<Dashboard>{
  const db=env.DB;
  const [data,counts,analytics]=await Promise.all([
    db.prepare(`SELECT used,paused,external_bytes AS external,physical,files,scanned,
      (SELECT count(*) FROM songs WHERE moderation!='draft') AS tracks,
      (SELECT count(*) FROM songs WHERE moderation='draft') AS draftCount,
      (SELECT COALESCE(sum(bytes),0) FROM songs WHERE moderation='draft') AS drafts,
      (SELECT COALESCE(sum(bytes),0) FROM songs WHERE moderation!='draft') AS originals,
      (SELECT COALESCE(sum(bytes),0) FROM storage_objects WHERE object_key LIKE 'art/%') AS art,
      (SELECT COALESCE(sum(bytes),0) FROM storage_objects WHERE object_key LIKE 'opus/%') AS opus,
      (SELECT count(*) FROM storage_objects WHERE estimated=1) AS estimated
      FROM storage_state WHERE id=1`).first<State & Omit<Dashboard["storage"],"paused"|"reserved"|"unlinked">>(),
    localCounts(db,now),cloudCounts(env,now)
  ]);
  ensure(data,"Không có thông tin kho nhạc.",503);
  const storage={...data,paused:!!data.paused,reserved:reservedBytes(env.AURA_RESERVED_BYTES),
    unlinked:Math.max(0,data.used-data.originals-data.drafts-data.art-data.opus)};
  return {intake,at:now,storage,...counts,...analytics};
}

// Explicit inventory of completed objects. D1 holds the full size of partial
// uploads separately, so never replace its reservations with the R2 snapshot.
export async function inventory(db:D1Database,r2:R2Bucket,now:number,metrics:{classA:number}){
  let cursor:string|undefined,physical=0,files=0,extra=0;
  // Bound list calls and D1 queries per request. A partial snapshot is never published.
  for(let page=0;page<18;page++){
    metrics.classA++;
    const list=await r2.list({limit:1000,cursor});
    const rows=(await db.prepare(`SELECT object_key,bytes FROM storage_objects
      WHERE object_key IN (SELECT value FROM json_each(?))`)
      .bind(JSON.stringify(list.objects.map(o=>o.key))).all<{object_key:string;bytes:number}>()).results;
    const known=new Map(rows.map(row=>[row.object_key,row.bytes]));
    for(const obj of list.objects){
      files++;physical+=obj.size;
      extra+=Math.max(0,obj.size-(known.get(obj.key)??0));
    }
    if(!list.truncated){
      await db.prepare(`UPDATE storage_state SET physical=?,files=?,external_bytes=?,scanned=?
        WHERE id=1 AND (scanned IS NULL OR scanned<=?)`).bind(physical,files,extra,now,now).run();
      return;
    }
    cursor=list.cursor;
  }
  throw new Failure("Kho có quá nhiều trang để kiểm kê một lần. AURA giữ số liệu cũ. Hãy kiểm tra trên Cloudflare.",409);
}
