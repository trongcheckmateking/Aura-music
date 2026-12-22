import {strict as assert} from "node:assert";
import {test} from "node:test";
import "./brand.mjs";
import "./albums.mjs";
import {readFileSync, existsSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {originals} from "../lib/music.ts";
import {connectMedia} from "../public/pwa/media.js";
const read=file=>readFileSync("public/"+file,"utf8");

test("installable icons and the download list agree with the music catalog",()=>{
  const manifest=JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.start_url,"/");
  assert.equal(manifest.scope,"/");
  assert.equal(manifest.display,"standalone");
  assert.deepEqual(manifest.icons.filter(i=>i.purpose==="any").map(i=>i.sizes),["192x192","512x512"]);
  for (const icon of manifest.icons) {
    const png=readFileSync("public"+icon.src);
    assert.equal(png.readUInt32BE(16)+"x"+png.readUInt32BE(20),icon.sizes);
  }
  assert.deepEqual(JSON.parse(read("pwa/playlist.json")), originals.map(({id,title,name,source,cover,duration,format})=>
    ({id,title,name,source,cover,duration,format})));
});

function simulator(){
  const events={},requests=[];
  const origin="https://aura.example";
  const caches={
    open:async()=>({addAll:async urls=>{
      for(const url of urls) assert.ok(existsSync("public"+new URL(url.url).pathname));
    }}),
    match:async url=>{
      requests.push(url);
      if(url==="/pwa/offline.html") return new Response(read("pwa/offline.html"));
      if(url.endsWith(".flac")) return new Response("0123456789",{headers:{"Content-Type":"audio/flac","Content-Length":"10"}});
      return null;
    }
  };
  runInNewContext(read("sw.js"),{
    self:{location:{origin},addEventListener:(type,fn)=>events[type]=fn,skipWaiting:()=>{}},
    caches,fetch:async()=>{throw Error("offline");},Response,URL,ReadableStream,
    Request:class extends Request {constructor(path,options){super(new URL(path,origin),options);}}
  });
  const request=(url,mode="cors",method="GET",range="")=>{
    let result;
    const headers=new Headers(range?{Range:range}:{});
    events.fetch({request:{url:new URL(url,origin).href,mode,method,headers},respondWith:res=>result=res});
    return result;
  };
  return {events,requests,request};
}

test("offline navigation uses a public shell, never accounts, uploads or sign-in",async()=>{
  const {request,events}=simulator();
  let ready;
  events.install({waitUntil:promise=>ready=promise});
  await ready;
  const fallback=await request("/","navigate");
  assert.match(await fallback.text(),/AURA Music · Ngoại tuyến/);
  for(const url of ["/?join=1","/api/me","/api/stream/id","/signin-with-chatgpt","/tai-khoan","/kiem-duyet",
    "/music/t0.flac?private","/music/user.mp3","https://other.example/music/t0.flac"]) {
    assert.equal(request(url,"navigate"),undefined);
  }
  assert.equal(request("/music/t0.flac","cors","POST"),undefined);
});

test("cached playback supports Safari probe, offset, suffix, bounds and invalid ranges",async()=>{
  const {request}=simulator();
  const source=originals[0].source;
  assert.equal(await (await request(source)).text(),"0123456789");
  for(const [range,status,bytes,header] of [
    ["0-1",206,"01","0-1"],["4-",206,"456789","4-9"],["-3",206,"789","7-9"],
    ["5-888",206,"56789","5-9"],["10-",416,"","*"],["7-3",416,"","*"],
    ["-0",416,"","*"],["1-2,5-6",416,"","*"]]){
    const res=await request(source,"cors","GET","bytes="+range);
    assert.equal(res.status,status);
    assert.equal(res.headers.get("Content-Range"),"bytes "+header+"/10");
    if(status===206)assert.equal(res.headers.get("Content-Type"),"audio/flac");
    assert.equal(await res.text(),bytes);
  }
});

