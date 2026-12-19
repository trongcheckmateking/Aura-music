// Each UUID has an independent index entry. Only completed audio downloads are listed.
const cacheName="aura-downloads-1";
const entry=id=>"/__aura/item/"+id;
const key=id=>"/api/listen/"+id;
async function erase(cache,id,cover){
  await Promise.all([cache.delete(entry(id)),cache.delete(key(id),{ignoreVary:true}),
    cover?.startsWith("/api/art/")?cache.delete(cover,{ignoreVary:true}):null]);
}
export async function downloaded(check=false){
  const cache=await caches.open(cacheName),list=[];
  const paths=new Set((await cache.keys()).map(r=>new URL(r.url).pathname));
  for(const path of paths){
    if(!path.startsWith("/__aura/item/"))continue;
    const song=await (await cache.match(path))?.json();
    if(!song||path!==entry(song.id)||song.source!==key(song.id))continue;
    if(!paths.has(song.source)){await erase(cache,song.id,song.cover);continue}
    if(check){
      try{
        const res=await fetch(song.source,{method:"HEAD",cache:"no-store"});
        if(res.status===404){await erase(cache,song.id,song.cover);continue}
      }catch{/* Network errors do not revoke an offline copy. */}
    }
    list.push(song);
  }
  return list;
}
export async function removeTrack(song){
  await erase(await caches.open(cacheName),song.id,song.cover);
}
export async function storeTrack(song){
  if(!/^[a-f0-9-]{36}$/.test(song.id)||song.source!==key(song.id)||!song.published)
    throw Error("Bài chưa hỗ trợ tải về.");
  const cache=await caches.open(cacheName);
  if(await cache.match(entry(song.id)) && await cache.match(song.source,{ignoreVary:true}))return;
  const res=await fetch(song.source,{cache:"no-store"});
  const bytes=song.bytes, mime=res.headers.get("content-type");
  if(res.status!==200 || !res.body || res.redirected)throw Error("Bản gốc chưa sẵn sàng (HTTP "+res.status+").");
  if(!mime?.startsWith("audio/")||!Number.isSafeInteger(bytes)||bytes<=0)throw Error("Định dạng hoặc kích thước không hợp lệ.");
  // A proxy can deliver chunked audio without Content-Length. Verify actual decoded
  // bytes against D1 before publishing the cache entry, never buffer the whole file.
  let received=0;
  const checked=res.body.pipeThrough(new TransformStream({
    transform(chunk,controller){
      received+=chunk.byteLength;
      if(received>bytes)throw Error("Bản thu vượt kích thước.");
      controller.enqueue(chunk);
    },
    flush(){if(received!==bytes)throw Error("Bản tải chưa đủ dữ liệu.")}
  }));
  let cover="/pwa/icon-512.png",coverBytes=0;
  try{
    await cache.put(song.source,new Response(checked,{headers:{
      "Content-Type":mime, "Content-Length":String(bytes),"Accept-Ranges":"bytes"
    }}));
    if(song.cover?.startsWith("/api/art/")){
      const image=await fetch(song.cover).catch(()=>null);
      if(image?.status===200 && image.headers.get("content-type")==="image/webp"){
        coverBytes=Number(image.headers.get("content-length"))||0;
        await cache.put(song.cover,image);cover=song.cover;
      }
    }
    const {id,title,name,handle,genre,format,detail,source,duration,published,lossless_verified}=song;
    await cache.put(entry(id),Response.json({id,title,name,handle,genre,format,detail,source,duration,published,
      lossless_verified,cover,bytes,coverBytes,avatar:null}));
  } catch(e){await erase(cache,song.id,cover);throw e}
}
