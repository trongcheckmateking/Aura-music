import {test} from "node:test";
import assert from "node:assert/strict";
import {defaultLook,fonts,languages,luminance,palette,parseLook,presets} from "../lib/appearance.ts";
import {messages,translator} from "../lib/messages.ts";
import {linkFor,routeFor,tabSession} from "../lib/routes.ts";
test("Legacy links and accented searches round-trip through canonical paths",()=>{
  for(const [route,url] of [["song/abc","/bai/abc"],["@hoa","/nghe-si/hoa"],["search/Đồi #2 / A&B","/tim/"+encodeURIComponent("Đồi #2 / A&B")],["install","/cai-dat"],["library","/thu-vien"],["personal","/ca-nhan"],["all","/tat-ca"],["home","/"]]){
    assert.equal(linkFor(route),url);
    assert.equal(routeFor(url),route);
    assert.equal(routeFor("/","#"+encodeURI(route)),route);
  }
  assert.equal(routeFor("/","#%zz"),"home");
  assert.equal(linkFor("__proto__"),"/");
});

test("Appearance storage validates each preference and has a safe default",()=>{
  for(const value of [null,"no","null","[]",'{"language":"toString","font":"monospace","color":"red"}'])
    assert.deepEqual(parseLook(value),defaultLook);
  for(const language of Object.keys(languages))for(const font of fonts)
    assert.deepEqual(parseLook(JSON.stringify({font,language,color:"#98F5C0"})),{font,language,color:"#98f5c0"});
  assert.deepEqual(parseLook('{"language":"ko","font":"times","color":"#112233;"}'),{...defaultLook,language:"ko",font:"times"});
});

test("Solid and tinted accents keep readable ink for any hue, including black and white",()=>{
  const colors=presets.map(([hex])=>hex);
  for(let n=0;n<=0xffffff;n+=0x010101)colors.push("#"+n.toString(16).padStart(6,"0"));
  for(const hex of [...colors,"#ff00ff","#ff0000","#00ff00","#0000ff","#667900"]){
    const {ink,pale,deep}=palette(hex);
    const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    assert.ok(contrast(luminance(hex),luminance(ink))>=4.5,hex);
    assert.ok(contrast(.10,luminance(pale))>=4.5,hex);
    assert.ok(contrast(.58,luminance(deep))>=4.5,hex);
  }
});

test("Settings and navigation are translated across all locales with safe fallback",()=>{
  for (const lang of Object.keys(languages)) {
    const t=translator(lang);
    assert.equal(t("Nhạc của Trọng"),"Nhạc của Trọng");
    assert.equal(t("constructor"),"constructor");
    for(const word of Object.keys(messages)){
      assert.equal(typeof t(word),"string",lang+" "+word);
      assert.ok(t(word).trim().length);
      if(lang==="vi")assert.equal(t(word),word);
    }
    for(const word of ["Cài đặt","Ngôn ngữ","Phông chữ","Màu chủ đạo","Khám phá","Thư viện","Cá nhân","Đóng","Bộ chỉnh âm"]){
      if(lang!=="vi")assert.notEqual(t(word),word);
    }
  }
});

test("Drag previews replace the current route, release pushes once and cancel restores",()=>{
  const origin="https://aura.example",initial=origin+"/tim/abc";
  const entries=[initial],seen=[];
  const old=new Map();
  const install=(key,value)=>{
    old.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
    Object.defineProperty(globalThis,key,{configurable:true,value});
  };
  const loc=new URL(initial);
  const move=url=>loc.href=new URL(url,origin).href;
  install("location",loc);
  install("history",{
    state:{some:"value"},
    replaceState:(_,__,url)=>entries[entries.length-1]=move(url),
    pushState:(_,__,url)=>entries.push(move(url))
  });
  install("window",{scrollY:42,dispatchEvent:e=>seen.push([e.type,loc.pathname]),scrollTo:(_,y)=>assert.equal(y,42)});
  install("requestAnimationFrame",fn=>fn());
  try{
    const drag=tabSession();
    drag.show("/thu-vien");drag.show("/thu-vien");drag.show("/ca-nhan");
    assert.deepEqual(seen,[["aura-navigate","/thu-vien"],["aura-navigate","/ca-nhan"]]);
    assert.equal(entries.length,1);
    drag.finish(true);
    assert.deepEqual(entries,[initial,origin+"/ca-nhan"]);
    const cancel=tabSession();cancel.show("/");cancel.finish(false);
    assert.deepEqual(entries,[initial,origin+"/ca-nhan"]);
    assert.equal(loc.pathname,"/ca-nhan");
    const back=tabSession();back.show("/");
    move(initial);
    back.finish(true);
    assert.equal(loc.href,initial);
    assert.equal(entries.length,2);
  } finally {
    for(const [k,v] of old)if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];
  }
});
