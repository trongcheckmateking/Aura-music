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
