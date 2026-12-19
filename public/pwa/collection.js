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
  const bytes=Number(res.headers.get("content-length"));
  if(res.status!==200||res.redirected||!res.body||!res.headers.get("content-type")?.startsWith("audio/")||
    !Number.isSafeInteger(bytes)||bytes<=0||bytes!==song.bytes)throw Error("Không tải được bản gốc.");
  let cover="/pwa/icon-512.png",coverBytes=0;
  try{
    await cache.put(song.source,res);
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
