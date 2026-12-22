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
    const song=await (await cache.match(path))?.json().catch(()=>null);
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
export async function storeTrack(song,signal){
  signal?.throwIfAborted();
  if(!/^[a-f0-9-]{36}$/.test(song.id)||song.source!==key(song.id)||!song.published)
    throw Error("Bài chưa hỗ trợ tải về.");
  const cache=await caches.open(cacheName);
  if(await cache.match(entry(song.id)) && await cache.match(song.source,{ignoreVary:true}))return (await cache.match(entry(song.id))).json();
  const res=await fetch(song.source,{cache:"no-store",signal});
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
  let cover="/pwa/aura-512.png",coverBytes=0;
  try{
    await cache.put(song.source,new Response(checked,{headers:{
      "Content-Type":mime, "Content-Length":String(bytes),"Accept-Ranges":"bytes"
    }}));
    if(song.cover?.startsWith("/api/art/")){
      const image=await fetch(song.cover,{signal}).catch(()=>null);
      if(image?.status===200 && image.headers.get("content-type")==="image/webp"){
        coverBytes=Number(image.headers.get("content-length"))||0;
        await cache.put(song.cover,image);cover=song.cover;
      }
    }
    signal?.throwIfAborted();
    const {id,title,name,handle,genre,format,detail,source,duration,published,lossless_verified}=song;
    const item={id,title,name,handle,genre,album:song.album||null,format,detail,source,duration,published,
      lossless_verified,cover,bytes,coverBytes,avatar:null};
    await cache.put(entry(id),Response.json(item));
    return item;
  } catch(e){await erase(cache,song.id,cover);throw e}
}

// Preserve existing installations' sample cache. A track is visible only when both files exist.
const samples = "aura-originals-1";
const sampleKey=id=>"/__aura/sample/"+id;
export async function savedSamples(manifest){
  const cache=await caches.open(samples);
  const keys=new Set((await cache.keys()).map(r=>new URL(r.url).pathname));
  return Promise.all(manifest.filter(s=>keys.has(s.source)&&keys.has(s.cover)).map(async s=>{
    const bytes=await (await cache.match(sampleKey(s.id)))?.json();
    if(bytes)return {...s,...bytes};
    const size=async src=>Number((await cache.match(src,{ignoreVary:true}))?.headers.get("content-length"))||0;
    return {...s,bytes:await size(s.source),coverBytes:await size(s.cover)};
  }));
}
export async function eraseSample(song){
  const cache=await caches.open(samples);
  await Promise.all([song.source,song.cover,sampleKey(song.id)].map(path=>cache.delete(path,{ignoreVary:true})));
}
export async function storeSample(song,signal){
  signal?.throwIfAborted();
  const cache=await caches.open(samples);
  const previous=await cache.match(sampleKey(song.id));
  if(previous && await cache.match(song.source,{ignoreVary:true}) && await cache.match(song.cover,{ignoreVary:true}))
    return {...song,...await previous.json()};
  async function store(src,isAudio){
    const hit=await cache.match(src,{ignoreVary:true});
    if(hit)return Number(hit.headers.get("content-length"))||0;
    const res=await fetch(src,{cache:"no-store",signal});
    const mime=res.headers.get("content-type")||"";
    if(!res.body || res.status!==200 || res.redirected ||
      !(isAudio?/^(audio\/|application\/(octet-stream|x-flac))/i:/^image\/webp/i).test(mime))
      throw Error("media");
    let received=0;
    const expected=res.headers.has("content-encoding")?0:Number(res.headers.get("content-length"));
    const checked=res.body.pipeThrough(new TransformStream({
      transform(chunk,ctl){received+=chunk.byteLength;ctl.enqueue(chunk)},
      flush(){if(!received || expected && received!==expected)throw Error("Incomplete media")}
    }));
    await cache.put(src,new Response(checked,{headers:res.headers}));
    return received;
  }
  try{
    const coverBytes=await store(song.cover,false);
    const bytes=await store(song.source,true);
    signal?.throwIfAborted();
    await cache.put(sampleKey(song.id),Response.json({bytes,coverBytes}));
    return {...song,bytes,coverBytes};
  }catch(error){
    await eraseSample(song);
    throw error;
  }
}
