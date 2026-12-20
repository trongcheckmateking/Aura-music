import "./music-tools.mjs";
import assert from "node:assert/strict";
import {test} from "node:test";
import {upcoming,sourceFor,listeningClock} from "../lib/playback.ts";
import {createRequire} from "node:module";
const {buildSync}=createRequire(import.meta.resolve("wrangler"))("esbuild");
test("Preload honors repeat and shuffle. Unsupported Opus falls back to original",()=>{
  const s={id:"s",source:"/s",opus_bytes:123},p={id:"p",source:"/p"};
  assert.equal(upcoming([s,p],"s",0,false),p);
  assert.equal(upcoming([s,p],"p",0,false),undefined);
  assert.equal(upcoming([s,p],"p",1,false),s);
  assert.equal(upcoming([s,p],"p",2,false),undefined);
  assert.equal(upcoming([s,p],"s",0,true),undefined);
  assert.equal(sourceFor(s,true,true),"/s/opus");
  assert.equal(sourceFor(p,true,true),"/p");
  assert.equal(sourceFor(s,true,false),"/s");
  assert.equal(sourceFor(s,false,true),"/s");
});
test("Seeking, pausing and buffering give no extra listening time",()=>{
  const clock=listeningClock();
  clock(0,1000,true);
  assert.equal(clock(10,11000),10);
  clock(90,11000,true);
  assert.equal(clock(90,65000),10);
  assert.equal(clock(109,84000),29);
  assert.equal(clock(110,85000),30);
});
test("After a failed 2nd part, reselecting the file sends only the missing part",async t=>{
  const code=buildSync({entryPoints:["lib/client.ts"],bundle:true,format:"esm",write:false}).outputFiles[0].text;
  const {uploadSong}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
  const id=crypto.randomUUID(),draft={id,uploadId:"x",created:Date.now(),moderation:"draft",parts:[]},map=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}});
  t.after(()=>{if(old)Object.defineProperty(globalThis,"localStorage",old);else delete globalThis.localStorage});
  const file=new File([new Uint8Array(5300000)],"song.wav");
  const run=()=>uploadSong(file,new Blob(["cover"]),{owner:"test",title:"Hello"},()=>{},new AbortController().signal);
  let connected=false,first=0,create=0,art=0;
  t.mock.method(globalThis,"fetch",async(path,options)=>{
    if(path==="/api/upload"){create++;return Response.json(draft)}
    if(options.method==="GET")return Response.json(draft);
    if(path.endsWith("cover")){art++;draft.cover="/api/art/test";return Response.json({ok:true})}
    if(path.endsWith("publish")){
      assert.equal(JSON.parse(options.body).parts.length,2);
      return Response.json({id,status:"pending"});
    }
    const partNumber=Number(path.split("/").pop());
    if(partNumber===1)first++;else if(!connected)throw Error("offline");
    const part={partNumber,etag:"x"+partNumber};draft.parts.push(part);return Response.json(part);
  });
  await assert.rejects(run(),/offline/);
  assert.equal(map.size,1);
  connected=true;
  assert.equal((await run()).id,id);
  assert.equal(art,1);assert.equal(first,1);assert.equal(create,1);assert.equal(map.size,0);
});
