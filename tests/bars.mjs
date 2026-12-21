import {test} from "node:test";
import assert from "node:assert/strict";
import {bindBars,nextBars} from "../app/bars.ts";

function gesture(max=850, height=116) {
  let state={hidden:false,anchor:0};
  return (y,pinned=false) => (state=nextBars(state,y,max,height,pinned)).hidden;
}

test("Keep the first screen stable and reveal on a short upward swipe",()=>{
  const hidden=gesture();
  assert.deepEqual([0,62,115,116,250,243,245,241,255,267,275].map(y=>hidden(y)),
    [false,false,false,true,true,true,true,false,false,false,true]);
});

test("Small reversals neither flicker nor accumulate into spurious gestures",()=>{
  for(const step of [1,2,4,8,17,34]){
    const hidden=gesture();
    hidden(300,true);
    for(let y=300;y<334;y+=step)assert.equal(hidden(y),false);
    assert.equal(hidden(334),true);
    for(let i=0;i<10;i++){
      assert.equal(hidden(326),true);
      assert.equal(hidden(334),true);
    }
    assert.equal(hidden(325),false);
  }
});

test("Editing, a modal or reduced motion pins search and resets the distance",()=>{
  const hidden=gesture();
  assert.equal(hidden(300),true);
  assert.equal(hidden(330,true),false);
  assert.equal(hidden(500,true),false);
  assert.equal(hidden(533),false);
  assert.equal(hidden(534),true);
  assert.equal(hidden(4),false);
});

test("Ignore rubber-band recoil, short pages and shrinking results",()=>{
  const hidden=gesture(400);
  assert.deepEqual([-20,0,390,445,400,392,391,-38].map(y=>hidden(y)),
    [false,false,true,true,true,true,false,false]);
  assert.equal(gesture(112)(180),false);
  assert.deepEqual(nextBars({hidden:true,anchor:650},140,85,116,false),{hidden:false,anchor:85});
});

test("Only the separate search row responds to scroll, independently of playback",t=>{
  const frame=new Map(), attrs=new Set();
  const win=Object.assign(new EventTarget(),{innerWidth:390,scrollY:0});
  const field=Object.assign(new EventTarget(),{matches:()=>false,contains:el=>el===field});
  const header=Object.assign(new EventTarget(),{
    dataset:{},offsetHeight:116,querySelector:()=>field,
    removeAttribute:key=>attrs.delete(key),
    toggleAttribute:(key,on)=>on?attrs.add(key):attrs.delete(key)
  });
  const stacked=Object.assign(new EventTarget(),{matches:true});
  const doc=Object.assign(new EventTarget(),{
    documentElement:{scrollHeight:1800,clientHeight:800},
    querySelector:s=>s.startsWith("header")?header:null
  });
  let id=0;
  for(const [name,value] of Object.entries({
    window:win,document:doc,
    matchMedia:q=>q.includes("max-width")?stacked:new EventTarget(),
    MutationObserver:class {observe(){} disconnect(){}},
    requestAnimationFrame:fn=>{frame.set(++id,fn);return id},
    cancelAnimationFrame:key=>frame.delete(key)
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  const dispose=bindBars(()=>false);
  const scroll=y=>{
    win.scrollY=y;
    win.dispatchEvent(new Event("scroll"));
    assert.equal(frame.size,1);
    for(const [key,fn] of frame){frame.delete(key);fn()}
    return attrs.has("data-search-hidden");
  };
  assert.equal(scroll(250),true);
  for(const ev of ["play","pause","ended"])doc.dispatchEvent(new Event(ev));
  assert.deepEqual([...attrs],["data-search-hidden"]);
  doc.activeElement=field;
  field.dispatchEvent(new Event("focusin"));
  assert.equal(attrs.size,0);
  assert.equal(scroll(380),false);
  doc.activeElement=null;
  assert.equal(scroll(520),true);
  stacked.matches=false;
  stacked.dispatchEvent(new Event("change"));
  assert.equal(scroll(700),false);
  dispose();
  win.dispatchEvent(new Event("scroll"));
  assert.equal(frame.size,0);
});