test("OS controls drive the active player, survive visibility changes, release on stop",()=>{
  globalThis.window=new EventTarget();
  globalThis.document=new EventTarget();
  globalThis.location={origin:"https://aura.example"};
  globalThis.MediaMetadata=class {constructor(meta){Object.assign(this,meta);}};
  const audio=Object.assign(new EventTarget(),{
    paused:true,currentTime:2,duration:38,playbackRate:1,
    getAttribute:()=>"/music/t0.flac",
    pause(){this.paused=true;this.dispatchEvent(new Event("pause"));},
  });
  const handlers={};
  const device={audioSession:{type:"auto"},mediaSession:{
    setActionHandler(k,v){if(k==="seekbackward")throw Error("unsupported");handlers[k]=v;},
    setPositionState(value){this.position=value;}
  }};
  let i=0;
  const play=()=>{audio.paused=false;audio.dispatchEvent(new Event("play"));};
  const api=connectMedia(audio,{play,track:()=>originals[i],next:()=>{i++;api.sync();},
    previous:()=>{i--;api.sync();},wake:()=>{}},device);
  assert.deepEqual(handlers,{});
  play();
  const session=device.mediaSession;
  assert.equal(device.audioSession.type,"playback");
  assert.equal(session.metadata.title,originals[0].title);
  assert.equal(session.metadata.artwork[0].src,location.origin+originals[0].cover);
  document.hidden=true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(audio.paused,false);
  handlers.nexttrack();assert.equal(session.metadata.artist,originals[1].name);
  handlers.previoustrack();assert.equal(session.metadata.title,originals[0].title);
  handlers.seekto({seekTime:35});assert.equal(session.position.position,35);
  handlers.seekforward({seekOffset:10});assert.equal(audio.currentTime,38);
  handlers.seekto({seekTime:-9});assert.equal(audio.currentTime,0);
  handlers.pause();assert.equal(session.playbackState,"paused");
  handlers.play();assert.equal(session.playbackState,"playing");
  handlers.stop();assert.equal(session.playbackState,"none");assert.equal(session.metadata,null);
  play();api.disconnect();
  assert.ok(Object.values(handlers).every(fn=>fn===null));
});

test("Range streams only required chunks of a real song, then cancels the reader",async()=>{
  const handlers={},origin="https://aura.test";
  let n=0,cancelled=false;
  const res=new Response(new ReadableStream({
    pull(c){c.enqueue(new Uint8Array(4096).fill(++n))},cancel(){cancelled=true}
  }),{headers:{"Content-Type":"audio/flac","Content-Length":String(300*1024*1024)}});
  res.blob=res.arrayBuffer=()=>{throw Error("Must stream")};
  runInNewContext(read("sw.js"),{
    self:{location:{origin},addEventListener:(type,fn)=>handlers[type]=fn},
    caches:{match:async()=>res}, Response,URL,ReadableStream
  });
  let result;
  handlers.fetch({request:new Request(origin+"/api/listen/"+crypto.randomUUID(),{headers:{range:"bytes=4095-4097"}}),respondWith:r=>result=r});
  assert.equal((await result).status,206);
  assert.deepEqual([...new Uint8Array(await (await result).arrayBuffer())],[1,2,2]);
  assert.ok(cancelled && n<5);
});

test("Offline originals appear once, survive temporary failures and are pruned on 404",async t=>{
  const {downloaded,storeTrack,removeTrack}=await import("../public/pwa/collection.js");
  const map=new Map(),id=crypto.randomUUID();
  const song={id,title:"Thử",name:"Test",album:"Bình minh",bytes:3,published:1,source:"/api/listen/"+id};
  const old=globalThis.caches;
  globalThis.caches={open:async()=>({
    keys:async()=>Array.from(map.keys(),k=>({url:"https://test.local"+k})),
    put:async(k,r)=>{
      const data=await r.arrayBuffer();
      map.set(k,new Response(data,{headers:r.headers}));
    },match:async k=>map.get(k)?.clone(),delete:async k=>map.delete(k)})};
  t.after(()=>{globalThis.caches=old});
  let status=503,payload="abc";
  t.mock.method(globalThis,"fetch",async(url,options)=>options.method==="HEAD"?new Response(null,{status}):
    new Response(payload,{headers:{"Content-Type":"audio/flac"}}));
  await storeTrack(song);await storeTrack(song);
  assert.equal((await downloaded(true)).length,1);
  assert.equal((await downloaded())[0].bytes,3);
  assert.equal((await downloaded())[0].album,"Bình minh");
  assert.equal(map.get(song.source).headers.get("Content-Length"),"3");
  status=404;
  assert.deepEqual(await downloaded(true),[]);
  assert.equal(map.size,0);
  await storeTrack(song);await removeTrack(song);assert.equal(map.size,0);
  payload="ab";
  await assert.rejects(storeTrack(song));
  assert.equal(map.size,0);
});
