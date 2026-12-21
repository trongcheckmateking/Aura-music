// Cache only explicit downloads, static assets and the public offline player.
const SHELL = "aura-shell-10";
const MUSIC = "aura-originals-1";
const ASSETS = ["/pwa/offline.html","/pwa/offline.css","/pwa/offline.js","/pwa/media.js",
  "/pwa/collection.js","/pwa/playlist.json","/pwa/aura-180.png","/pwa/aura-192.png","/pwa/aura-512.png",
  "/fonts/aura-inter-400.woff","/fonts/aura-inter-700.woff","/fonts/roboto-400.woff","/fonts/roboto-700.woff",
  "/pwa/aura-maskable-512.png","/manifest.webmanifest","/pwa/mark.svg","/favicon.svg"];
const sample = /^\/music\/(?:t\d+\.(?:flac|mp3|wav)|cover-\d+\.webp)$/;
const shared = /^\/api\/(?:listen|art)\/[a-f0-9-]{36}$/;
self.addEventListener("install",event => {
  event.waitUntil((async () => {
    const shell=await caches.open(SHELL);
    await shell.addAll(ASSETS.map(src=>new Request(src,{cache:"reload"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("aura-shell-") && key!==SHELL) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

// Safari probes with a two-byte range. Never respond to a seek with a
// previously cached partial response. Stop reading as soon as the range ends.
async function sliceAudio(response, value) {
  const size=Number(response.headers.get("content-length"));
  if(!response.body||!Number.isSafeInteger(size)||size<1)return null;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(value.trim());
  const invalid=()=>new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
  if (!match || !(match[1]||match[2])) return invalid();
  const start=match[1]? Number(match[1]) : Math.max(0,size-Number(match[2]));
  const end=match[1] && match[2]? Math.min(size-1,Number(match[2])) : size-1;
  if (!Number.isSafeInteger(start) || start>end || start>=size) return invalid();
  const reader=response.body.getReader();
  let offset=0;
  const stream=new ReadableStream({
    async pull(controller){
      while(offset<=end){
        const {value,done}=await reader.read();
        if(done){controller.error(Error("Bản tải bị thiếu dữ liệu"));return}
        const base=offset;
        offset+=value.byteLength;
        if(offset<=start)continue;
        controller.enqueue(value.subarray(Math.max(0,start-base),Math.min(value.length,end+1-base)));
        if(offset>end){controller.close();await reader.cancel()}
        return;
      }
    },
    cancel(reason){return reader.cancel(reason)}
  });
  return new Response(stream,{status:206,headers:{
    "Content-Type":response.headers.get("content-type") || "application/octet-stream",
    "Accept-Ranges":"bytes",
    "Content-Range":"bytes "+start+"-"+end+"/"+size,
    "Content-Length":String(end-start+1)
  }});
}

async function getAsset(request, cacheName) {
  const cached=await caches.match(request.url,{cacheName,ignoreVary:true}).catch(()=>null);
  if (!cached || cached.status!==200) return fetch(request);
  const range=request.headers.get("range");
  return range ? (await sliceAudio(cached,range)) ?? fetch(request) : cached;
}
self.addEventListener("fetch",event => {
  const request=event.request;
  if (request.method!=="GET") return;
  const url=new URL(request.url);
  if (url.origin!==self.location.origin || url.search) return;
  if (/^\/(?:(?:thu-vien|tat-ca|ca-nhan|cai-dat)|(?:bai|nghe-si|tim)\/[^/]+)?$/.test(url.pathname) && request.mode==="navigate") {
    event.respondWith(fetch(request).catch(async () =>
      (await caches.match("/pwa/offline.html",{cacheName:SHELL})) || Response.error()));
  } else if (shared.test(url.pathname)) {
    event.respondWith(getAsset(request,"aura-downloads-1"));
  } else if (sample.test(url.pathname)) {
    event.respondWith(getAsset(request,MUSIC));
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(getAsset(request,SHELL));
  }
});
