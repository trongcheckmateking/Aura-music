import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bindClarity,defaultClarity} from "../app/clarity.ts";

function bindings(t){
  const frames=new Map(),commits=[];
  let writes=0,ticket=0;
  const win=new EventTarget();
  win.setTimeout=setTimeout;
  for(const [name,value] of Object.entries({
    window:win,
    requestAnimationFrame:fn=>{frames.set(++ticket,fn);return ticket},
    cancelAnimationFrame:id=>frames.delete(id)
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  const style=()=>({
    setProperty(k,v){this[k]=v},
    removeProperty(k){delete this[k]}
  });
  const input=Object.assign(new EventTarget(),{style:style(),setAttribute(k,v){this[k]=v}});
  const readout={textContent:"82%"}, preview={style:style()};
  const dispose=bindClarity(input,readout,preview,defaultClarity,n=>commits.push(n));
  const event=(type,obj=input)=>obj.dispatchEvent(new Event(type));
  const move=value=>{input.valueAsNumber=value;event("input")};
  const paint=()=>{
    for(const [i,fn] of frames){frames.delete(i);writes++;fn()}
  };
  t.after(dispose);
  return {frames,commits,win,event,input,readout,preview,move,paint,dispose,writes:()=>writes};
}

test("A fast drag coalesces the sample per frame and persists only on release",t=>{
  const q=bindings(t);
  q.event("pointerdown");
  for(let i=0;i<500;i++)q.move(i/10);
  assert.equal(q.frames.size,1);
  q.paint();
  assert.equal(q.writes(),1);
  assert.equal(q.input.style["--pos"],"49.9%");
  assert.equal(q.readout.textContent,"49.9%");
  assert.equal(q.preview.style["--clarity"],String(49.9/100));
  assert.deepEqual(q.commits,[]);
  q.move(93.3);
  q.event("pointerup",q.win);
  q.event("change");
  q.event("blur");
  assert.equal(q.frames.size,0);
  assert.deepEqual(q.commits,[93.3]);
  assert.equal(q.input["aria-valuetext"],"93.3%");
});

test("Keyboard, cancellation, page hide and teardown keep the latest choice",t=>{
  const q=bindings(t);
  q.move(0);q.event("keyup");
  q.event("pointerdown");q.move(76.2);q.event("pointercancel",q.win);
  q.move(100);q.event("pagehide",q.win);
  q.move(50);q.dispose();q.paint();
  q.move(4);q.event("blur");
  assert.equal(q.frames.size,0);
  assert.deepEqual(q.commits,[0,76.2,100,50]);
  assert.equal(q.preview.style["--clarity"],undefined);
});

test("Unchanged, disabled or invalid values never write preferences",t=>{
  const q=bindings(t);
  q.move(NaN);q.move(defaultClarity);q.input.disabled=true;q.move(99);
  q.event("blur");
  assert.deepEqual(q.commits,[]);
  assert.equal(q.frames.size,0);
});

test("Neutral glass is separate from full-color covers and custom accents",()=>{
  const read=f=>readFileSync(f,"utf8");
  const glass=read("app/aura-glass.css"), material=read("app/material.css");
  assert.equal(Number(material.match(/--clarity:([\d.]+)/)[1])*100,defaultClarity);
  assert.match(material,/\.edgeImage img\s*\{\s*filter:grayscale\(1\)/);
  assert.match(glass,/filter:url\("#aura-cover-lens"\) grayscale\(1\)/);
  assert.match(glass,/\.glassAmbient img\s*\{[^}]*grayscale\(1\)/);
  assert.match(read("app/discover.css"),/\.coverGlow img\s*\{filter:grayscale\(1\)/);
  assert.doesNotMatch(material,/saturate\(|var\(--(?:chosen|mint)\)/);
  assert.match(material,/\.samplePlate \{--photo-filter:grayscale\(1\) blur\(5px\)/);
  assert.match(read("public/pwa/offline.css"),/backdrop-filter:grayscale\(1\)/);
  assert.match(material,/prefers-reduced-transparency:reduce/);
  assert.match(material,/forced-colors:active/);
});

test("The palette cannot tint the lens or pointer glow",()=>{
  const palette=readFileSync("app/preferences.css","utf8");
  assert.doesNotMatch(palette,/--tab-(tint|ink|halo):|--photo-accent:|\.glassAmbient/);
  assert.doesNotMatch(palette.match(/\.auraSpot \{[^}]+/)[0],/--accent|--chosen|--fg/);
});

test("Theme controls, tracks and reflected highlights stay achromatic",()=>{
  const tokens=readFileSync("app/globals.css","utf8");
  for(const name of ["fg","surface","soft","hover","line","stroke","drop-line","track","dim","control"]){
    const colors=[...tokens.matchAll(new RegExp('--'+name+': #([0-9a-f]{6});','g'))];
    assert.equal(colors.length,2,name);
    for(const [,color] of colors)assert.match(color,/^(..)\1\1$/,name);
  }
  assert.match(readFileSync("app/material.css","utf8"),/\.materialSettings \{--aura-focus:var\(--glass-text\)/);
});
