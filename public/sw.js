// Only public offline UI and the explicitly downloaded AURA sample collection.
// Do not intercept API, sign-in, artist uploads or pages with account data.
const SHELL = "aura-shell-2";
const MUSIC = "aura-originals-1";
const ASSETS = ["/pwa/offline.html","/pwa/offline.css","/pwa/offline.js","/pwa/media.js",
  "/pwa/playlist.json","/pwa/icon-180.png","/pwa/icon-192.png","/pwa/icon-512.png",
  "/pwa/maskable-512.png","/manifest.webmanifest","/favicon.svg"];
const sample = /^\/music\/(?:t[027]\.flac|t[134568]\.mp3|cover-[0-8]\.webp)$/;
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
// previously cached partial response. The largest sample is under 2.3 MB.
async function sliceAudio(response, value) {
  const data=await response.blob(), size=data.size;
  const match=/^bytes=(\d*)-(\d*)$/i.exec(value.trim());
  const invalid=()=>new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
  if (!match || !(match[1]||match[2])) return invalid();
  const start=match[1]? Number(match[1]) : Math.max(0,size-Number(match[2]));
  const end=match[1] && match[2]? Math.min(size-1,Number(match[2])) : size-1;
  if (!Number.isSafeInteger(start) || start>end || start>=size) return invalid();
  return new Response(data.slice(start,end+1),{status:206,headers:{
    "Content-Type":data.type || "application/octet-stream",
    "Accept-Ranges":"bytes",
    "Content-Range":"bytes "+start+"-"+end+"/"+size,
    "Content-Length":String(end-start+1)
  }});
}

async function getAsset(request, cacheName) {
  const cached=await caches.match(request.url,{cacheName,ignoreVary:true}).catch(()=>null);
  if (!cached || cached.status!==200) return fetch(request);
  const range=request.headers.get("range");
  return range ? sliceAudio(cached,range) : cached;
}
self.addEventListener("fetch",event => {
  const request=event.request;
  if (request.method!=="GET") return;
  const url=new URL(request.url);
  if (url.origin!==self.location.origin || url.search) return;
  if (url.pathname==="/" && request.mode==="navigate") {
    event.respondWith(fetch(request).catch(async () =>
      (await caches.match("/pwa/offline.html",{cacheName:SHELL})) || Response.error()));
  } else if (sample.test(url.pathname)) {
    event.respondWith(getAsset(request,MUSIC));
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(getAsset(request,SHELL));
  }
});
