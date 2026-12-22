import { test } from "node:test";
import { strict as assert } from "node:assert";
import { albumCards, albumTitle, localAlbum, remaining } from "../lib/albums.ts";
import { originals } from "../lib/music.ts";
import { savedSamples, storeSample, eraseSample } from "../public/pwa/collection.js";

test("A release belongs to its artist, singles stay distinct and downloads skip completed tracks",()=>{
  const a={id:"a",handle:"an",title:"Một",published:2,album:"Hạ"};
  const b={...a,id:"b",published:1};
  const c={...a,id:"c",handle:"binh"};
  const d={...a,id:"d",album:null};
  const e={...d,id:"e"};
  assert.deepEqual(albumCards([a,b,c,d,e,d,...originals]),[a,c,d,e,originals[0]]);
  assert.equal(albumTitle(d),d.title);
  assert.deepEqual(localAlbum(a,[a,c,d,b]),[b,a]);
  assert.deepEqual(remaining([a,b,a,c,c],[b]),[a,c]);
  assert.deepEqual(remaining([a,b],[a,b,c]),[]);
});

test("Sample downloads require a complete audio/cover pair, resume without duplicates, and preserve older caches",async t=>{
  const [one,two]=originals, map=new Map(),old=globalThis.caches;
  globalThis.caches={open:async name=>{
    assert.equal(name,"aura-originals-1");
    return {
      keys:async()=>Array.from(map.keys(),k=>({url:"https://test.local"+k})),
      put:async(k,r)=>map.set(k,new Response(await r.arrayBuffer(),{headers:r.headers})),
      match:async k=>map.get(k)?.clone(),delete:async k=>map.delete(k)
    };
  }};
  t.after(()=>{globalThis.caches=old});
  let calls=0,fail=true;
  t.mock.method(globalThis,"fetch",async url=>{
    calls++;
    const image=url===one.cover||url===two.cover;
    const headers={"content-type":image?"image/webp":"audio/flac"};
    if(fail && url===two.source)headers["content-length"]="42";
    return new Response(image?"art":"music",{headers});
  });
  await storeSample(one);
  await assert.rejects(storeSample(two),/Incomplete/);
  assert.equal(map.has(two.cover),false);
  const stored=await savedSamples(originals);
  assert.deepEqual(stored.map(s=>s.id),[one.id]);
  assert.equal(stored[0].bytes,5);
  assert.equal(stored[0].coverBytes,3);
  assert.equal((await storeSample(one)).bytes,5);
  assert.equal(calls,4);
  fail=false;
  for(const s of remaining([one,two],stored))await storeSample(s);
  assert.equal(calls,6);
  assert.equal((await savedSamples(originals)).length,2);
  await eraseSample(one);
  assert.deepEqual((await savedSamples(originals)).map(s=>s.id),[two.id]);
  await eraseSample(two);
  assert.equal(map.size,0);
  map.set(one.cover,new Response("art",{headers:{"content-length":"3"}}));
  assert.deepEqual(await savedSamples(originals),[]);
  map.set(one.source,new Response("music",{headers:{"content-length":"5"}}));
  assert.equal((await savedSamples(originals))[0].bytes,5);
  assert.equal(calls,6);
});

test("Stopping an album download keeps complete songs, drops unfinished audio, and retries one track",async t=>{
  const map=new Map();
  t.mock.method(globalThis,"fetch",async (url,{signal}={})=>{
    calls.push(url);
    if(url===two.cover&&stop)ctl.abort();
    if(url===two.cover)signal?.throwIfAborted();
    return new Response(url===two.cover?"cover":"music",{
      headers:{"content-type":url===two.cover?"image/webp":"audio/flac"}
    });
  });
  const helper={keys:async()=>[...map.keys()].map(path=>({url:"https://test.local"+path})),
    match:async path=>map.get(path)?.clone(),delete:async path=>map.delete(path),
    put:async(path,res)=>{map.set(path,new Response(await res.arrayBuffer(),{headers:res.headers}));}};
  const existing=globalThis.caches;
  globalThis.caches={open:async()=>helper};
  t.after(()=>{globalThis.caches=existing;});
  const {downloaded, storeTrack}=await import("../public/pwa/collection.js");
  const a="1".repeat(36),b="2".repeat(36);
  const one={id:a,source:"/api/listen/"+a,bytes:5,published:1,title:"One"};
  const two={id:b,source:"/api/listen/"+b,bytes:5,published:1,title:"Two",cover:"/api/art/"+b};
  const ctl=new AbortController(),calls=[];
  let stop=true;
  await storeTrack(one,ctl.signal);
  await assert.rejects(storeTrack(two,ctl.signal),{name:"AbortError"});
  assert.equal(map.has(two.source),false);
  assert.equal(map.has("/__aura/item/"+b),false);
  map.set("/__aura/item/bad",new Response("truncated{"));
  const stored=await downloaded();
  assert.deepEqual(stored.map(x=>x.id),[a]);
  stop=false;
  for(const track of remaining([one,two],stored))await storeTrack(track);
  assert.deepEqual((await downloaded()).map(x=>x.id),[a,b]);
  assert.deepEqual(calls,[one.source,two.source,two.cover,two.source,two.cover]);
});
